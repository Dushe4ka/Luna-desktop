import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'

/** Беседы и их сообщения (спека §4). Та же база memory.sqlite. Содержимое экрана сюда не пишется. */
export interface Conversation {
  id: string
  title: string
  summary: string
  createdAt: string
  updatedAt: string
}

export interface Message {
  id: number
  conversationId: string
  role: 'user' | 'assistant'
  text: string
  createdAt: string
}

interface ConversationRow {
  id: string
  title: string
  summary: string
  created_at: string
  updated_at: string
}

interface MessageRow {
  id: number
  conversation_id: string
  role: 'user' | 'assistant'
  text: string
  created_at: string
}

const toConversation = (r: ConversationRow): Conversation => ({
  id: r.id,
  title: r.title,
  summary: r.summary,
  createdAt: r.created_at,
  updatedAt: r.updated_at
})

const toMessage = (r: MessageRow): Message => ({
  id: r.id,
  conversationId: r.conversation_id,
  role: r.role,
  text: r.text,
  createdAt: r.created_at
})

export class ConversationStore {
  constructor(private readonly db: DatabaseSync) {
    db.exec(`
      PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS conversations (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        summary TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
        role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
        text TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS messages_by_conversation ON messages(conversation_id, id);
    `)
  }

  create(title: string, now = new Date().toISOString()): Conversation {
    const c: Conversation = { id: randomUUID(), title, summary: '', createdAt: now, updatedAt: now }
    this.db
      .prepare(
        'INSERT INTO conversations (id, title, summary, created_at, updated_at) VALUES (?, ?, ?, ?, ?)'
      )
      .run(c.id, c.title, c.summary, c.createdAt, c.updatedAt)
    return c
  }

  get(id: string): Conversation | null {
    const row = this.db.prepare('SELECT * FROM conversations WHERE id = ?').get(id) as
      ConversationRow | undefined
    return row ? toConversation(row) : null
  }

  list(): Conversation[] {
    const rows = this.db
      .prepare('SELECT * FROM conversations ORDER BY updated_at DESC, created_at DESC')
      .all() as unknown as ConversationRow[]
    return rows.map(toConversation)
  }

  rename(id: string, title: string): Conversation | null {
    this.db.prepare('UPDATE conversations SET title = ? WHERE id = ?').run(title, id)
    return this.get(id)
  }

  delete(id: string): void {
    this.db.prepare('DELETE FROM messages WHERE conversation_id = ?').run(id)
    this.db.prepare('DELETE FROM conversations WHERE id = ?').run(id)
  }

  addMessage(
    conversationId: string,
    role: 'user' | 'assistant',
    text: string,
    now = new Date().toISOString()
  ): Message {
    const info = this.db
      .prepare('INSERT INTO messages (conversation_id, role, text, created_at) VALUES (?, ?, ?, ?)')
      .run(conversationId, role, text, now)
    this.db.prepare('UPDATE conversations SET updated_at = ? WHERE id = ?').run(now, conversationId)
    return { id: Number(info.lastInsertRowid), conversationId, role, text, createdAt: now }
  }

  messages(conversationId: string, limit = 500): Message[] {
    const rows = this.db
      .prepare('SELECT * FROM messages WHERE conversation_id = ? ORDER BY id DESC LIMIT ?')
      .all(conversationId, limit) as unknown as MessageRow[]
    return rows.reverse().map(toMessage)
  }

  setSummary(id: string, summary: string): void {
    this.db.prepare('UPDATE conversations SET summary = ? WHERE id = ?').run(summary, id)
  }

  countMessages(conversationId: string): number {
    const row = this.db
      .prepare('SELECT COUNT(*) AS n FROM messages WHERE conversation_id = ?')
      .get(conversationId) as { n: number }
    return row.n
  }

  deleteOldestMessages(conversationId: string, count: number): void {
    this.db
      .prepare(
        'DELETE FROM messages WHERE id IN (SELECT id FROM messages WHERE conversation_id = ? ORDER BY id ASC LIMIT ?)'
      )
      .run(conversationId, count)
  }
}
