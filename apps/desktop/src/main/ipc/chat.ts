import { ipcMain } from 'electron'
import { decide, stopTurn, submit } from '../chat'
import { getSnapshot } from '../state'
import { IPC } from '../../shared/luna'

/** Состояние значка, запрос к Луне, «Стоп» и решения по подтверждениям. */
export function registerChatIpc(): void {
  ipcMain.handle(IPC.snapshot, () => getSnapshot())
  ipcMain.on(IPC.submit, (_event, text: unknown) => {
    if (typeof text === 'string') void submit(text)
  })
  ipcMain.on(IPC.stop, () => stopTurn())
  ipcMain.on(IPC.decide, (_event, id: unknown, allow: unknown) => {
    if (typeof id === 'string' && typeof allow === 'boolean') decide(id, allow)
  })
}
