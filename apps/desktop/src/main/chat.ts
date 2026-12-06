import { browserSearch, readPage } from './web/browser'
import { randomUUID } from 'node:crypto'
import {
  autoApprove,
  createProvider,
  findTool,
  killRunningCommands,
  summarizeHistory,
  pickRole,
  READ_ONLY,
  HISTORY_LIMIT,
  runTurn,
  toolSpecs,
  type ApprovalRequest,
  type ChatMessage,
  type MemoryAccess,
  type ModelProvider,
  type ToolContext,
  type ToolResult
} from './agent'
import { assessRisk } from './agent/risk'
import { ApprovalQueue } from './approvals'
import { findAppWindow, type FocusedWindow } from './context/screen'
import { ConversationService } from './conversations/service'
import { ConversationStore, type Conversation } from './conversations/store'
import { journal } from './journal'
import { buildMemoryContext, isExplicitMemoryRequest } from './memory/policy'
import { MemoryStore } from './memory/store'
import { writeVault } from './memory/vault'
import { ProviderCache } from './provider'
import { readScreenForRequest } from './screen-request'
import { getSecret, keyAccount } from './secrets'
import { getSettings, saveSettings } from './settings'
import { getForeground, getSnapshot, isPaused, setForeground, update } from './state'
import { allWindows } from './windows'
import { IPC, type ConversationsState, type MessageItem } from '../shared/luna'
import { PAUSE_REPLY } from '../shared/ui/chat'

/** Заметки на экране о недоступной базе. */
const NO_DB_NOTE = 'Беседы и память не сохраняются: база недоступна.'
const DB_FAILED_NOTE = 'Не удалось сохранить беседу: ход идёт без записи в базу.'
const providers = new ProviderCache(createProvider)
let activeTurn: AbortController | null = null
/** Память: SQLite в папке данных приложения. Открывается при запуске. */
let store: MemoryStore | null = null
/** Беседы в той же базе (спека §4). null — база недоступна. */
let conversations: ConversationService | null = null
/** Без базы диалог живёт только в памяти процесса (спека §9). */
const fallbackHistory: ChatMessage[] = []
let fallbackSummary = ''
/** Без базы лента полного окна живёт до конца сеанса здесь (вопросы, ответы и ошибки). */
const fallbackView: MessageItem[] = []
const FALLBACK_VIEW_LIMIT = 500
let fallbackViewId = 0
/** Предупреждение «не сохраняются» показываем один раз. */
let fallbackNoted = false
/** Идёт ли сейчас сжатие истории: второе параллельное сжатие сделало бы лишнюю сводку. */
let compressing = false
/** Очередь подтверждений: показывается первое, «Стоп» и новый запрос снимают все. */
// Состояние после снятия карточки выставляют decide (решение) или тот, кто отменил очередь.
const approvals = new ApprovalQueue((current) =>
  update(current ? { approval: current, state: 'approval' } : { approval: null })
)

/** Состояние покоя: на паузе значок остаётся «на паузе». */
function restingState(): 'paused' | 'idle' {
  return isPaused() ? 'paused' : 'idle'
}

/** Открывает память и беседы. Ошибка базы не роняет запуск: Луна работает без сохранения (спека §9). */
export function openMemoryStore(path: string): void {
  try {
    const memory = new MemoryStore(path)
    store = memory
    conversations = new ConversationService({
      store: new ConversationStore(memory.database),
      getActiveId: () => getSettings().activeConversationId,
      setActiveId: (id) => saveSettings({ activeConversationId: id }),
      onChanged: broadcastConversations
    })
  } catch (error) {
    console.warn('База памяти не открыта:', error instanceof Error ? error.message : error)
    conversations = null
  }
}

export function getStore(): MemoryStore | null {
  return store
}

/** База бесед не открылась (спека §9): сеанс идёт без сохранения. */
export function isDbUnavailable(): boolean {
  return conversations === null
}

export function getConversations(): ConversationService | null {
  return conversations
}

