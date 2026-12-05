import { ipcMain } from 'electron'
import { getConversations, getFallbackMessages, isDbUnavailable } from '../chat'
import {
  IPC,
  type ConversationItem,
  type ConversationsState,
  type MessageItem
} from '../../shared/luna'
import { safeHandle, safeOn } from './safe'

/** Беседы: список, активная, переименование и удаление. Без базы — пустой список. */
export function registerConversationsIpc(): void {
  ipcMain.handle(
    IPC.convList,
    safeHandle(
      (): ConversationsState => {
        const svc = getConversations()
        if (!svc) return { activeId: null, items: [], dbUnavailable: isDbUnavailable() }
        return {
          dbUnavailable: false,
          activeId: svc.activeId(),
          items: svc.list().map((c) => ({ id: c.id, title: c.title, updatedAt: c.updatedAt }))
        }
      },
      () => ({ activeId: null, items: [], dbUnavailable: false })
    )
  )
  ipcMain.handle(
    IPC.convCreate,
    safeHandle(
      (): ConversationItem | null => {
        const created = getConversations()?.create()
        return created
          ? { id: created.id, title: created.title, updatedAt: created.updatedAt }
          : null
      },
      () => null
    )
  )
  ipcMain.on(
    IPC.convSelect,
    safeOn((_event: unknown, id: unknown) => {
      if (typeof id === 'string') getConversations()?.select(id)
    })
  )
  ipcMain.handle(
    IPC.convRename,
    safeHandle(
      (_event: unknown, id: unknown, title: unknown): boolean => {
        if (typeof id !== 'string' || typeof title !== 'string' || title.length > 120) return false
        return getConversations()?.rename(id, title) ?? false
      },
      () => false
    )
  )
  ipcMain.on(
    IPC.convDelete,
    safeOn((_event: unknown, id: unknown) => {
      if (typeof id === 'string') getConversations()?.remove(id)
    })
  )
  ipcMain.handle(
    IPC.convMessages,
    safeHandle(
      (): MessageItem[] => {
        const svc = getConversations()
        if (!svc) return getFallbackMessages()
        const id = svc.activeId()
        if (!id) return []
        return svc.messages(id).map((m) => ({
          id: m.id,
          role: m.role,
          kind: m.kind,
          text: m.text,
          createdAt: m.createdAt
        }))
      },
      () => []
    )
  )
}
