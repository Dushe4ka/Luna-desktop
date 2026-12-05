import type { ChatMessage } from '../agent/types'
import type { Conversation, ConversationStore, Message } from './store'

export const TITLE_LIMIT = 48
const NEW_TITLE = 'Новая беседа'

/** Название беседы: первые 48 символов запроса, обрезка по слову. */
export function makeTitle(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (!clean) return NEW_TITLE
  if (clean.length <= TITLE_LIMIT) return clean
  const cut = clean.slice(0, TITLE_LIMIT)
  const space = cut.lastIndexOf(' ')
  return `${(space > 20 ? cut.slice(0, space) : cut).replace(/[\s,.;:—-]+$/, '')}…`
}

export interface ConversationServiceDeps {
  store: ConversationStore
  getActiveId(): string | null
  setActiveId(id: string | null): void
  /** Разослать conv:changed. */
  onChanged(): void
}

/** Активная беседа, названия и история для модели (спека §4). */
export class ConversationService {
  constructor(private readonly deps: ConversationServiceDeps) {}

  /** null, если сохранённый id не найден в базе. */
  activeId(): string | null {
    const id = this.deps.getActiveId()
    return id && this.deps.store.get(id) ? id : null
  }

  /** Пустая «Новая беседа», становится активной. */
  create(): Conversation {
    const c = this.deps.store.create(NEW_TITLE)
    this.deps.setActiveId(c.id)
    this.deps.onChanged()
    return c
  }

  select(id: string): boolean {
    if (!this.deps.store.get(id)) return false
    this.deps.setActiveId(id)
    this.deps.onChanged()
    return true
  }

  /** Пустое название не принимается. */
  rename(id: string, title: string): boolean {
    const clean = title.replace(/\s+/g, ' ').trim().slice(0, 120)
    if (!clean || !this.deps.store.rename(id, clean)) return false
    this.deps.onChanged()
    return true
  }

  /** Удаляет беседу с сообщениями; если она была активной — активной не остаётся. */
  remove(id: string): void {
    this.deps.store.delete(id)
    if (this.deps.getActiveId() === id) this.deps.setActiveId(null)
    this.deps.onChanged()
  }

  list(): Conversation[] {
    return this.deps.store.list()
  }

  messages(id: string): Message[] {
    return this.deps.store.messages(id)
  }

  /** Активная беседа для нового запроса; создаёт её с названием из текста, если нет. Пустую «Новую беседу» переименовывает по первому запросу. */
  ensureForRequest(userText: string): Conversation {
    const id = this.activeId()
    const current = id ? this.deps.store.get(id) : null
    if (current) {
      if (current.title === NEW_TITLE && this.deps.store.countMessages(current.id) === 0) {
        const renamed = this.deps.store.rename(current.id, makeTitle(userText)) ?? current
        this.deps.onChanged()
        return renamed
      }
      return current
    }
    const created = this.deps.store.create(makeTitle(userText))
    this.deps.setActiveId(created.id)
    this.deps.onChanged()
    return created
  }

  /** История для модели: последние limit сообщений беседы. */
  history(id: string, limit: number): ChatMessage[] {
    return this.deps.store.messages(id, limit).map((m) => ({ role: m.role, content: m.text }))
  }

  summary(id: string): string {
    return this.deps.store.get(id)?.summary ?? ''
  }

  appendExchange(id: string, userText: string, reply: string): void {
    this.deps.store.addMessage(id, 'user', userText)
    this.deps.store.addMessage(id, 'assistant', reply)
    this.deps.onChanged()
  }

  /** Сжатие: если сообщений больше 2×keep — отдать старые для сводки и удалить их. */
  takeForCompression(id: string, keep: number): ChatMessage[] {
    const total = this.deps.store.countMessages(id)
    if (total <= keep * 2) return []
    const old = this.deps.store.messages(id, total).slice(0, total - keep)
    this.deps.store.deleteOldestMessages(id, old.length)
    return old.map((m) => ({ role: m.role, content: m.text }))
  }

  setSummary(id: string, summary: string): void {
    this.deps.store.setSummary(id, summary)
  }
}