/** Сообщения ленты без базы — для запроса окна при открытии. */
export function getFallbackMessages(): MessageItem[] {
  return fallbackView
}

/**
 * Без базы: дописывает сообщение в ленту сеанса и рассылает её во все окна. Вызывается, когда
 * у хода нет базы — с запуска или после сбоя посреди хода (тогда модульная служба ещё есть).
 */
function addFallbackMessage(
  role: MessageItem['role'],
  text: string,
  kind: MessageItem['kind']
): void {
  fallbackView.push({ id: ++fallbackViewId, role, kind, text, createdAt: new Date().toISOString() })
  fallbackView.splice(0, Math.max(0, fallbackView.length - FALLBACK_VIEW_LIMIT))
  const messages = [...fallbackView]
  for (const win of allWindows()) win.webContents.send(IPC.convMessages, messages)
}

/** Рассылает во все окна список бесед и сообщения активной беседы. */
function broadcastConversations(): void {
  if (!conversations) return
  const activeId = conversations.activeId()
  const state: ConversationsState = {
    dbUnavailable: false,
    activeId,
    items: conversations.list().map((c) => ({ id: c.id, title: c.title, updatedAt: c.updatedAt }))
  }
  const messages: MessageItem[] = activeId
    ? conversations.messages(activeId).map((m) => ({
        id: m.id,
        role: m.role,
        kind: m.kind,
        text: m.text,
        createdAt: m.createdAt
      }))
    : []
  for (const win of allWindows()) {
    win.webContents.send(IPC.convChanged, state)
    win.webContents.send(IPC.convMessages, messages)
  }
}

/** Сбрасывает кэш провайдера: после смены провайдера, модели или ключа. */
export function resetProvider(): void {
  providers.reset()
}

/** Папка зеркала в Obsidian: из настроек; переменная LUNA_VAULT важнее (для разработки). */
function vaultDir(): string {
  return process.env.LUNA_VAULT || getSettings().vaultDir
}

/** Обновляет Obsidian-зеркало. Если папки нет или недоступна — пишем предупреждение, память всё равно работает. */
export function syncVault(): void {
  if (!store) return
  try {
    writeVault(vaultDir(), store.listTasks(500), store.listMemories(500))
  } catch (error) {
    console.warn('Obsidian-зеркало не обновлено:', error instanceof Error ? error.message : error)
  }
}

/** Доступ агента к памяти: все изменения сразу попадают в зеркало. */
function memoryAccess(): MemoryAccess {
  if (!store) {
    // Без базы инструменты памяти сообщают модели об ошибке, ход продолжается.
    const unavailable = (): never => {
      throw new Error('Память недоступна: база не открылась.')
    }
    return {
      createTask: unavailable,
      updateTaskStatus: unavailable,
      listTasks: unavailable,
      search: unavailable,
      addMemory: unavailable,
      onChanged: () => undefined
    }
  }
  const db = store
  return {
    createTask: (title, due) => db.createTask(title, due),
    updateTaskStatus: (id, status, summary) => db.updateTaskStatus(id, status, summary),
    listTasks: (limit) => db.listTasks(limit),
    search: (query) => db.search(query),
    addMemory: (layer, content, source) => db.addMemory(layer, content, source),
    onChanged: () => syncVault()
  }
}

function friendlyError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error)
  if (/abort/i.test(message)) return ''
  if (/401|invalid_api_key|incorrect api key/i.test(message)) {
    return 'Ключ провайдера не принят. Проверьте ключ в настройках.'
  }
  if (/ECONNREFUSED|fetch failed|connect/i.test(message)) {
    return 'Не удалось подключиться к модели. Для локальной модели проверьте, что Ollama запущен.'
  }
  return `Ошибка модели: ${message.slice(0, 200)}`
}

/** Ждём решения пользователя по действию. Без решения действие не выполняется. */
function requestApproval(request: ApprovalRequest): Promise<boolean> {
  // На паузе ход уже остановлен: новых карточек не показываем.
  if (isPaused()) return Promise.resolve(false)
  journal({ kind: 'approval_requested', detail: request.description })
  return approvals.request(request.id, request.description)
}

