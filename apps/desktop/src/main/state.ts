import { allWindows } from './windows'
import { IPC, type LunaSnapshot, type TranscriptItem } from '../shared/luna'
import type { FocusedWindow } from './context/screen'
import type { Settings } from './settings'

/** Состояние Луны в главном процессе: снимок для окон, лента, окно-цель, пауза. */
let snapshot: LunaSnapshot = {
  state: 'idle',
  mode: 'assist',
  reply: null,
  screenNote: null,
  approval: null,
  fullAccess: false
}
/** Окно, с которым работал пользователь до вызова Луны. Запоминается при открытии панели. */
let foreground: FocusedWindow | null = null
let paused = false

/** Лента полного окна: реплики пользователя и ответы Луны. В памяти процесса. */
const transcript: TranscriptItem[] = []
let transcriptSeq = 0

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

export function getTranscript(): TranscriptItem[] {
  return transcript
}

export function addToTranscript(role: 'user' | 'assistant', text: string): void {
  transcript.push({ id: ++transcriptSeq, role, text, ts: new Date().toISOString() })
  if (transcript.length > 300) transcript.splice(0, transcript.length - 300)
  for (const win of allWindows()) win.webContents.send(IPC.transcript, transcript)
}
