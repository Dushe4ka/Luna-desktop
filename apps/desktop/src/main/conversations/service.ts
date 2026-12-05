import type { ChatMessage } from '../agent/types'
import type { Conversation, ConversationStore, Message, MessageKind } from './store'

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

/** Сообщение беседы в виде реплики для модели. */
const toChat = (m: Message): ChatMessage => ({ role: m.role, content: m.text })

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

  /** Есть ли беседа в базе (её могли удалить посреди хода). */
  has(id: string): boolean {
    return this.deps.store.get(id) !== null
  }

  /** Пустая «Новая беседа», становится активной; пустая активная беседа не плодится заново. */
  create(): Conversation {
    const activeId = this.activeId()
    const active = activeId ? this.deps.store.get(activeId) : null
    if (active && this.deps.store.countMessages(active.id) === 0) return active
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

  /** История для модели: последние limit обычных реплик после сводки (ошибки не входят). */
  history(id: string, limit: number): ChatMessage[] {
    const after = this.deps.store.get(id)?.summarizedUntil ?? 0
    return this.deps.store.textMessagesAfter(id, after, limit).map(toChat)
  }

  summary(id: string): string {
    return this.deps.store.get(id)?.summary ?? ''
  }

  /** Вопрос пользователя пишется в начале хода: он остаётся и после «Стоп» или паузы. */
  addUserMessage(id: string, text: string): void {
    this.deps.store.addMessage(id, 'user', text)
    this.deps.onChanged()
  }

  /** Ответ Луны или текст ошибки (kind 'error' — виден в ленте, модели не отдаётся). */
  addReply(id: string, text: string, kind: MessageKind = 'text'): void {
    this.deps.store.addMessage(id, 'assistant', text, { kind })
    this.deps.onChanged()
  }

  /**
   * Что отдать в сводку: если обычных реплик после сводки больше 2×keep — самые старые (не больше 2×keep), без последних keep.
   * Ничего не удаляет; until — id последней из них, его сохраняет setSummary после удачной сводки.
   */
  forCompression(id: string, keep: number): { messages: ChatMessage[]; until: number } | null {
    const conv = this.deps.store.get(id)
    if (!conv) return null
    const pending = this.deps.store.textMessagesAfter(id, conv.summarizedUntil)
    if (pending.length <= keep * 2) return null
    // Не больше 2×keep самых старых реплик за раз: после череды сбоев сводка не раздувается.
    const old = pending.slice(0, Math.min(pending.length - keep, keep * 2))
    return { messages: old.map(toChat), until: old[old.length - 1].id }
  }

  /** Сохраняет сводку и отметку: сообщения до until (включительно) модели больше не отдаются. */
  setSummary(id: string, summary: string, until: number): void {
    this.deps.store.setSummary(id, summary, until)
  }
}
