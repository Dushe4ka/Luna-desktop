import OpenAI from 'openai'
import { toResponseInputItems } from 'openai/lib/responses/ResponseInputItems'
import type { ChatMessage, ModelEvent, ModelProvider, ToolSpec } from './types'

type InputItem = OpenAI.Responses.ResponseInputItem
type OutputItem = OpenAI.Responses.ResponseOutputItem

/** Сколько шагов с рассуждением помним: хватает на ход (MAX_STEPS = 8) с запасом. */
const CARRY_LIMIT = 32

/**
 * Перевод нашей истории во вход Responses API. Системные сообщения уходят в instructions.
 * Шаг модели с вызовами инструментов заменяется её исходным выходом из carry (вместе с
 * зашифрованным рассуждением), если он сохранён: так модель продолжает свою мысль.
 */
export function toResponsesInput(
  messages: ChatMessage[],
  carry: ReadonlyMap<string, InputItem[]>
): { instructions: string; input: InputItem[] } {
  const instructions = messages
    .filter((m) => m.role === 'system')
    .map((m) => m.content)
    .join('\n\n')
  const input: InputItem[] = []
  for (const m of messages) {
    if (m.role === 'system') continue
    if (m.role === 'tool') {
      input.push({ type: 'function_call_output', call_id: m.toolCallId ?? '', output: m.content })
      continue
    }
    if (m.role === 'assistant' && m.toolCalls?.length) {
      const saved = carry.get(m.toolCalls[0].id)
      if (saved) {
        input.push(...saved)
        continue
      }
      if (m.content) input.push({ role: 'assistant', content: m.content })
      for (const c of m.toolCalls) {
        input.push({ type: 'function_call', call_id: c.id, name: c.name, arguments: c.arguments })
      }
      continue
    }
    if (m.role === 'user' && m.images?.length) {
      input.push({
        role: 'user',
        content: [
          { type: 'input_text', text: m.content },
          ...m.images.map((url) => ({
            type: 'input_image' as const,
            image_url: url,
            detail: 'auto' as const
          }))
        ]
      })
      continue
    }
    input.push({ role: m.role as 'user' | 'assistant', content: m.content })
  }
  return { instructions, input }
}

/** Вызовы инструментов из готового ответа. */
export function functionCalls(
  output: OutputItem[]
): { id: string; name: string; arguments: string }[] {
  return output
    .filter((i): i is OpenAI.Responses.ResponseFunctionToolCall => i.type === 'function_call')
    .map((c) => ({ id: c.call_id, name: c.name, arguments: c.arguments }))
}

/**
 * Адаптер OpenAI Responses API. Нужен моделям OpenAI с рассуждением (например, gpt-6-luna):
 * в Chat Completions они принимают инструменты только с выключенным рассуждением.
 * Ответы на сервере не хранятся (store: false); рассуждение между шагами передаётся
 * в зашифрованном виде.
 */
export class OpenAIResponsesProvider implements ModelProvider {
  private readonly client: OpenAI
  private readonly carry = new Map<string, InputItem[]>()

  constructor(
    readonly id: string,
    readonly model: string,
    options: { apiKey: string; baseURL?: string },
    client?: OpenAI
  ) {
    this.client = client ?? new OpenAI({ apiKey: options.apiKey, baseURL: options.baseURL })
  }

  async *stream(messages: ChatMessage[], signal?: AbortSignal): AsyncGenerator<string> {
    for await (const event of this.streamWithTools(messages, [], signal)) {
      if (event.type === 'text') yield event.text
    }
  }

  async *streamWithTools(
    messages: ChatMessage[],
    tools: ToolSpec[],
    signal?: AbortSignal
  ): AsyncGenerator<ModelEvent> {
    const { instructions, input } = toResponsesInput(messages, this.carry)
    const stream = await this.client.responses.create(
      {
        model: this.model,
        ...(instructions ? { instructions } : {}),
        input,
        ...(tools.length
          ? {
              tools: tools.map((t) => ({
                type: 'function' as const,
                name: t.name,
                description: t.description,
                parameters: t.parameters,
                strict: false
              }))
            }
          : {}),
        store: false,
        include: ['reasoning.encrypted_content'],
        stream: true
      },
      { signal }
    )
    let output: OutputItem[] | null = null
    for await (const event of stream) {
      if (event.type === 'response.output_text.delta') {
        yield { type: 'text', text: event.delta }
      } else if (event.type === 'response.completed' || event.type === 'response.incomplete') {
        output = event.response.output
      } else if (event.type === 'response.failed') {
        throw new Error(event.response.error?.message ?? 'Модель не ответила.')
      } else if (event.type === 'error') {
        throw new Error(event.message)
      }
    }
    const calls = output ? functionCalls(output) : []
    if (calls.length && output) this.remember(calls[0].id, toResponseInputItems(output))
    for (const call of calls) yield { type: 'tool_call', call }
  }

  private remember(callId: string, items: InputItem[]): void {
    this.carry.set(callId, items)
    while (this.carry.size > CARRY_LIMIT) {
      const oldest = this.carry.keys().next().value
      if (oldest === undefined) break
      this.carry.delete(oldest)
    }
  }
}
