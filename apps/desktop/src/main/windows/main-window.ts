import { app, BrowserWindow, screen } from 'electron'
import { basePreferences, loadView, onceRendered } from './common'
import type { ShowGate } from './gate'

export interface MainBounds {
  x: number
  y: number
  width: number
  height: number
}

export interface MainWindowOptions {
  /** Сохранённые границы; применяются, только если пересекаются с каким-то экраном. */
  bounds: MainBounds | null
  /** Красная кнопка закрытия: окно не закрываем, а переходим в режим значка. */
  onCloseRequest: () => void
  onBoundsChanged: (bounds: MainBounds) => void
}

const DEFAULT_SIZE = { width: 1120, height: 740 }
const BOUNDS_DEBOUNCE_MS = 500

let mainWindow: BrowserWindow | null = null
let quitting = false
let gate: ShowGate | null = null

/** Включается на before-quit: тогда закрытие окна не перехватываем. */
export function setQuitting(value: boolean): void {
  quitting = value
}

function intersectsDisplay(b: MainBounds): boolean {
  return screen.getAllDisplays().some((d) => {
    const a = d.workArea
    return (
      b.x < a.x + a.width && b.x + b.width > a.x && b.y < a.y + a.height && b.y + b.height > a.y
    )
  })
}

/** Полное окно Луны: создаётся один раз, скрывается и показывается, не уничтожаясь. */
export function createMainWindow(options: MainWindowOptions): BrowserWindow {
  const saved = options.bounds && intersectsDisplay(options.bounds) ? options.bounds : null
  const win = new BrowserWindow({
    ...(saved ?? DEFAULT_SIZE),
    minWidth: 720,
    minHeight: 520,
    title: 'Луна',
    titleBarStyle: 'hiddenInset',
    backgroundColor: '#0b0d14',
    show: false,
    fullscreenable: true,
    webPreferences: basePreferences()
  })
  mainWindow = win
  loadView(win, 'main')
  gate = onceRendered(win, () => {
    if (win.isMinimized()) win.restore()
    win.show()
    // Из другой программы окно без этого получает фокус, а ввод остаётся у неё (macOS).
    app.focus({ steal: true })
    win.focus()
  })

  let timer: ReturnType<typeof setTimeout> | null = null
  const scheduleBounds = (): void => {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => {
      timer = null
      if (!win.isDestroyed() && !win.isFullScreen() && !win.isMinimized()) {
        options.onBoundsChanged(win.getBounds())
      }
    }, BOUNDS_DEBOUNCE_MS)
  }
  win.on('resize', scheduleBounds)
  win.on('move', scheduleBounds)

  win.on('close', (event) => {
    if (quitting) return
    event.preventDefault()
    options.onCloseRequest()
  })
  win.on('closed', () => {
    if (timer) clearTimeout(timer)
    mainWindow = null
    gate = null
  })
  return win
}

export function getMainWindow(): BrowserWindow | null {
  return mainWindow && !mainWindow.isDestroyed() ? mainWindow : null
}

/** Показывает и фокусирует полное окно (после загрузки страницы, если она ещё грузится). */
export function showMain(): void {
  gate?.request(true)
}

/** Прячет полное окно: и видимое, и свёрнутое; из полноэкранного режима сначала выходит. */
export function hideMain(): void {
  gate?.request(false)
  const win = getMainWindow()
  if (!win) return
  if (win.isFullScreen()) {
    win.once('leave-full-screen', () => {
      if (!gate?.isWanted() && !win.isDestroyed()) win.hide()
    })
    win.setFullScreen(false)
    return
  }
  win.hide()
}
