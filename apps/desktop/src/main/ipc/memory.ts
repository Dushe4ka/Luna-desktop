import { ipcMain } from 'electron'
import { getStore, syncVault } from '../chat'
import { broadcast } from '../windows'
import { safeOn } from './safe'
import { IPC } from '../../shared/luna'
import { TASK_STATUSES, isOneOf } from '../../shared/types'

const MEMORY_KINDS = ['task', 'memory'] as const

/** Память и задачи изменились: обновляем зеркало и сообщаем всем окнам. */
function changed(): void {
  syncVault()
  broadcast(IPC.memoryChanged)
}

function deleteMemory(kind: unknown, id: unknown): void {
  const store = getStore()
  if (!store || !isOneOf(MEMORY_KINDS, kind) || typeof id !== 'string') return
  if (kind === 'task') {
    store.deleteTask(id)
  } else {
    const num = Number(id)
    if (!Number.isInteger(num)) return
    store.deleteMemory(num)
  }
  changed()
}

/** Список памяти и задач, удаление, смена статуса задачи. */
export function registerMemoryIpc(): void {
  ipcMain.handle(IPC.memoryList, () => {
    const store = getStore()
    return store
      ? { tasks: store.listTasks(200), memories: store.listMemories(200) }
      : { tasks: [], memories: [] }
  })
  ipcMain.on(
    IPC.memoryDelete,
    safeOn((_event: unknown, kind: unknown, id: unknown) => deleteMemory(kind, id))
  )
  ipcMain.on(
    IPC.tasksUpdateStatus,
    safeOn((_event: unknown, id: unknown, status: unknown) => {
      const store = getStore()
      if (!store || typeof id !== 'string' || !isOneOf(TASK_STATUSES, status)) return
      store.updateTaskStatus(id, status)
      changed()
    })
  )
  ipcMain.on(
    IPC.tasksDelete,
    safeOn((_event: unknown, id: unknown) => deleteMemory('task', id))
  )
}
