import type { ViewMode } from '../../shared/types'
import { allWindows } from './common'
import { getOrbWindow } from './orb'
import { getMainWindow } from './main-window'

export { allWindows } from './common'
export { createOrbWindow, dragBy, hideOrb, orbSide, showOrb } from './orb'
export { createPanelWindow, hidePanel, isPanelVisible, showPanel } from './panel'
export {
  createMainWindow,
  getMainWindow,
  hideMain,
  setQuitting,
  showMain,
  type MainBounds
} from './main-window'

/** Шлёт сообщение окну режима: значку или полному окну. */
export function sendTo(mode: ViewMode, channel: string, ...args: unknown[]): void {
  const win = mode === 'orb' ? getOrbWindow() : getMainWindow()
  if (win && !win.isDestroyed()) win.webContents.send(channel, ...args)
}

/** Рассылает сообщение во все окна, включая панель. */
export function broadcast(channel: string, ...args: unknown[]): void {
  for (const win of allWindows()) win.webContents.send(channel, ...args)
}
