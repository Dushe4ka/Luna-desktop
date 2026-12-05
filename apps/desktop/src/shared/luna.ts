// Общие типы и имена каналов IPC между главным процессом, мостом (preload) и интерфейсом.
// Не содержит ни одного секрета и не зависит от Electron.

import type {
  AccessLevel,
  AssistantMode,
  Density,
  MemoryLayer,
  MemorySource,
  Persona,
  SearchProviderId,
  TaskStatus,
  Theme,
  ViewMode
} from './types'

/** Состояние значка Луны. */
export type OrbState =
  'idle' | 'listening' | 'thinking' | 'acting' | 'approval' | 'error' | 'paused'

/** Что показывает панель, которая открывается от значка. */
export type PanelView = 'menu' | 'input' | 'memory'

/** Сторона экрана, где был значок: оттуда полное окно появляется при входе. */
export type ModeOrigin = 'left' | 'right'

/** Беседа в списке полного окна. */
export interface ConversationItem {
  id: string
  title: string
  updatedAt: string
}

/** Сообщение беседы. */
export interface MessageItem {
  id: number
  role: 'user' | 'assistant'
  /** error — ошибка провайдера или модели: видна в ленте, модели не отдаётся. */
  kind: 'text' | 'error'
  text: string
  createdAt: string
}

/** Список бесед и активная беседа. */
export interface ConversationsState {
  activeId: string | null
  items: ConversationItem[]
  /** База не открылась: беседы не сохраняются, создать новую нельзя. */
  dbUnavailable: boolean
}

/** Запись журнала для экрана «Журнал». */
export interface JournalItem {
  ts: string
  kind: string
  detail: string
}

/** Виды записей журнала действий Луны. */
export const JOURNAL_KINDS = [
  'read',
  'read_refused',
  'tool_proposed',
  'tool_invalid',
  'tool_denied',
  'approval_requested',
  'approval_granted',
  'approval_denied',
  'approval_auto',
  'settings_changed',
  'action_done',
  'action_failed',
  'stop',
  'summary'
] as const
export type JournalKind = (typeof JOURNAL_KINDS)[number]

/**
 * Группы записей журнала для фильтров экрана. Каждый вид — ровно в одной группе;
 * изменение настроек и сжатие беседы — тоже действия Луны.
 */
export const JOURNAL_GROUPS: Record<
  'read' | 'actions' | 'approvals' | 'refusals' | 'stops',
  readonly string[]
> = {
  read: ['read'],
  actions: [
    'action_done',
    'action_failed',
    'tool_proposed',
    'tool_invalid',
    'settings_changed',
    'summary'
  ],
  approvals: ['approval_requested', 'approval_granted', 'approval_auto'],
  refusals: ['approval_denied', 'tool_denied', 'read_refused'],
  stops: ['stop']
} satisfies Record<string, readonly JournalKind[]>

/** Настройки для экрана. Ключ отдаём только признаком «сохранён». */
export interface SettingsData {
  provider: string
  model: string
  baseURL: string
  searchProvider: SearchProviderId
  searxngURL: string
  vaultDir: string
  excludedApps: string[]
  mode: AssistantMode
  accessLevel: AccessLevel
  persona: Persona
  allowlist: string[]
  theme: Theme
  /** Фон «Созвездия» включён. */
  background: boolean
  density: Density
  /** Ключ сохранён для выбранного провайдера. */
  hasKey: boolean
}

/** Действия из стеклянного меню. */
export type MenuActionId = 'history' | 'text' | 'mode' | 'settings' | 'pause' | 'quit' | 'window'

/** Задача и запись памяти для экрана «Память и задачи». */
export interface TaskItem {
  id: string
  title: string
  status: TaskStatus
  due: string | null
  summary: string
  updatedAt: string
}

export interface MemoryItem {
  id: number
  layer: MemoryLayer
  content: string
  source: MemorySource
  createdAt: string
}

export interface MemorySnapshot {
  tasks: TaskItem[]
  memories: MemoryItem[]
}

export interface LunaSnapshot {
  state: OrbState
  mode: AssistantMode
  /** Последний ответ Луны (в фазе 1 — заглушка, пока не подключена модель). */
  reply: string | null
  /** Полный доступ включён (показываем на значке). */
  fullAccess: boolean
  /** Что прочитано с экрана для последнего запроса, или почему не прочитано. */
  screenNote: string | null
  /** Действие, которое ждёт решения пользователя, или null. */
  approval: { id: string; description: string } | null
  /** Сочетания клавиш, которые не удалось зарегистрировать (заняты системой). */
  hotkeyErrors: string[]
}

