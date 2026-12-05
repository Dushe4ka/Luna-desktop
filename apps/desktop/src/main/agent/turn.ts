import { randomUUID } from 'node:crypto'
import type { Persona } from '../../shared/types'
import { assessRisk } from './risk'
import { systemPrompt } from './roles'
import { findTool } from './tools/registry'
import type { ToolContext, ToolResult } from './tools/types'
import type { ChatMessage, ModelProvider, RoleId, ToolCall, ToolSpec } from './types'

/** Сколько последних реплик беседы уходит модели дословно. */
export const HISTORY_LIMIT = 24
/** Сколько раундов «модель → инструменты» допускаем за один запрос. */
export const MAX_STEPS = 8
const STEPS_EXHAUSTED_REST =
  'закончить: задача потребовала слишком много шагов. Уточните запрос или разбейте его на части.'

/** Итог, если шаги кончились, а ответа нет. Род — по полу Луны. */
function stepsExhausted(persona?: Persona): string {
  return `${persona === 'male' ? 'Не успел' : 'Не успела'} ${STEPS_EXHAUSTED_REST}`
}

export interface ApprovalRequest {
  id: string
  name: string
  args: Record<string, unknown>
  description: string
}

export interface TurnOptions {
  provider: ModelProvider
  role: RoleId
  history: ChatMessage[]
  /** Текст вопроса, который сохраняется в истории (без содержимого экрана). */
  userText: string
  /** Дополнение только для этого запроса: содержимое экрана, указание активного окна. */
  requestContext?: string
  /** Инструменты, которые можно предлагать (пустой список — только текст). */
  tools: ToolSpec[]
  /** Приложение, в котором будет действие (для описания в подтверждении). */
  targetApp: string | null
  /** Снимок окна, если текст прочитать не удалось. Только для этого запроса. */
  images?: string[]
  /** Справка о памяти для системного промпта (не инструкции). */
  memoryContext?: string
  /** Пол Луны (род слов о себе). */
  persona?: Persona
  /** Контекст выполнения инструментов. Один объект на ход: главный процесс может обновлять его. */
  toolContext: ToolContext
  /** Можно ли выполнить без вопроса (уровень доступа, список разрешённых, «запомни»). */
  canAutoApprove: (name: string, args: Record<string, unknown>) => boolean
  onDelta: (fullTextSoFar: string) => void
  /** Спрашивает пользователя перед действием. true — разрешил. */
  requestApproval: (request: ApprovalRequest) => Promise<boolean>
  /**
   * Результат выполненного инструмента (для журнала). Ход дожидается обработчика:
   * после open_app главный процесс успевает обновить окно-цель в toolContext.
   */
  onToolResult: (
    name: string,
    result: ToolResult,
    args: Record<string, unknown>
  ) => void | Promise<void>
  /** Записывает событие в журнал. */
  onEvent: (
    kind: 'tool_proposed' | 'tool_denied' | 'tool_invalid' | 'tool_auto',
    detail: string
  ) => void
  signal?: AbortSignal
}

/**
 * Один ход: история → модель → (инструменты с подтверждением → модель)* → текст.
 * В историю пишется только чистый вопрос и итоговый ответ; содержимое экрана живёт один запрос.
 */
export async function runTurn(o: TurnOptions): Promise<string> {
  const system = o.memoryContext
    ? `${systemPrompt(o.role, o.persona)}\n\n${o.memoryContext}`
    : systemPrompt(o.role, o.persona)
  const current: ChatMessage = {
    role: 'user',
    content: o.requestContext ? `${o.userText}\n\n${o.requestContext}` : o.userText,
    images: o.images
  }
  const messages: ChatMessage[] = [
    { role: 'system', content: system },
    ...o.history.slice(-HISTORY_LIMIT),
    current
  ]

  let finalText = ''
  let finished = false
  for (let step = 0; step < MAX_STEPS; step++) {
    let text = ''
    const calls: ToolCall[] = []
    for await (const event of o.provider.streamWithTools(messages, o.tools, o.signal)) {
      if (event.type === 'text') {
        text += event.text
        o.onDelta(text)
      } else {
        calls.push({ ...event.call, id: event.call.id || `call_${randomUUID()}` })
      }
    }
    if (calls.length === 0) {
      finalText = text
      finished = true
      break
    }
    messages.push({ role: 'assistant', content: text, toolCalls: calls })
    for (const call of calls) {
      const content = await handleCall(call, o)
      messages.push({ role: 'tool', content, toolCallId: call.id })
      // «Стоп» на последнем шаге не должен кончаться «шаги исчерпаны» и попадать в историю.
      o.signal?.throwIfAborted()
    }
  }
  if (!finished) {
    finalText = stepsExhausted(o.persona)
    o.onDelta(finalText)
  }
  o.history.push({ role: 'user', content: o.userText }, { role: 'assistant', content: finalText })
  return finalText
}

/** Один вызов инструмента: проверка, решение о вопросе, выполнение. Возвращает текст для модели. */
async function handleCall(call: ToolCall, o: TurnOptions): Promise<string> {
  const tool = findTool(call.name)
  if (!tool || !o.tools.some((t) => t.name === call.name)) {
    o.onEvent('tool_invalid', call.name)
    return `Инструмент «${call.name}» недоступен.`
  }
  let raw: unknown
  try {
    raw = JSON.parse(call.arguments || '{}')
  } catch {
    raw = undefined
  }
  // Аргументы — только обычный объект: null, массив, число и строка не подходят.
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    o.onEvent('tool_invalid', `${call.name}: аргументы не разобраны`)
    return 'Аргументы инструмента не разобраны.'
  }
  const parsed = tool.parse(raw as Record<string, unknown>)
  if (!parsed.ok) {
    o.onEvent('tool_invalid', `${call.name}: ${parsed.error}`)
    return parsed.error
  }
  const risk = assessRisk(call.name, parsed.args)
  // После open_app окно-цель в toolContext уже новое: карточка должна называть его.
  const base = tool.describe(parsed.args, o.toolContext.foreground?.app ?? o.targetApp)
  const description = risk.dangerous ? `⚠ Опасно (${risk.reason}): ${base}` : base
  // Нужен ли вопрос, решают уровень доступа и риск инструмента (см. access.ts).
  if (o.canAutoApprove(call.name, parsed.args)) {
    o.onEvent('tool_auto', description)
  } else {
    o.onEvent('tool_proposed', description)
    const allowed = await o.requestApproval({
      id: call.id,
      name: call.name,
      args: parsed.args,
      description
    })
    if (!allowed) {
      o.onEvent('tool_denied', description)
      return 'Пользователь отклонил действие. Не повторяй его без нового запроса.'
    }
  }
  let result: ToolResult
  try {
    result = await tool.run(parsed.args, o.toolContext)
  } catch (error) {
    // Сбой инструмента не роняет ход: модель узнаёт об ошибке и решает, что делать дальше.
    const message = error instanceof Error ? error.message : String(error)
    result = {
      ok: false,
      text: `Не получилось: ${message.slice(0, 200)}`,
      journal: `${call.name}: ошибка`
    }
  }
  await o.onToolResult(call.name, result, parsed.args)
  return result.text
}