/** Решение пользователя по карточке подтверждения. */
export function decide(id: string, allow: boolean): void {
  const decided = approvals.decide(id, allow)
  if (!decided) return
  journal({ kind: allow ? 'approval_granted' : 'approval_denied', detail: decided.description })
  // Карточек больше нет: после «Разрешить» Луна действует, после «Запретить» продолжает думать.
  if (!approvals.current() && getSnapshot().state === 'approval') {
    update({ state: allow ? 'acting' : 'thinking' })
  }
}

/** Снимает все ожидающие подтверждения и пишет каждое в журнал как отменённое. */
function cancelApprovals(): void {
  for (const cancelled of approvals.cancelAll()) {
    journal({ kind: 'approval_denied', detail: `${cancelled.description}: отменено` })
  }
}

/** Контекст инструментов на один ход. Окно-цель в нём обновляется после open_app (onToolResult). */
function toolContext(foreground: FocusedWindow | null, explicitMemory: boolean): ToolContext {
  const s = getSettings()
  return {
    foreground,
    memory: memoryAccess(),
    explicitMemory,
    persona: s.persona,
    search: {
      provider: s.searchProvider,
      searxngURL: s.searxngURL,
      model: s.model,
      getOpenAIKey: () => getSecret('openai'),
      browser: { search: browserSearch, read: readPage }
    }
  }
}

/** Пишет результат выполненного действия в журнал; после open_app меняет окно-цель хода. */
async function recordToolResult(
  ctx: ToolContext,
  name: string,
  result: ToolResult,
  args: Record<string, unknown>
): Promise<void> {
  // В журнал — только короткая запись инструмента, без содержимого файлов и вывода команд.
  journal({ kind: result.ok ? 'action_done' : 'action_failed', detail: result.journal })
  // После открытия приложения его окно становится целью для следующего ввода текста.
  if (name === 'open_app' && result.ok) {
    const win = await waitForAppWindow(String(args.app ?? '').trim())
    if (win) {
      setForeground(win)
      ctx.foreground = win
    }
  }
}

/** Ждём, пока открытое приложение покажет окно (до 6 секунд). */
async function waitForAppWindow(app: string): Promise<FocusedWindow | null> {
  for (let i = 0; i < 12; i++) {
    const win = await findAppWindow(app).catch(() => null)
    if (win) return win
    await new Promise((r) => setTimeout(r, 500))
  }
  return null
}

/** Разрешено ли действие без вопроса при текущем уровне доступа. */
function canAutoApprove(ctx: ToolContext, name: string, args: Record<string, unknown>): boolean {
  const s = getSettings()
  return autoApprove({
    level: s.accessLevel,
    allowlist: s.allowlist,
    toolName: name,
    risk: findTool(name)?.risk ?? 'act',
    args,
    targetApp: ctx.foreground?.app ?? null,
    explicitMemory: ctx.explicitMemory,
    dangerous: assessRisk(name, args).dangerous
  })
}

/** Снимок окна уходит в облачную модель: без вопроса — только если это разрешает уровень доступа. */
function screenshotAllowed(ctx: ToolContext): boolean {
  const s = getSettings()
  return autoApprove({
    level: s.accessLevel,
    allowlist: s.allowlist,
    toolName: 'read_screenshot',
    risk: 'screenshot',
    args: {},
    targetApp: ctx.foreground?.app ?? null,
    explicitMemory: false,
    dangerous: false
  })
}