export const IPC = {
  snapshot: 'luna:snapshot',
  state: 'luna:state',
  panelView: 'luna:panel-view',
  openPanel: 'luna:open-panel',
  hidePanel: 'luna:hide-panel',
  action: 'luna:action',
  submit: 'luna:submit',
  dragBy: 'luna:drag-by',
  stop: 'luna:stop',
  decide: 'luna:decide',
  memoryList: 'luna:memory-list',
  memoryDelete: 'luna:memory-delete',
  settingsGet: 'luna:settings-get',
  settingsSave: 'luna:settings-save',
  settingsChanged: 'luna:settings-changed',
  settingsProviderKey: 'luna:settings-provider-key',
  settingsTest: 'luna:settings-test',
  convList: 'luna:conv-list',
  convCreate: 'luna:conv-create',
  convSelect: 'luna:conv-select',
  convRename: 'luna:conv-rename',
  convDelete: 'luna:conv-delete',
  convMessages: 'luna:conv-messages',
  convChanged: 'luna:conv-changed',
  tasksUpdateStatus: 'luna:tasks-update-status',
  tasksDelete: 'luna:tasks-delete',
  memoryChanged: 'luna:memory-changed',
  journalList: 'luna:journal-list',
  modeGet: 'luna:mode-get',
  modeToggle: 'luna:mode-toggle',
  modeSet: 'luna:mode-set',
  modeChanged: 'luna:mode-changed',
  modeLeave: 'luna:mode-leave',
  modeLeaveDone: 'luna:mode-leave-done',
  focusInput: 'luna:focus-input',
  openSection: 'luna:open-section'
} as const

/** API, который мост открывает интерфейсу через window.luna. */
export interface LunaAPI {
  getSnapshot(): Promise<LunaSnapshot>
  onSnapshot(callback: (snapshot: LunaSnapshot) => void): () => void
  onPanelView(callback: (view: PanelView) => void): () => void
  openPanel(view: PanelView): void
  hidePanel(): void
  action(id: MenuActionId): void
  submit(text: string): void
  dragBy(dx: number, dy: number): void
  stop(): void
  decide(id: string, allow: boolean): void
  listMemory(): Promise<MemorySnapshot>
  deleteMemory(kind: 'task' | 'memory', id: string): void
  onMemoryChanged(callback: () => void): () => void
  updateTaskStatus(id: string, status: TaskStatus): void
  deleteTask(id: string): void
  listJournal(): Promise<JournalItem[]>
  listConversations(): Promise<ConversationsState>
  /** null — база бесед недоступна. */
  createConversation(): Promise<ConversationItem | null>
  selectConversation(id: string): void
  renameConversation(id: string, title: string): Promise<boolean>
  deleteConversation(id: string): void
  /** Сообщения активной беседы. */
  getMessages(): Promise<MessageItem[]>
  onConversations(callback: (state: ConversationsState) => void): () => void
  onMessages(callback: (messages: MessageItem[]) => void): () => void
  getSettings(): Promise<SettingsData>
  saveSettings(patch: Partial<SettingsData> & { confirmFull?: boolean }): Promise<SettingsData>
  /** Настройки сохранены (в любом окне): тема, фон и плотность применяются везде сразу. */
  onSettingsChanged(callback: (settings: SettingsData) => void): () => void
  saveProviderKey(providerId: string, value: string): Promise<boolean>
  testProvider(): Promise<{ ok: boolean; message: string }>
  getViewMode(): Promise<ViewMode>
  toggleViewMode(): void
  setViewMode(mode: ViewMode): void
  /** origin — сторона экрана, где был значок (для анимации входа полного окна). */
  onViewModeChanged(callback: (mode: ViewMode, origin: ModeOrigin) => void): () => void
  /** Главный процесс просит окно доиграть анимацию ухода. */
  onLeave(callback: () => void): () => void
  /** Окно сообщает, что анимация ухода закончена. */
  leaveDone(mode: ViewMode): void
  onFocusInput(callback: () => void): () => void
  onOpenSection(callback: (section: string) => void): () => void
}
