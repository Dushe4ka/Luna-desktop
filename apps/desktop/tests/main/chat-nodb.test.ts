import { describe, expect, it, vi } from 'vitest'

// База не открывается: запуск не падает, Луна отвечает без сохранения бесед и памяти.
vi.mock('electron', () => ({ app: { quit: vi.fn() } }))
vi.mock('../../src/main/windows', () => ({ allWindows: () => [] }))
vi.mock('../../src/main/journal', () => ({ journal: vi.fn() }))
vi.mock('../../src/main/secrets', () => ({
  getSecret: vi.fn(async () => null),
  keyAccount: (id: string) => id
}))
vi.mock('../../src/main/settings', () => ({
  getSettings: () => ({
    accessLevel: 'ask',
    allowlist: [],
    persona: 'female',
    searchProvider: 'wikipedia',
    searxngURL: '',
    model: 'm',
    vaultDir: '/nonexistent',
    activeConversationId: null
  }),
  saveSettings: vi.fn()
}))
vi.mock('../../src/main/memory/vault', () => ({ writeVault: vi.fn() }))
vi.mock('../../src/main/provider', () => ({
  ProviderCache: class {
    async get(): Promise<{ provider: object }> {
      return { provider: {} }
    }
    reset = vi.fn()
  }
}))
const runTurn = vi.fn()
vi.mock('../../src/main/agent', () => ({
  autoApprove: () => false,
  createProvider: vi.fn(),
  findTool: () => undefined,
  killRunningCommands: vi.fn(),
  summarizeHistory: vi.fn(),
  pickRole: () => 'default',
  READ_ONLY: [],
  HISTORY_LIMIT: 24,
  runTurn: (...args: unknown[]) => runTurn(...args),
  toolSpecs: () => []
}))

const { getConversations, getStore, openMemoryStore, submit } = await import('../../src/main/chat')
const { getSnapshot } = await import('../../src/main/state')

describe('База недоступна', () => {
  it('запуск не падает, ход идёт с историей в памяти процесса, заметка — один раз', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    expect(() => openMemoryStore('/nonexistent-dir/luna/memory.sqlite')).not.toThrow()
    expect(warn).toHaveBeenCalledTimes(1)
    warn.mockRestore()
    expect(getStore()).toBeNull()
    expect(getConversations()).toBeNull()

    const seen: unknown[][] = []
    runTurn.mockImplementation(
      async (o: { history: unknown[]; toolContext: { memory: { listTasks(): unknown } } }) => {
        seen.push([...o.history])
        // Инструменты памяти получают понятную ошибку, а не падение хода.
        expect(() => o.toolContext.memory.listTasks()).toThrow('Память недоступна')
        o.history.push({ role: 'user', content: 'q' }, { role: 'assistant', content: 'a' })
        return 'a'
      }
    )
    await submit('первый')
    expect(getSnapshot().screenNote).toBe('Беседы и память не сохраняются: база недоступна.')
    await submit('второй')
    expect(seen[1]).toHaveLength(2)
    expect(getSnapshot().screenNote).toBeNull()
  })
})
