import { BrowserWindow, screen } from 'electron'
import { loadView, makeOverlayWindow, onceRendered } from './common'
import type { ShowGate } from './gate'
import { screenSide } from './side'
import type { ModeOrigin } from '../../shared/luna'

/** Видимый размер значка. */
export const ORB_VISUAL = 64
/** Окно значка больше значка: внутри помещаются кольца и свечение, иначе их обрежет. */
export const ORB_WINDOW = 128
export const ORB_INSET = (ORB_WINDOW - ORB_VISUAL) / 2
const EDGE_OFFSET = 28
/** Пауза после последнего сдвига, по истечении которой позиция считается окончательной. */
const MOVED_DEBOUNCE_MS = 300

export interface OrbPosition {
  x: number
  y: number
}

let orbWindow: BrowserWindow | null = null
let orbGate: ShowGate | null = null
let onMoved: ((position: OrbPosition) => void) | null = null
let movedTimer: ReturnType<typeof setTimeout> | null = null
/** Подписчик на перемещение значка (панель следует за ним). */
let onDragged: (() => void) | null = null

export function setOrbDragListener(listener: () => void): void {
  onDragged = listener
}

/** Позиция значка по умолчанию: правый верхний угол основного экрана. */
function defaultPosition(): OrbPosition {
  const area = screen.getPrimaryDisplay().workArea
  return {
    x: Math.round(area.x + area.width - ORB_VISUAL - EDGE_OFFSET - ORB_INSET),
    y: Math.round(area.y + EDGE_OFFSET - ORB_INSET)
  }
}

/** Сохранённая позиция годится, если видимый круг целиком лежит в рабочей области какого-то экрана. */
function isOnScreen(p: OrbPosition): boolean {
  return screen.getAllDisplays().some((d) => {
    const a = d.workArea
    const left = p.x + ORB_INSET
    const top = p.y + ORB_INSET
    return (
      left >= a.x &&
      top >= a.y &&
      left + ORB_VISUAL <= a.x + a.width &&
      top + ORB_VISUAL <= a.y + a.height
    )
  })
}

/** Значок: на сохранённой позиции (если она ещё на экране), иначе в правом верхнем углу. */
export function createOrbWindow(
  saved: OrbPosition | null,
  moved: (position: OrbPosition) => void
): BrowserWindow {
  onMoved = moved
  orbWindow = makeOverlayWindow(ORB_WINDOW, ORB_WINDOW)
  // Клик по значку не должен переносить фокус: окно, с которым работает пользователь, запоминаем точно.
  orbWindow.setFocusable(false)
  const position = saved && isOnScreen(saved) ? saved : defaultPosition()
  orbWindow.setPosition(Math.round(position.x), Math.round(position.y))
  loadView(orbWindow, 'orb')
  const win = orbWindow
  orbGate = onceRendered(win, () => {
    if (!win.isVisible()) win.showInactive()
  })
  orbWindow.on('closed', () => {
    if (movedTimer) clearTimeout(movedTimer)
    movedTimer = null
    orbWindow = null
    orbGate = null
  })
  return orbWindow
}

export function getOrbWindow(): BrowserWindow | null {
  return orbWindow
}

export function getOrbBounds(): Electron.Rectangle | null {
  return orbWindow?.getBounds() ?? null
}

/** Сторона экрана, где стоит значок. Без окна значка — правая (там его место по умолчанию). */
export function orbSide(): ModeOrigin {
  const bounds = getOrbBounds()
  if (!bounds) return 'right'
  return screenSide(bounds, screen.getDisplayMatching(bounds).workArea)
}

export function showOrb(): void {
  orbGate?.request(true)
}

export function hideOrb(): void {
  orbGate?.request(false)
  if (orbWindow?.isVisible()) orbWindow.hide()
}

/** Перемещает значок мышью. Позицию сохраняем, когда перетаскивание затихло. */
export function dragBy(dx: number, dy: number): void {
  if (!orbWindow) return
  const [x, y] = orbWindow.getPosition()
  orbWindow.setPosition(Math.round(x + dx), Math.round(y + dy))
  onDragged?.()
  if (movedTimer) clearTimeout(movedTimer)
  movedTimer = setTimeout(() => {
    movedTimer = null
    if (!orbWindow) return
    const [px, py] = orbWindow.getPosition()
    onMoved?.({ x: px, y: py })
  }, MOVED_DEBOUNCE_MS)
}
