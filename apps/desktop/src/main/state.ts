import { allWindows } from './windows'
import { IPC, type LunaSnapshot } from '../shared/luna'
import type { FocusedWindow } from './context/screen'
import type { Settings } from './settings'

/** Состояние Луны в главном процессе: снимок для окон, окно-цель, пауза. */
let snapshot: LunaSnapshot = {
  state: 'idle',
  mode: 'assist',
  reply: null,
  screenNote: null,
  approval: null,
  fullAccess: false,
  hotkeyErrors: []
}
/** Окно, с которым работал пользователь до вызова Луны. Запоминается при открытии панели. */
let foreground: FocusedWindow | null = null
let paused = false

/** Начальное состояние из настроек. Вызывается при запуске до создания окон. */
export function initState(settings: Settings): void {
  snapshot = { ...snapshot, mode: settings.mode, fullAccess: settings.accessLevel === 'full' }
}

export function getSnapshot(): LunaSnapshot {
  return snapshot
}

/** Меняет состояние и рассылает его во все окна. */
export function update(patch: Partial<LunaSnapshot>): void {
  snapshot = { ...snapshot, ...patch }
  for (const win of allWindows()) win.webContents.send(IPC.state, snapshot)
}

export function getForeground(): FocusedWindow | null {
  return foreground
}

export function setForeground(win: FocusedWindow | null): void {
  foreground = win
}

export function isPaused(): boolean {
  return paused
}

export function setPaused(value: boolean): void {
  paused = value
}
