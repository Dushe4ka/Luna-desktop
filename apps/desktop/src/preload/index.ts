import { contextBridge, ipcRenderer } from 'electron'
import {
  IPC,
  type ConversationsState,
  type LunaAPI,
  type LunaSnapshot,
  type MenuActionId,
  type MessageItem,
  type ModeOrigin,
  type PanelView,
  type SettingsData
} from '../shared/luna'
import type { ViewMode } from '../shared/types'

// Узкий мост: интерфейс получает только перечисленные функции, без прямого доступа к Node.js.
const luna: LunaAPI = {
  getSnapshot: () => ipcRenderer.invoke(IPC.snapshot),

  onSnapshot: (callback) => {
    const listener = (_event: unknown, snapshot: LunaSnapshot): void => callback(snapshot)
    ipcRenderer.on(IPC.state, listener)
    return () => ipcRenderer.removeListener(IPC.state, listener)
  },

  onPanelView: (callback) => {
    const listener = (_event: unknown, view: PanelView): void => callback(view)
    ipcRenderer.on(IPC.panelView, listener)
    return () => ipcRenderer.removeListener(IPC.panelView, listener)
  },

  openPanel: (view) => ipcRenderer.send(IPC.openPanel, view),
  hidePanel: () => ipcRenderer.send(IPC.hidePanel),
  action: (id: MenuActionId) => ipcRenderer.send(IPC.action, id),
  submit: (text: string) => ipcRenderer.send(IPC.submit, text),
  dragBy: (dx: number, dy: number) => ipcRenderer.send(IPC.dragBy, dx, dy),
  stop: () => ipcRenderer.send(IPC.stop),
  decide: (id: string, allow: boolean) => ipcRenderer.send(IPC.decide, id, allow),
  listMemory: () => ipcRenderer.invoke(IPC.memoryList),
  deleteMemory: (kind, id) => ipcRenderer.send(IPC.memoryDelete, kind, id),
  onMemoryChanged: (callback) => {
    const listener = (): void => callback()
    ipcRenderer.on(IPC.memoryChanged, listener)
    return () => ipcRenderer.removeListener(IPC.memoryChanged, listener)
  },
  updateTaskStatus: (id, status) => ipcRenderer.send(IPC.tasksUpdateStatus, id, status),
  deleteTask: (id) => ipcRenderer.send(IPC.tasksDelete, id),
  listJournal: () => ipcRenderer.invoke(IPC.journalList),
  listConversations: () => ipcRenderer.invoke(IPC.convList),
  createConversation: () => ipcRenderer.invoke(IPC.convCreate),
  selectConversation: (id) => ipcRenderer.send(IPC.convSelect, id),
  renameConversation: (id, title) => ipcRenderer.invoke(IPC.convRename, id, title),
  deleteConversation: (id) => ipcRenderer.send(IPC.convDelete, id),
  getMessages: () => ipcRenderer.invoke(IPC.convMessages),
  onConversations: (callback) => {
    const listener = (_event: unknown, state: ConversationsState): void => callback(state)
    ipcRenderer.on(IPC.convChanged, listener)
    return () => ipcRenderer.removeListener(IPC.convChanged, listener)
  },
  onMessages: (callback) => {
    const listener = (_event: unknown, messages: MessageItem[]): void => callback(messages)
    ipcRenderer.on(IPC.convMessages, listener)
    return () => ipcRenderer.removeListener(IPC.convMessages, listener)
  },
  getSettings: () => ipcRenderer.invoke(IPC.settingsGet),
  saveSettings: (patch) => ipcRenderer.invoke(IPC.settingsSave, patch),
  onSettingsChanged: (callback) => {
    const listener = (_event: unknown, settings: SettingsData): void => callback(settings)
    ipcRenderer.on(IPC.settingsChanged, listener)
    return () => ipcRenderer.removeListener(IPC.settingsChanged, listener)
  },
  saveProviderKey: (providerId, value) =>
    ipcRenderer.invoke(IPC.settingsProviderKey, providerId, value),
  testProvider: () => ipcRenderer.invoke(IPC.settingsTest),

  getViewMode: () => ipcRenderer.invoke(IPC.modeGet),
  toggleViewMode: () => ipcRenderer.send(IPC.modeToggle),
  setViewMode: (mode: ViewMode) => ipcRenderer.send(IPC.modeSet, mode),
  onViewModeChanged: (callback) => {
    const listener = (_event: unknown, mode: ViewMode, origin: ModeOrigin): void =>
      callback(mode, origin === 'left' ? 'left' : 'right')
    ipcRenderer.on(IPC.modeChanged, listener)
    return () => ipcRenderer.removeListener(IPC.modeChanged, listener)
  },
  onLeave: (callback) => {
    const listener = (): void => callback()
    ipcRenderer.on(IPC.modeLeave, listener)
    return () => ipcRenderer.removeListener(IPC.modeLeave, listener)
  },
  leaveDone: (mode: ViewMode) => ipcRenderer.send(IPC.modeLeaveDone, mode),
  onFocusInput: (callback) => {
    const listener = (): void => callback()
    ipcRenderer.on(IPC.focusInput, listener)
    return () => ipcRenderer.removeListener(IPC.focusInput, listener)
  },
  onOpenSection: (callback) => {
    const listener = (_event: unknown, section: string): void => callback(section)
    ipcRenderer.on(IPC.openSection, listener)
    return () => ipcRenderer.removeListener(IPC.openSection, listener)
  }
}

contextBridge.exposeInMainWorld('luna', luna)
