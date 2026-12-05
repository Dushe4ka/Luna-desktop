import { beforeEach, describe, expect, it, vi } from 'vitest'

// Главный процесс без Electron: окна, журнал, ключи, настройки и агент — заглушки.
vi.mock('electron', () => ({ app: { quit: vi.fn() } }))
vi.mock('../../src/main/windows', () => ({ allWindows: () => [] }))
const journal = vi.fn()
vi.mock('../../src/main/journal', () => ({ journal: (...args: unknown[]) => journal(...args) }))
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
    vaultDir: '/nonexistent'
  })
}))
vi.mock('../../src/main/memory/vault', () => ({ writeVault: vi.fn() }))
const providerGet = vi.fn()
vi.mock('../../src/main/provider', () => ({
  ProviderCache: class {
    get = (...args: unknown[]): unknown => providerGet(...args)
    reset = vi.fn()
  }
}))
const runTurn = vi.fn()
const summarizeHistory = vi.fn()
vi.mock('../../src/main/agent', () => ({
  autoApprove: () => false,
  createProvider: vi.fn(),
  findTool: () => undefined,
  killRunningCommands: vi.fn(),
  summarizeHistory: (...args: unknown[]) => summarizeHistory(...args),
  pickRole: () => 'default',
  READ_ONLY: [],
  HISTORY_LIMIT: 1,
  runTurn: (...args: unknown[]) => runTurn(...args),
  toolSpecs: () => []
}))

const { openMemoryStore, stopTurn, submit } = await import('../../src/main/chat')
const { getSnapshot, getTranscript } = await import('../../src/main/state')

openMemoryStore(':memory:')

describe('chat.submit', () => {
  beforeEach(() => {
    journal.mockReset()
    runTurn.mockReset()
    summarizeHistory.mockReset()
    providerGet.mockReset()
  })

  it('ошибка провайдера снимает ход и попадает в беседу', async () => {
    providerGet.mockResolvedValue({ error: 'Не указан ключ провайдера.' })
    await submit('привет')
    expect(getSnapshot().state).toBe('error')
    expect(
      getTranscript()
        .slice(-2)
        .map((t) => [t.role, t.text])
    ).toEqual([
      ['user', 'привет'],
      ['assistant', 'Не указан ключ провайдера.']
    ])
    // Хода нет: «Стоп» ничего не делает и не пишет в журнал.
    stopTurn()
    expect(journal).not.toHaveBeenCalledWith({ kind: 'stop' })
  })

  it('сжатие истории не запускается второй раз, пока идёт первое', async () => {
    providerGet.mockResolvedValue({ provider: {} })
    runTurn.mockImplementation(async (o: { history: unknown[]; onDelta: (t: string) => void }) => {
      o.history.push({ role: 'user', content: 'q' }, { role: 'assistant', content: 'a' })
      o.onDelta('a')
    })
    let finish!: (summary: string) => void
    summarizeHistory.mockImplementation(() => new Promise<string>((r) => (finish = r)))

    await submit('первый')
    const second = submit('второй')
    await vi.waitFor(() => expect(summarizeHistory).toHaveBeenCalledTimes(1))
    await submit('третий')
    expect(summarizeHistory).toHaveBeenCalledTimes(1)
    finish('сводка')
    await second
    expect(journal).toHaveBeenCalledWith({ kind: 'summary', detail: 'сжато реплик: 3' })
  })
})
