import { describe, expect, it } from 'vitest'
import { runTurn, MAX_STEPS, type TurnOptions } from '../../src/main/agent/turn'
import type { ChatMessage, ModelEvent, ModelProvider } from '../../src/main/agent/types'
import type { ToolContext } from '../../src/main/agent/tools/types'

/** Провайдер-сценарий: на каждый вызов отдаёт следующий набор событий и запоминает, что ему прислали. */
function scripted(steps: ModelEvent[][]): ModelProvider & { seen: ChatMessage[][] } {
  const seen: ChatMessage[][] = []
  let i = 0
  return {
    id: 'fake',
    model: 'fake',
    seen,
    async *stream() {
      yield 'сводка'
    },
    async *streamWithTools(messages: ChatMessage[]) {
      seen.push(messages.map((m) => ({ ...m })))
      for (const e of steps[Math.min(i, steps.length - 1)]) yield e
      i++
    }
  }
}

const toolContext = {
  foreground: null,
  explicitMemory: false,
  persona: 'female',
  search: {
    provider: 'wikipedia',
    searxngURL: '',
    model: '',
    getOpenAIKey: async () => null,
    browser: { search: async () => [], read: async (url: string) => ({ url, title: '', text: '' }) }
  },
  memory: {
    createTask: () => ({ id: 't', title: 'x', due: null }),
    updateTaskStatus: () => null,
    listTasks: () => [],
    search: () => ({ tasks: [], memories: [] }),
    addMemory: () => undefined,
    onChanged: () => undefined
  }
} as ToolContext

function options(
  provider: ModelProvider,
  history: ChatMessage[],
  over: Partial<TurnOptions> = {}
): TurnOptions {
  return {
    provider,
    role: 'companion',
    history,
    userText: 'что тут написано?',
    tools: [],
    targetApp: null,
    toolContext,
    canAutoApprove: () => true,
    onDelta: () => undefined,
    requestApproval: async () => true,
    onToolResult: () => undefined,
    onEvent: () => undefined,
    ...over
  }
}

