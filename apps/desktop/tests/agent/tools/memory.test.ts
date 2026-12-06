import { describe, expect, it } from 'vitest'
import { MEMORY_TOOLS } from '../../../src/main/agent/tools/memory'
import type { MemoryAccess, ToolContext, ToolDefinition } from '../../../src/main/agent/tools/types'

function fakeMemory(): MemoryAccess & { added: string[] } {
  const added: string[] = []
  return {
    added,
    createTask: (title, due) => ({ id: 't1', title, due }),
    updateTaskStatus: (id, status) => (id === 't1' ? { id, title: 'Отчёт', status } : null),
    listTasks: () => [{ id: 't1', title: 'Отчёт', status: 'active', due: 'пятница' }],
    search: () => ({ tasks: [], memories: [] }),
    addMemory: (_layer, content) => added.push(content),
    onChanged: () => undefined
  }
}

function ctx(memory: MemoryAccess, persona: 'female' | 'male' = 'female'): ToolContext {
  return {
    foreground: null,
    memory,
    explicitMemory: true,
    persona,
    search: {
      provider: 'wikipedia',
      searxngURL: '',
      model: '',
      getOpenAIKey: async () => null,
      browser: {
        search: async () => [],
        read: async (url: string) => ({ url, title: '', text: '' })
      }
    }
  }
}

const tool = (name: string): ToolDefinition => MEMORY_TOOLS.find((t) => t.spec.name === name)!

describe('update_task', () => {
  it('отклоняет неверный статус понятной ошибкой', () => {
    const r = tool('update_task').parse({ id: 't1', status: 'finished' })
    expect(r).toEqual({
      ok: false,
      error: 'Статус должен быть одним из: active, waiting, done, postponed.'
    })
  })
  it('меняет статус существующей задачи', async () => {
    const t = tool('update_task')
    const p = t.parse({ id: 't1', status: 'done' })
    expect(p.ok).toBe(true)
    const r = await t.run(p.ok ? p.args : {}, ctx(fakeMemory()))
    expect(r).toMatchObject({ ok: true, text: 'Задача «Отчёт»: статус done.' })
  })
  it('сообщает, если задачи нет', async () => {
    const r = await tool('update_task').run({ id: 'zzz', status: 'done' }, ctx(fakeMemory()))
    expect(r.ok).toBe(false)
  })
})

describe('remember', () => {
  it('говорит в роде Луны', async () => {
    const m = fakeMemory()
    const f = await tool('remember').run(
      { text: 'Люблю короткие ответы', layer: 'profile' },
      ctx(m, 'female')
    )
    const male = await tool('remember').run({ text: 'Люблю кофе', layer: 'fact' }, ctx(m, 'male'))
    expect(f.text).toBe('Запомнила: «Люблю короткие ответы».')
    expect(male.text).toBe('Запомнил: «Люблю кофе».')
  })
  it('не сохраняет чувствительное', async () => {
    const m = fakeMemory()
    const r = await tool('remember').run({ text: 'номер карты 4276 1234', layer: 'fact' }, ctx(m))
    expect(r.ok).toBe(false)
    expect(m.added).toEqual([])
  })
  it('отклоняет неверный слой', () => {
    expect(tool('remember').parse({ text: 'x', layer: 'secret' }).ok).toBe(false)
  })
})

describe('create_task', () => {
  it('требует название', () => {
    expect(tool('create_task').parse({ title: '  ' }).ok).toBe(false)
  })
})