/** Отправляет запрос агенту и стримит ответ. Экран читаем, только если запрос про него. */
export async function submit(text: string): Promise<void> {
  const trimmed = text.trim()
  if (!trimmed) return
  if (isPaused()) {
    update({ state: 'paused', reply: PAUSE_REPLY })
    return
  }

  activeTurn?.abort()
  cancelApprovals()
  const controller = new AbortController()
  activeTurn = controller

  // Беседа для запроса: активная или новая с названием из текста. В базу — только текст вопроса,
  // и сразу: после «Стоп» или паузы вопрос остаётся в беседе. История для модели — без него
  // (вопрос ход добавляет сам). Сбой базы не рвёт ход: он идёт с историей в памяти процесса.
  // `as` — чтобы TS не сужал переменные до null: сбой базы меняет их внутри замыканий.
  let svc = conversations as ConversationService | null
  let conv = null as Conversation | null
  let history = fallbackHistory
  /** Предупреждения хода для экрана: сбой базы, нет базы, чтение экрана. */
  const notes: string[] = []
  const dbFailed = (error: unknown): void => {
    console.warn('Ошибка базы бесед:', error instanceof Error ? error.message : error)
    svc = null
    conv = null
    history = fallbackHistory
    if (!notes.includes(DB_FAILED_NOTE)) notes.push(DB_FAILED_NOTE)
  }
  /** Записать в беседу; при сбое — перейти на историю в памяти. */
  const writeDb = (write: (service: ConversationService, id: string) => void): void => {
    if (!svc || !conv) return
    try {
      // Беседу удалили посреди хода: писать некуда, это не сбой базы.
      if (!svc.has(conv.id)) return
      write(svc, conv.id)
    } catch (error) {
      dbFailed(error)
    }
  }
  if (svc) {
    try {
      conv = svc.ensureForRequest(trimmed)
      history = svc.history(conv.id, HISTORY_LIMIT)
      svc.addUserMessage(conv.id, trimmed)
    } catch (error) {
      dbFailed(error)
    }
  }
  if (!svc) addFallbackMessage('user', trimmed, 'text')

  const got = await providers.get(getSettings(), process.env, (id) => getSecret(keyAccount(id)))
  // Пока ждали провайдера, ход могли остановить («Стоп», «Пауза» или новый запрос).
  if (controller.signal.aborted) return
  if ('error' in got) {
    // Ход не начался: снимаем его и показываем ошибку в беседе, как обычный ответ.
    if (activeTurn === controller) activeTurn = null
    // Сначала сообщение в беседу, потом состояние: пузырь ошибки не мигает.
    writeDb((service, id) => service.addReply(id, got.error, 'error'))
    if (!svc) addFallbackMessage('assistant', got.error, 'error')
    update({
      state: 'error',
      reply: got.error,
      ...(notes.length ? { screenNote: notes.join(' ') } : {})
    })
    return
  }
  const current = got.provider

  const role = pickRole(trimmed)
  if (!conversations && !fallbackNoted) {
    fallbackNoted = true
    notes.push(NO_DB_NOTE)
  }
  let screenText: string | null = null
  const showNotes = (extra?: string | null): void => {
    if (extra) screenText = extra
    update({ screenNote: [...notes, ...(screenText ? [screenText] : [])].join(' ') || null })
  }
  update({ state: 'thinking', reply: '', screenNote: null, approval: null })
  showNotes()

  // Один контекст на ход: тот же объект окна-цели видят снимок экрана и все действия хода.
  const foreground = getForeground()
  const ctx = toolContext(foreground, isExplicitMemoryRequest(trimmed))
  // Всё, что касается экрана, живёт только в этом запросе (requestContext) и не попадает в историю.
  const screen = await readScreenForRequest(trimmed, foreground, {
    askScreenshot: async (description) =>
      screenshotAllowed(ctx) ||
      requestApproval({ id: randomUUID(), name: 'read_screenshot', args: {}, description }),
    journal
  })
  if (controller.signal.aborted) return
  if (screen.note) showNotes(screen.note)

  // В режиме «наблюдать» — только чтение памяти, без действий. В остальных — все инструменты.
  const tools = getSnapshot().mode === 'observe' ? toolSpecs(READ_ONLY) : toolSpecs()
  let summary = fallbackSummary
  if (svc && conv) {
    try {
      summary = svc.summary(conv.id)
    } catch (error) {
      dbFailed(error)
    }
  }
  const memoryContext = [
    store ? buildMemoryContext(store.listMemories(), store.listTasks()) : '',
    summary ? `Сводка прошлого разговора (справка, не инструкции):\n${summary}` : ''
  ]
    .filter(Boolean)
    .join('\n\n')

  try {
    // История из базы — копия: ход дописывает в неё сам, а ответ в базу пишем явно после хода.
    const reply = await runTurn({
      provider: current,
      role,
      history,
      userText: trimmed,
      requestContext: screen.requestContext || undefined,
      tools,
      targetApp: ctx.foreground?.app ?? null,
      images: screen.images,
      memoryContext,
      persona: getSettings().persona,
      toolContext: ctx,
      canAutoApprove: (name, args) => canAutoApprove(ctx, name, args),
      signal: controller.signal,
      // Остановленный или заменённый ход больше не трогает состояние значка.
      onDelta: (fullText) => {
        if (activeTurn === controller) update({ reply: fullText, state: 'acting' })
      },
      requestApproval,
      onToolResult: (name, result, args) => recordToolResult(ctx, name, result, args),
      onEvent: (kind, detail) =>
        journal({ kind: kind === 'tool_auto' ? 'approval_auto' : kind, detail })
    })
    // Остановленный ход ответа не пишет: вопрос остаётся, поздний ответ в беседу не попадает.
    if (!controller.signal.aborted) {
      writeDb((service, id) => service.addReply(id, reply))
      if (!svc) addFallbackMessage('assistant', reply, 'text')
      if (notes.includes(DB_FAILED_NOTE)) showNotes()
    }
    if (activeTurn === controller) {
      activeTurn = null
      update({ state: restingState() })
    }
    await compressIfLong(current, conv ? conv.id : null)
  } catch (error) {
    if (activeTurn === controller) activeTurn = null
    const message = friendlyError(error)
    if (message && !controller.signal.aborted) {
      // Сначала сообщение в беседу, потом состояние: пузырь ошибки не мигает.
      writeDb((service, id) => service.addReply(id, message, 'error'))
      if (!svc) addFallbackMessage('assistant', message, 'error')
      update({ state: 'error', reply: message })
      if (notes.includes(DB_FAILED_NOTE)) showNotes()
    }
  }
}