describe('runTurn', () => {
  it('содержимое экрана уходит только в текущий запрос, в историю — чистый вопрос', async () => {
    const history: ChatMessage[] = []
    const p = scripted([
      [{ type: 'text', text: 'Это список файлов.' }],
      [{ type: 'text', text: 'Хорошо.' }]
    ])
    await runTurn(
      options(p, history, { requestContext: '<screen_content>секретный текст</screen_content>' })
    )
    await runTurn(options(p, history, { userText: 'спасибо' }))
    expect(JSON.stringify(p.seen[0])).toContain('секретный текст')
    expect(JSON.stringify(p.seen[1])).not.toContain('секретный текст')
    expect(history.map((m) => m.content)).toEqual([
      'что тут написано?',
      'Это список файлов.',
      'спасибо',
      'Хорошо.'
    ])
  })

  it('пустые id вызовов заменяются уникальными', async () => {
    const p = scripted([
      [
        { type: 'tool_call', call: { id: '', name: 'list_tasks', arguments: '{}' } },
        { type: 'tool_call', call: { id: '', name: 'list_tasks', arguments: '{}' } }
      ],
      [{ type: 'text', text: 'Готово.' }]
    ])
    await runTurn(
      options(p, [], { tools: [{ name: 'list_tasks', description: '', parameters: {} }] })
    )
    const toolMsgs = p.seen[1].filter((m) => m.role === 'tool').map((m) => m.toolCallId)
    expect(toolMsgs).toHaveLength(2)
    expect(new Set(toolMsgs).size).toBe(2)
    expect(toolMsgs.every((id) => id && id.length > 0)).toBe(true)
  })

  it('после исчерпания шагов возвращает понятный текст, а не пустоту', async () => {
    const p = scripted([
      [{ type: 'tool_call', call: { id: 'a', name: 'list_tasks', arguments: '{}' } }]
    ])
    const text = await runTurn(
      options(p, [], { tools: [{ name: 'list_tasks', description: '', parameters: {} }] })
    )
    expect(p.seen).toHaveLength(MAX_STEPS)
    expect(text).toBe(
      'Не успела закончить: задача потребовала слишком много шагов. Уточните запрос или разбейте его на части.'
    )
  })

  it('«Стоп» во время подтверждения на последнем шаге: ход отклоняется, история не меняется', async () => {
    const p = scripted([
      [{ type: 'tool_call', call: { id: 'a', name: 'list_tasks', arguments: '{}' } }]
    ])
    const controller = new AbortController()
    const history: ChatMessage[] = []
    let asked = 0
    await expect(
      runTurn(
        options(p, history, {
          tools: [{ name: 'list_tasks', description: '', parameters: {} }],
          canAutoApprove: () => false,
          signal: controller.signal,
          requestApproval: async () => {
            // Подтверждение просят на каждом шаге; «Стоп» приходит на последнем.
            if (++asked === MAX_STEPS) controller.abort()
            return false
          }
        })
      )
    ).rejects.toThrow()
    expect(asked).toBe(MAX_STEPS)
    expect(history).toEqual([])
  })

  it('текст об исчерпании шагов в мужском роде для persona male', async () => {
    const p = scripted([
      [{ type: 'tool_call', call: { id: 'a', name: 'list_tasks', arguments: '{}' } }]
    ])
    const text = await runTurn(
      options(p, [], {
        persona: 'male',
        tools: [{ name: 'list_tasks', description: '', parameters: {} }]
      })
    )
    expect(text).toBe(
      'Не успел закончить: задача потребовала слишком много шагов. Уточните запрос или разбейте его на части.'
    )
  })

  it('неверные аргументы не роняют ход', async () => {
    const p = scripted([
      [
        {
          type: 'tool_call',
          call: { id: 'a', name: 'update_task', arguments: '{"id":"t","status":"finished"}' }
        }
      ],
      [{ type: 'text', text: 'Не вышло.' }]
    ])
    const text = await runTurn(
      options(p, [], { tools: [{ name: 'update_task', description: '', parameters: {} }] })
    )
    expect(text).toBe('Не вышло.')
    expect(JSON.stringify(p.seen[1])).toContain('Статус должен быть одним из')
  })

  it('аргументы не-объектом (null, массив, число) отклоняются', async () => {
    for (const raw of ['null', '[1]', '42']) {
      const events: string[] = []
      const p = scripted([
        [{ type: 'tool_call', call: { id: 'a', name: 'list_tasks', arguments: raw } }],
        [{ type: 'text', text: 'Ок.' }]
      ])
      await runTurn(
        options(p, [], {
          tools: [{ name: 'list_tasks', description: '', parameters: {} }],
          onEvent: (kind) => events.push(kind)
        })
      )
      expect(JSON.stringify(p.seen[1])).toContain('Аргументы инструмента не разобраны.')
      expect(events).toEqual(['tool_invalid'])
    }
  })

  it('исключение в инструменте не роняет ход: модель получает текст ошибки', async () => {
    const p = scripted([
      [{ type: 'tool_call', call: { id: 'a', name: 'list_tasks', arguments: '{}' } }],
      [{ type: 'text', text: 'Задачи сейчас недоступны.' }]
    ])
    const results: { name: string; ok: boolean; journal: string }[] = []
    const broken = {
      ...toolContext,
      memory: {
        ...toolContext.memory,
        listTasks: () => {
          throw new Error('база закрыта')
        }
      }
    } as ToolContext
    const text = await runTurn(
      options(p, [], {
        tools: [{ name: 'list_tasks', description: '', parameters: {} }],
        toolContext: broken,
        onToolResult: (name, result) =>
          void results.push({ name, ok: result.ok, journal: result.journal })
      })
    )
    expect(text).toBe('Задачи сейчас недоступны.')
    const toolMsg = p.seen[1].find((m) => m.role === 'tool')
    expect(toolMsg?.content).toBe('Не получилось: база закрыта')
    expect(results).toEqual([{ name: 'list_tasks', ok: false, journal: 'list_tasks: ошибка' }])
  })

  it('карточка подтверждения называет окно-цель из toolContext (после open_app), а не старое', async () => {
    const p = scripted([
      [{ type: 'tool_call', call: { id: 'a', name: 'type_text', arguments: '{"text":"привет"}' } }],
      [{ type: 'text', text: 'Ок.' }]
    ])
    const descriptions: string[] = []
    const ctx = {
      ...toolContext,
      foreground: { app: 'Заметки', windowId: '2', title: '' }
    } as ToolContext
    await runTurn(
      options(p, [], {
        tools: [{ name: 'type_text', description: '', parameters: {} }],
        targetApp: 'Finder',
        toolContext: ctx,
        canAutoApprove: () => false,
        requestApproval: async (r) => {
          descriptions.push(r.description)
          return false
        }
      })
    )
    expect(descriptions).toEqual(['Ввести текст «привет» в «Заметки»'])
  })
})
