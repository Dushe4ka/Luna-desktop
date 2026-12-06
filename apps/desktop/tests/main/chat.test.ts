import { beforeEach, describe, expect, it, vi } from 'vitest'

// Главный процесс без Electron: окна, журнал, ключи, настройки и агент — заглушки.
vi.mock('electron', () => ({ app: { quit: vi.fn() } }))
vi.mock('../../src/main/web/browser', () => ({ browserSearch: vi.fn(), readPage: vi.fn() }))
vi.mock('../../src/main/windows', () => ({ allWindows: () => [] }))
const journal = vi.fn()
vi.mock('../../src/main/journal', () => ({ journal: (...args: unknown[]) => journal(...args) }))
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
  saveSettings: (patch: Partial<typeof settings>) => Object.assign(settings, patch)
}))
const screenRead = vi.fn()
vi.mock('../../src/main/screen-request', () => ({
  readScreenForRequest: (...args: unknown[]) => screenRead(...args)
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

const {
  getConversations,
  getFallbackMessages,
  isDbUnavailable,
  openMemoryStore,
  stopTurn,
  submit
} = await import('../../src/main/chat')
const { getSnapshot } = await import('../../src/main/state')

openMemoryStore(':memory:')

describe('база бесед', () => {
  it('открытая база не помечена недоступной', () => {
    expect(isDbUnavailable()).toBe(false)
  })
})

describe('chat.submit', () => {
  beforeEach(() => {
    journal.mockReset()
    runTurn.mockReset()
    summarizeHistory.mockReset()
    providerGet.mockReset()
    screenRead.mockReset()
    screenRead.mockResolvedValue({ requestContext: '', note: null })
    // Каждый тест — в новой беседе.
    settings.activeConversationId = null
  })

  /** Сообщения активной беседы: роль и текст (ошибки — с пометкой). */
  const activeMessages = (): string[][] => {
    const svc = getConversations()
    const id = svc?.activeId()
    return svc && id
      ? svc
          .messages(id)
          .map((m) => (m.kind === 'error' ? [m.role, m.text, 'error'] : [m.role, m.text]))
      : []
  }

  it('ошибка провайдера снимает ход и попадает в беседу', async () => {
    providerGet.mockResolvedValue({ error: 'Не указан ключ провайдера.' })
    await submit('привет')
    expect(getSnapshot().state).toBe('error')
    expect(activeMessages()).toEqual([
      ['user', 'привет'],
      ['assistant', 'Не указан ключ провайдера.', 'error']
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
      return 'a'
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
    expect(journal).toHaveBeenCalledWith({ kind: 'summary', detail: 'сжато реплик: 2' })
  })

  it('успешный ход пишет в беседу вопрос и ответ, история для модели — из беседы', async () => {
    providerGet.mockResolvedValue({ provider: {} })
    summarizeHistory.mockResolvedValue('сводка')
    const seen: unknown[][] = []
    runTurn.mockImplementation(async (o: { history: unknown[] }) => {
      seen.push([...o.history])
      return 'ответ'
    })
    await submit('первый вопрос')
    expect(activeMessages()).toEqual([
      ['user', 'первый вопрос'],
      ['assistant', 'ответ']
    ])
    expect(getConversations()?.list()[0].title).toBe('первый вопрос')
    await submit('второй вопрос')
    // HISTORY_LIMIT в заглушке — 1: модель получает только последнее сообщение беседы.
    expect(seen[1]).toEqual([{ role: 'assistant', content: 'ответ' }])
  })

  it('ошибка модели сохраняется как error и не уходит модели в историю', async () => {
    providerGet.mockResolvedValue({ provider: {} })
    runTurn.mockRejectedValueOnce(new Error('500 boom'))
    await submit('первый')
    expect(activeMessages()).toEqual([
      ['user', 'первый'],
      ['assistant', 'Ошибка модели: 500 boom', 'error']
    ])
    const seen: unknown[][] = []
    runTurn.mockImplementation(async (o: { history: unknown[] }) => {
      seen.push([...o.history])
      return 'ок'
    })
    await submit('второй')
    expect(seen[0]).toEqual([{ role: 'user', content: 'первый' }])
  })

  it('неудачная сводка не сдвигает отметку и не удаляет сообщения', async () => {
    providerGet.mockResolvedValue({ provider: {} })
    runTurn.mockResolvedValue('ответ')
    summarizeHistory.mockRejectedValue(new Error('нет сети'))
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    await submit('первый')
    await submit('второй')
    expect(summarizeHistory).toHaveBeenCalledTimes(1)
    await submit('третий')
    warn.mockRestore()
    // Отметка не сдвинулась: во второй попытке снова те же старые реплики с самого начала.
    expect(summarizeHistory).toHaveBeenCalledTimes(2)
    const firstTry = summarizeHistory.mock.calls[0][2] as { content: string }[]
    const secondTry = summarizeHistory.mock.calls[1][2] as { content: string }[]
    expect(firstTry[0].content).toBe('первый')
    expect(secondTry[0].content).toBe('первый')
    expect(activeMessages()).toHaveLength(6)
    const svc = getConversations()
    expect(svc?.summary(svc.activeId() ?? '')).toBe('')
  })

  it('остановленный ход оставляет вопрос в беседе, ответа нет', async () => {
    providerGet.mockResolvedValue({ provider: {} })
    runTurn.mockImplementation(
      (o: { signal: AbortSignal }) =>
        new Promise((_resolve, reject) =>
          o.signal.addEventListener('abort', () => reject(new Error('aborted')))
        )
    )
    const pending = submit('долгий вопрос')
    await vi.waitFor(() => expect(runTurn).toHaveBeenCalled())
    // Вопрос виден сразу, ещё до ответа.
    expect(activeMessages()).toEqual([['user', 'долгий вопрос']])
    stopTurn()
    await pending
    expect(activeMessages()).toEqual([['user', 'долгий вопрос']])
  })

  it('ответ остановленного хода в беседу не пишется', async () => {
    providerGet.mockResolvedValue({ provider: {} })
    let finish!: (text: string) => void
    // Ход не слушает сигнал и завершается уже после «Стоп».
    runTurn.mockImplementation(() => new Promise<string>((r) => (finish = r)))
    const pending = submit('вопрос')
    await vi.waitFor(() => expect(runTurn).toHaveBeenCalled())
    stopTurn()
    finish('поздний ответ')
    await pending
    expect(activeMessages()).toEqual([['user', 'вопрос']])
  })

  it('сбой записи в базу: ход идёт с историей в памяти и показывает заметку', async () => {
    providerGet.mockResolvedValue({ provider: {} })
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const svc = getConversations()!
    const spy = vi.spyOn(svc, 'addUserMessage').mockImplementation(() => {
      throw new Error('disk I/O error')
    })
    runTurn.mockResolvedValue('ответ')
    await submit('вопрос')
    spy.mockRestore()
    warn.mockRestore()
    expect(runTurn).toHaveBeenCalledTimes(1)
    expect(getSnapshot().state).toBe('idle')
    expect(getSnapshot().screenNote).toContain('Не удалось сохранить беседу')
    // Ответ в базу не попал: беседа без записей этого хода.
    expect(activeMessages().some((m) => m[1] === 'ответ')).toBe(false)
    // Но виден в ленте сеанса: вопрос и ответ хода не пропадают с экрана.
    expect(getFallbackMessages().map((m) => [m.role, m.text])).toEqual([
      ['user', 'вопрос'],
      ['assistant', 'ответ']
    ])
  })

  it('сбой записи ответа: заметка остаётся, ход не падает', async () => {
    providerGet.mockResolvedValue({ provider: {} })
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const svc = getConversations()!
    const spy = vi.spyOn(svc, 'addReply').mockImplementation(() => {
      throw new Error('disk full')
    })
    runTurn.mockResolvedValue('ответ')
    await submit('вопрос')
    spy.mockRestore()
    warn.mockRestore()
    expect(getSnapshot().state).toBe('idle')
    expect(getSnapshot().screenNote).toContain('Не удалось сохранить беседу')
  })

  it('заметка о сбое базы не теряется, когда приходит заметка об экране', async () => {
    providerGet.mockResolvedValue({ provider: {} })
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const svc = getConversations()!
    const spy = vi.spyOn(svc, 'addUserMessage').mockImplementation(() => {
      throw new Error('locked')
    })
    screenRead.mockResolvedValue({ requestContext: '', note: 'Прочитано с экрана: Safari.' })
    runTurn.mockResolvedValue('ответ')
    await submit('что на экране')
    spy.mockRestore()
    warn.mockRestore()
    const note = getSnapshot().screenNote ?? ''
    expect(note).toContain('Не удалось сохранить беседу')
    expect(note).toContain('Прочитано с экрана: Safari.')
  })

  it('беседу удалили посреди хода: ответ не пишется, заметки о сбое базы нет', async () => {
    providerGet.mockResolvedValue({ provider: {} })
    const svc = getConversations()!
    runTurn.mockImplementation(async () => {
      svc.remove(svc.activeId() ?? '')
      return 'ответ'
    })
    const before = svc.list().length
    await submit('удалённая беседа')
    expect(getSnapshot().state).toBe('idle')
    expect(getSnapshot().screenNote).toBeNull()
    expect(svc.list()).toHaveLength(before)
  })

  it('сбой базы при сжатии после хорошего ответа не становится ошибкой модели', async () => {
    providerGet.mockResolvedValue({ provider: {} })
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const svc = getConversations()!
    runTurn.mockResolvedValue('ответ')
    await submit('первый')
    await submit('второй')
    const spy = vi.spyOn(svc, 'forCompression').mockImplementation(() => {
      throw new Error('disk I/O error')
    })
    await submit('третий')
    spy.mockRestore()
    expect(getSnapshot().state).toBe('idle')
    expect(activeMessages().some((m) => m[2] === 'error')).toBe(false)
    expect(warn).toHaveBeenCalledWith('Сжатие истории не удалось:', 'disk I/O error')
    warn.mockRestore()
  })
})