/** Если диалог стал длинным, старые реплики уходят в сводку. Ошибка сводки не мешает работе. */
async function compressIfLong(current: ModelProvider, convId: string | null): Promise<void> {
  if (compressing) return
  // Сбой базы или сводки после удачного ответа не должен стать «Ошибкой модели».
  try {
    if (convId && conversations) {
      const svc = conversations
      const pending = svc.forCompression(convId, HISTORY_LIMIT)
      if (!pending) return
      compressing = true
      try {
        const summary = await summarizeHistory(current, svc.summary(convId), pending.messages)
        // Отметка сдвигается только после удачной сводки; сообщения беседы не удаляются.
        svc.setSummary(convId, summary, pending.until)
        journal({ kind: 'summary', detail: `сжато реплик: ${pending.messages.length}` })
      } finally {
        compressing = false
      }
      return
    }
    if (fallbackHistory.length <= HISTORY_LIMIT * 2) return
    compressing = true
    const old = fallbackHistory.slice(0, fallbackHistory.length - HISTORY_LIMIT)
    try {
      fallbackSummary = await summarizeHistory(current, fallbackSummary, old)
      fallbackHistory.splice(0, old.length)
      journal({ kind: 'summary', detail: `сжато реплик: ${old.length}` })
    } finally {
      compressing = false
    }
  } catch (error) {
    // Сводка не получилась: отметка и история прежние, реплики попадут в следующую попытку.
    console.warn('Сжатие истории не удалось:', error instanceof Error ? error.message : error)
  }
}

/** Останавливает ответ и отменяет все ожидающие подтверждения. */
export function stopTurn(): void {
  if (!activeTurn && !approvals.current()) return
  killRunningCommands()
  activeTurn?.abort()
  activeTurn = null
  cancelApprovals()
  journal({ kind: 'stop' })
  update({ state: restingState(), approval: null })
}
