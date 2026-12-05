import { contextBridge, ipcRenderer } from 'electron'
import {
  IPC,
  type LunaAPI,
  type LunaSnapshot,
  type MenuActionId,
  type PanelView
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
  getSettings: () => ipcRenderer.invoke(IPC.settingsGet),
  saveSettings: (patch) => ipcRenderer.invoke(IPC.settingsSave, patch),
  saveProviderKey: (providerId, value) =>
    ipcRenderer.invoke(IPC.settingsProviderKey, providerId, value),
  testProvider: () => ipcRenderer.invoke(IPC.settingsTest),

  getViewMode: () => ipcRenderer.invoke(IPC.modeGet),
  toggleViewMode: () => ipcRenderer.send(IPC.modeToggle),
  setViewMode: (mode: ViewMode) => ipcRenderer.send(IPC.modeSet, mode),
  onViewModeChanged: (callback) => {
    const listener = (_event: unknown, mode: ViewMode): void => callback(mode)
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
