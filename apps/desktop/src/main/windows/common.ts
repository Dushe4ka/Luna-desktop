import { BrowserWindow } from 'electron'
import { join } from 'path'
import { is } from '@electron-toolkit/utils'

export type WindowView = 'orb' | 'panel' | 'main'

/** Загружает нужный вид в одном и том же бандле интерфейса: через параметр ?view=. */
export function loadView(win: BrowserWindow, view: WindowView): void {
  const devUrl = process.env['ELECTRON_RENDERER_URL']
  if (is.dev && devUrl) {
    void win.loadURL(`${devUrl}?view=${view}`)
  } else {
    void win.loadFile(join(__dirname, '../renderer/index.html'), { query: { view } })
  }
}

export function basePreferences(): Electron.WebPreferences {
  return {
    preload: join(__dirname, '../preload/index.js'),
    contextIsolation: true,
    nodeIntegration: false,
    sandbox: true
  }
}

/** Прозрачное окно без рамки, всегда поверх обычных окон. */
export function makeOverlayWindow(width: number, height: number): BrowserWindow {
  const win = new BrowserWindow({
    width,
    height,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    hasShadow: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    show: false,
    webPreferences: basePreferences()
  })
  win.setAlwaysOnTop(true, 'floating')
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
  return win
}

/** Выполняет действие сразу, а если страница ещё грузится — после ready-to-show (без мигания). */
export function whenReady(win: BrowserWindow, action: () => void): void {
  if (win.webContents.isLoading()) win.once('ready-to-show', action)
  else action()
}

export function allWindows(): BrowserWindow[] {
  return BrowserWindow.getAllWindows()
}
