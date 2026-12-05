import { ipcMain } from 'electron'
import { openPanelFor, runMenuAction } from '../menu-actions'
import { getModes } from '../modes'
import { dragBy, hidePanel } from '../windows'
import { IPC, type MenuActionId, type PanelView } from '../../shared/luna'
import { VIEW_MODES, isOneOf } from '../../shared/types'

/** Допустимые значения из интерфейса: всё остальное из IPC отбрасываем. */
const PANEL_VIEWS = ['menu', 'input', 'memory', 'settings'] as const satisfies readonly PanelView[]
const MENU_ACTIONS = [
  'history',
  'text',
  'mode',
  'settings',
  'pause',
  'quit',
  'window'
] as const satisfies readonly MenuActionId[]

/** Режимы «значок/окно», панель значка, меню и перетаскивание значка. */
export function registerModesIpc(): void {
  ipcMain.on(IPC.openPanel, (_event, view: unknown) => {
    if (isOneOf(PANEL_VIEWS, view)) void openPanelFor(view)
  })
  ipcMain.on(IPC.hidePanel, () => hidePanel())
  ipcMain.on(IPC.action, (_event, id: unknown) => {
    if (isOneOf(MENU_ACTIONS, id)) runMenuAction(id)
  })
  ipcMain.on(IPC.dragBy, (_event, dx: unknown, dy: unknown) => {
    if (typeof dx === 'number' && typeof dy === 'number' && Number.isFinite(dx + dy)) {
      dragBy(dx, dy)
    }
  })
  ipcMain.handle(IPC.modeGet, () => getModes().current())
  ipcMain.on(IPC.modeToggle, () => getModes().toggle())
  ipcMain.on(IPC.modeSet, (_event, mode: unknown) => {
    if (isOneOf(VIEW_MODES, mode)) getModes().set(mode)
  })
  ipcMain.on(IPC.modeLeaveDone, (_event, mode: unknown) => {
    if (isOneOf(VIEW_MODES, mode)) getModes().leaveDone(mode)
  })
}
