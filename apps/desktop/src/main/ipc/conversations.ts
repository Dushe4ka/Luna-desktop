import { ipcMain } from 'electron'
import { getConversations } from '../chat'
import {
  IPC,
  type ConversationItem,
  type ConversationsState,
  type MessageItem
} from '../../shared/luna'

/** Беседы: список, активная, переименование и удаление. Без базы — пустой список. */
export function registerConversationsIpc(): void {
  ipcMain.handle(IPC.convList, (): ConversationsState => {
    const svc = getConversations()
    if (!svc) return { activeId: null, items: [] }
    return {
      activeId: svc.activeId(),
      items: svc.list().map((c) => ({ id: c.id, title: c.title, updatedAt: c.updatedAt }))
    }
  })
  ipcMain.handle(IPC.convCreate, (): ConversationItem => {
    const created = getConversations()?.create()
    // Без базы беседу создать нельзя: интерфейс получает отказ промиса.
    if (!created) throw new Error('База бесед недоступна.')
    return { id: created.id, title: created.title, updatedAt: created.updatedAt }
  })
  ipcMain.on(IPC.convSelect, (_event, id: unknown) => {
    if (typeof id === 'string') getConversations()?.select(id)
  })
  ipcMain.handle(IPC.convRename, (_event, id: unknown, title: unknown): boolean => {
    if (typeof id !== 'string' || typeof title !== 'string' || title.length > 120) return false
    return getConversations()?.rename(id, title) ?? false
  })
  ipcMain.on(IPC.convDelete, (_event, id: unknown) => {
    if (typeof id === 'string') getConversations()?.remove(id)
  })
  ipcMain.handle(IPC.convMessages, (): MessageItem[] => {
    const svc = getConversations()
    const id = svc?.activeId()
    if (!svc || !id) return []
    return svc.messages(id).map((m) => ({
      id: m.id,
      role: m.role,
      kind: m.kind,
      text: m.text,
      createdAt: m.createdAt
    }))
  })
}
