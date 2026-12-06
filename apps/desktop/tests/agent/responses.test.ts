import { describe, expect, it } from 'vitest'
import type OpenAI from 'openai'
import { OpenAIResponsesProvider, toResponsesInput } from '../../src/main/agent/responses'
import { createProvider, OpenAICompatibleProvider } from '../../src/main/agent/providers'
import type { ChatMessage, ModelEvent } from '../../src/main/agent/types'

type Item = OpenAI.Responses.ResponseInputItem

describe('toResponsesInput', () => {
  const call = { id: 'call_1', name: 'list_tasks', arguments: '{}' }
  const messages: ChatMessage[] = [
    { role: 'system', content: 'Ты — Луна.' },
    { role: 'user', content: 'Какие задачи?' },
    { role: 'assistant', content: '', toolCalls: [call] },
    { role: 'tool', content: 'нет задач', toolCallId: 'call_1' }
  ]

  it('системное — в instructions, вызовы и ответы инструментов — отдельными элементами', () => {
    const { instructions, input } = toResponsesInput(messages, new Map())
    expect(instructions).toBe('Ты — Луна.')
    expect(input).toEqual([
      { role: 'user', content: 'Какие задачи?' },
      { type: 'function_call', call_id: 'call_1', name: 'list_tasks', arguments: '{}' },
      { type: 'function_call_output', call_id: 'call_1', output: 'нет задач' }
    ])
  })

  it('сохранённый выход модели (с рассуждением) заменяет её шаг', () => {
    const saved: Item[] = [
      { type: 'reasoning', id: 'rs_1', summary: [], encrypted_content: 'xyz' },
      { type: 'function_call', call_id: 'call_1', name: 'list_tasks', arguments: '{}' }
    ]
    const { input } = toResponsesInput(messages, new Map([['call_1', saved]]))
    expect(input[1]).toEqual(saved[0])
    expect(input[2]).toEqual(saved[1])
    expect(input).toHaveLength(4)
  })

  it('картинки уходят как input_image', () => {
    const { input } = toResponsesInput(
      [{ role: 'user', content: 'Что на экране?', images: ['data:image/png;base64,AA'] }],
      new Map()
    )
    expect(input[0]).toEqual({
      role: 'user',
      content: [
        { type: 'input_text', text: 'Что на экране?' },
        { type: 'input_image', image_url: 'data:image/png;base64,AA', detail: 'auto' }
      ]
    })
  })
})

/** Поддельный клиент: отдаёт заранее заданные события потока и запоминает запросы. */
function fakeClient(runs: unknown[][]): { client: OpenAI; bodies: Record<string, unknown>[] } {
  const bodies: Record<string, unknown>[] = []
  const client = {
    responses: {
      create: async (body: Record<string, unknown>) => {
        bodies.push(body)
        const events = runs.shift() ?? []
        return (async function* () {
          yield* events
        })()
      }
    }
  } as unknown as OpenAI
  return { client, bodies }
}

async function collect(gen: AsyncGenerator<ModelEvent>): Promise<ModelEvent[]> {
  const out: ModelEvent[] = []
  for await (const e of gen) out.push(e)
  return out
}

describe('OpenAIResponsesProvider', () => {
  const reasoning = { type: 'reasoning', id: 'rs_1', summary: [], encrypted_content: 'enc' }
  const fcall = {
    type: 'function_call',
    id: 'fc_1',
    call_id: 'call_9',
    name: 'list_tasks',
    arguments: '{}',
    status: 'completed'
  }

  it('текст по частям, вызовы — после завершения; рассуждение уходит в следующий шаг', async () => {
    const { client, bodies } = fakeClient([
      [
        { type: 'response.output_text.delta', delta: 'Смотрю' },
        { type: 'response.completed', response: { output: [reasoning, fcall] } }
      ],
      [{ type: 'response.output_text.delta', delta: 'Задач нет.' }]
    ])
    const p = new OpenAIResponsesProvider('openai', 'gpt-6-luna', { apiKey: 'k' }, client)
    const tools = [{ name: 'list_tasks', description: 'задачи', parameters: { type: 'object' } }]
    const first = await collect(
      p.streamWithTools(
        [
          { role: 'system', content: 'S' },
          { role: 'user', content: 'Q' }
        ],
        tools
      )
    )
    expect(first).toEqual([
      { type: 'text', text: 'Смотрю' },
      { type: 'tool_call', call: { id: 'call_9', name: 'list_tasks', arguments: '{}' } }
    ])
    expect(bodies[0]).toMatchObject({
      model: 'gpt-6-luna',
      instructions: 'S',
      store: false,
      stream: true,
      include: ['reasoning.encrypted_content'],
      tools: [{ type: 'function', name: 'list_tasks', strict: false }]
    })

    const second = await collect(
      p.streamWithTools(
        [
          { role: 'system', content: 'S' },
          { role: 'user', content: 'Q' },
          {
            role: 'assistant',
            content: 'Смотрю',
            toolCalls: [{ id: 'call_9', name: 'list_tasks', arguments: '{}' }]
          },
          { role: 'tool', content: '[]', toolCallId: 'call_9' }
        ],
        tools
      )
    )
    expect(second).toEqual([{ type: 'text', text: 'Задач нет.' }])
    const input = bodies[1].input as Item[]
    expect(input.some((i) => 'type' in i && i.type === 'reasoning')).toBe(true)
  })

  it('без инструментов поле tools не отправляется', async () => {
    const { client, bodies } = fakeClient([[{ type: 'response.output_text.delta', delta: 'Да' }]])
    const p = new OpenAIResponsesProvider('openai', 'gpt-6-luna', { apiKey: 'k' }, client)
    const parts: string[] = []
    for await (const t of p.stream([{ role: 'user', content: 'Q' }])) parts.push(t)
    expect(parts).toEqual(['Да'])
    expect(bodies[0]).not.toHaveProperty('tools')
  })

  it('сбой ответа становится ошибкой', async () => {
    const { client } = fakeClient([
      [{ type: 'response.failed', response: { error: { message: 'лимит' } } }]
    ])
    const p = new OpenAIResponsesProvider('openai', 'gpt-6-luna', { apiKey: 'k' }, client)
    await expect(collect(p.streamWithTools([{ role: 'user', content: 'Q' }], []))).rejects.toThrow(
      'лимит'
    )
  })
})

describe('createProvider', () => {
  const base = { model: 'm', apiKey: 'k', baseURL: 'http://x/v1' }
  it('OpenAI — Responses API, остальные — Chat Completions', () => {
    expect(createProvider({ ...base, provider: 'openai' })).toBeInstanceOf(OpenAIResponsesProvider)
    expect(createProvider({ ...base, provider: 'deepseek' })).toBeInstanceOf(
      OpenAICompatibleProvider
    )
  })
})
