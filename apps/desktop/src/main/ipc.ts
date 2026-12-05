import { ipcMain } from 'electron'
import { decide, getStore, resetProvider, stopTurn, submit, syncVault } from './chat'
import { setExcludedApps } from './context/screen'
import { journal } from './journal'
import { openPanelFor, runMenuAction } from './menu-actions'
import { getSecret, hasSecret, keyAccount, setSecret } from './secrets'
import { getSettings, saveSettings, type Settings } from './settings'
import { getModes } from './modes'
import { getSnapshot, update } from './state'
import { dragBy, hidePanel } from './windows'
import { IPC, type MenuActionId, type PanelView } from '../shared/luna'
import { findProvider } from '../shared/providers'
import { VIEW_MODES, isOneOf } from '../shared/types'

/** Допустимые значения из интерфейса: всё остальное из IPC отбрасываем. */
const PANEL_VIEWS = ['menu', 'input', 'memory', 'settings'] as const satisfies readonly PanelView[]
const MENU_ACTIONS = [
  'history',
  'text',
  'mode',
  'settings',
  'pause',
  'quit',
  'window'
] as const satisfies readonly MenuActionId[]
const MEMORY_KINDS = ['task', 'memory'] as const

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

async function withKeyFlag(s: Settings): Promise<Settings & { hasKey: boolean }> {
  return { ...s, hasKey: await hasSecret(keyAccount(s.provider)) }
}

async function saveFromUI(input: unknown): Promise<Settings & { hasKey: boolean }> {
  const before = getSettings()
  if (!isRecord(input)) return withKeyFlag(before)
  const { confirmFull, ...patch } = input as Partial<Settings> & { confirmFull?: unknown }
  // Режим и геометрию окон ведёт главный процесс, из интерфейса их не принимаем.
  delete (patch as Partial<Settings>).viewMode
  delete (patch as Partial<Settings>).activeConversationId
  delete (patch as Partial<Settings>).orbPosition
  delete (patch as Partial<Settings>).windowBounds
  // Полный доступ включается только с явным подтверждением (спека §6).
  if (patch.accessLevel === 'full' && before.accessLevel !== 'full' && confirmFull !== true) {
    delete patch.accessLevel
  }
  const next = saveSettings(patch)
  if (next.accessLevel !== before.accessLevel) {
    journal({ kind: 'settings_changed', detail: `уровень доступа: ${next.accessLevel}` })
  }
  // Что-то из настроек влияет на работу сразу.
  setExcludedApps(next.excludedApps)
  if (next.provider !== before.provider || next.model !== before.model) resetProvider()
  update({ mode: next.mode, fullAccess: next.accessLevel === 'full' })
  syncVault()
  return withKeyFlag(next)
}

async function saveProviderKey(providerId: unknown, value: unknown): Promise<boolean> {
  if (typeof providerId !== 'string' || typeof value !== 'string') return false
  const key = value.trim()
  if (!findProvider(providerId)?.needsKey || key.length < 8 || key.length > 500) return false
  const ok = await setSecret(keyAccount(providerId), key)
  if (ok) resetProvider()
  return ok
}

async function testProvider(): Promise<{ ok: boolean; message: string }> {
  const s = getSettings()
  const info = findProvider(s.provider)
  const base = s.baseURL || info?.baseURL || ''
  if (!base) return { ok: false, message: 'Адрес не задан.' }
  const key = info?.needsKey ? ((await getSecret(keyAccount(s.provider))) ?? '') : ''
  try {
    const res = await fetch(`${base.replace(/\/$/, '')}/models`, {
      headers: key ? { Authorization: `Bearer ${key}` } : {},
      signal: AbortSignal.timeout(10000)
    })
    if (res.ok) return { ok: true, message: 'Подключение работает.' }
    return { ok: false, message: `Сервер ответил ${res.status}. Проверьте ключ и адрес.` }
  } catch (error) {
    return {
      ok: false,
      message: `Сервер недоступен: ${error instanceof Error ? error.message.slice(0, 120) : String(error)}`
    }
  }
}

function deleteMemory(kind: unknown, id: unknown): void {
  const store = getStore()
  if (!store || !isOneOf(MEMORY_KINDS, kind) || typeof id !== 'string') return
  if (kind === 'task') {
    store.deleteTask(id)
  } else {
    const num = Number(id)
    if (!Number.isInteger(num)) return
    store.deleteMemory(num)
  }
  syncVault()
}

/** Все каналы между интерфейсом и главным процессом. Каждый проверяет типы входа. */
export function registerIpc(): void {
  ipcMain.handle(IPC.snapshot, () => getSnapshot())
  ipcMain.handle(IPC.memoryList, () => {
    const store = getStore()
    return store
      ? { tasks: store.listTasks(200), memories: store.listMemories(200) }
      : { tasks: [], memories: [] }
  })
  ipcMain.handle(IPC.settingsGet, () => withKeyFlag(getSettings()))
  ipcMain.handle(IPC.settingsSave, (_event, input: unknown) => saveFromUI(input))
  ipcMain.handle(IPC.settingsProviderKey, (_event, providerId: unknown, value: unknown) =>
    saveProviderKey(providerId, value)
  )
  ipcMain.handle(IPC.settingsTest, () => testProvider())
  ipcMain.on(IPC.openPanel, (_event, view: unknown) => {
    if (isOneOf(PANEL_VIEWS, view)) void openPanelFor(view)
  })
  ipcMain.on(IPC.memoryDelete, (_event, kind: unknown, id: unknown) => deleteMemory(kind, id))
  ipcMain.on(IPC.hidePanel, () => hidePanel())
  ipcMain.on(IPC.action, (_event, id: unknown) => {
    if (isOneOf(MENU_ACTIONS, id)) runMenuAction(id)
  })
  ipcMain.on(IPC.submit, (_event, text: unknown) => {
    if (typeof text === 'string') void submit(text)
  })
  ipcMain.on(IPC.dragBy, (_event, dx: unknown, dy: unknown) => {
    if (typeof dx === 'number' && typeof dy === 'number' && Number.isFinite(dx + dy)) {
      dragBy(dx, dy)
    }
  })
  ipcMain.handle(IPC.modeGet, () => getModes().current())
  ipcMain.on(IPC.modeToggle, () => getModes().toggle())
  ipcMain.on(IPC.modeSet, (_event, mode: unknown) => {
    if (isOneOf(VIEW_MODES, mode)) getModes().set(mode)
  })
  ipcMain.on(IPC.modeLeaveDone, (_event, mode: unknown) => {
    if (isOneOf(VIEW_MODES, mode)) getModes().leaveDone(mode)
  })
  ipcMain.on(IPC.stop, () => stopTurn())
  ipcMain.on(IPC.decide, (_event, id: unknown, allow: unknown) => {
    if (typeof id === 'string' && typeof allow === 'boolean') decide(id, allow)
  })
}
