import { BrowserWindow } from 'electron'
import { join } from 'path'
import { is } from '@electron-toolkit/utils'
import { ShowGate } from './gate'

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

/**
 * Привязывает показ окна к загрузке страницы: apply вызывается, когда окно нужно видимым
 * и страница готова (в том числе после перезагрузки). Скрытие отменяет отложенный показ.
 */
export function onceRendered(win: BrowserWindow, apply: () => void): ShowGate {
  const gate = new ShowGate(
    () => {
      if (!win.isDestroyed()) apply()
    },
    win.webContents.getURL() !== '' && !win.webContents.isLoading()
  )
  win.webContents.on('did-start-loading', () => gate.loadStarted())
  win.webContents.on('did-finish-load', () => gate.loadFinished())
  return gate
}

/** Скрытые окна встроенного браузера (поиск, чтение страниц): им состояние Луны не рассылаем. */
export const webWindowIds = new Set<number>()

/** Окна интерфейса Луны: значок, панель, полное окно. */
export function allWindows(): BrowserWindow[] {
  return BrowserWindow.getAllWindows().filter((w) => !webWindowIds.has(w.id))
}
