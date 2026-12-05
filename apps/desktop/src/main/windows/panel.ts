import { BrowserWindow, screen } from 'electron'
import { IPC, type PanelView } from '../../shared/luna'
import { loadView, makeOverlayWindow } from './common'
import { getOrbBounds, ORB_INSET, ORB_VISUAL, setOrbDragListener } from './orb'

export const PANEL_WIDTH = 320
export const PANEL_HEIGHT = 380
const GAP = 10

let panelWindow: BrowserWindow | null = null

/** Панель меню и ввода. Скрыта, пока её не открыли. Прячется, когда теряет фокус. */
export function createPanelWindow(): BrowserWindow {
  panelWindow = makeOverlayWindow(PANEL_WIDTH, PANEL_HEIGHT)
  loadView(panelWindow, 'panel')
  panelWindow.on('blur', () => hidePanel())
  panelWindow.on('closed', () => (panelWindow = null))
  // Если панель открыта, она едет за значком при перетаскивании.
  setOrbDragListener(() => {
    if (isPanelVisible()) placePanel()
  })
  return panelWindow
}

/** Ставит панель под видимым значком, выровненной по его правому краю. */
function placePanel(): void {
  const win = getOrbBounds()
  if (!win || !panelWindow) return
  const visualLeft = win.x + ORB_INSET
  const visualTop = win.y + ORB_INSET
  const visualRight = visualLeft + ORB_VISUAL
  const visualBottom = visualTop + ORB_VISUAL
  const area = screen.getDisplayMatching(win).workArea
  let x = visualRight - PANEL_WIDTH
  let y = visualBottom + GAP
  x = Math.max(area.x, Math.min(x, area.x + area.width - PANEL_WIDTH))
  if (y + PANEL_HEIGHT > area.y + area.height) y = visualTop - GAP - PANEL_HEIGHT
  panelWindow.setPosition(Math.round(x), Math.round(y))
}

/** Открывает панель в нужном виде и даёт ей фокус. */
export function showPanel(view: PanelView): void {
  if (!panelWindow) createPanelWindow()
  if (!panelWindow) return
  placePanel()
  panelWindow.webContents.send(IPC.panelView, view)
  panelWindow.show()
  panelWindow.focus()
}

export function hidePanel(): void {
  if (panelWindow && panelWindow.isVisible()) panelWindow.hide()
}

export function isPanelVisible(): boolean {
  return panelWindow?.isVisible() ?? false
}
