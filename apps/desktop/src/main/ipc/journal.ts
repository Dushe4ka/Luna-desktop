import { ipcMain } from 'electron'
import { readJournal } from '../journal'
import { IPC, type JournalItem } from '../../shared/luna'

/** Журнал действий для экрана «Журнал»: последние 200 записей, новые первыми. */
export function registerJournalIpc(): void {
  ipcMain.handle(IPC.journalList, (): JournalItem[] => {
    try {
      return readJournal(200).map((rec) => ({
        ts: rec.ts,
        kind: rec.kind,
        detail: rec.detail ?? (rec.chars ? `${rec.chars} симв.` : '')
      }))
    } catch {
      return []
    }
  })
}
