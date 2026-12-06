import { beforeEach, describe, expect, it, vi } from 'vitest'

// Главный процесс без Electron: окна, журнал, ключи, настройки и агент — заглушки.
vi.mock('electron', () => ({ app: { quit: vi.fn() } }))
vi.mock('../../src/main/web/browser', () => ({ browserSearch: vi.fn(), readPage: vi.fn() }))
vi.mock('../../src/main/windows', () => ({
  allWindows: () => [],
  hidePanel: vi.fn(),
  isPanelVisible: () => false,
  openMainWindow: vi.fn(),
  showPanel: vi.fn()
}))
vi.mock('../../src/main/journal', () => ({ journal: vi.fn() }))
vi.mock('../../src/main/secrets', () => ({
  getSecret: vi.fn(async () => null),
  keyAccount: (id: string) => id
}))
const settings = vi.hoisted(() => ({
  accessLevel: 'ask',
  allowlist: [],
  persona: 'female',
  searchProvider: 'wikipedia',
  searxngURL: '',
  model: 'm',
  vaultDir: '/nonexistent',
  activeConversationId: null as string | null
}))
vi.mock('../../src/main/settings', () => ({
  getSettings: () => settings,
  saveSettings: vi.fn((patch: Partial<typeof settings>) => Object.assign(settings, patch))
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
  HISTORY_LIMIT: 100,
  runTurn: (...args: unknown[]) => runTurn(...args),
  toolSpecs: () => []
}))

const { openMemoryStore, submit } = await import('../../src/main/chat')
const { runMenuAction } = await import('../../src/main/menu-actions')
const { getSnapshot, isPaused } = await import('../../src/main/state')

openMemoryStore(':memory:')

describe('Пауза', () => {
  beforeEach(() => {
    runTurn.mockReset()
    if (isPaused()) runMenuAction('pause')
  })

  it('во время хода останавливает его, значок остаётся на паузе', async () => {
    let signal: AbortSignal | undefined
    let onDelta: ((text: string) => void) | undefined
    let started!: () => void
    const turnStarted = new Promise<void>((r) => (started = r))
    runTurn.mockImplementation(
      (o: { signal: AbortSignal; onDelta: (t: string) => void }) =>
        new Promise((_resolve, reject) => {
          signal = o.signal
          onDelta = o.onDelta
          started()
          o.signal.addEventListener('abort', () => reject(new Error('aborted')))
        })
    )
    const pending = submit('привет')
    await turnStarted
    runMenuAction('pause')
    await pending
    // Запоздалый кусок ответа не перезаписывает паузу.
    onDelta?.('поздний ответ')

    expect(signal?.aborted).toBe(true)
    expect(isPaused()).toBe(true)
    expect(getSnapshot().state).toBe('paused')
  })

  it('запрос на паузе отвечает сообщением о паузе и не запускает ход', async () => {
    runMenuAction('pause')
    await submit('привет')
    expect(runTurn).not.toHaveBeenCalled()
    expect(getSnapshot().state).toBe('paused')
    expect(getSnapshot().reply).toBe('Луна на паузе. Снимите паузу в меню, чтобы продолжить.')
  })

  it('снятие паузы возвращает значок в покой', () => {
    runMenuAction('pause')
    runMenuAction('pause')
    expect(isPaused()).toBe(false)
    expect(getSnapshot().state).toBe('idle')
  })
})
