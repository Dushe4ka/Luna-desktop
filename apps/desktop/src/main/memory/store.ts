import { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'
import type { MemoryLayer, MemorySource, TaskStatus } from '../../shared/types'

/**
 * Постоянная память Луны (спека §4.4–4.5). SQLite — источник истины для статусов, дат и идентификаторов.
 * Встроенный модуль node:sqlite: не нужна сборка нативных библиотек.
 */

export interface Task {
  id: string
  title: string
  status: TaskStatus
  due: string | null
  summary: string
  createdAt: string
  updatedAt: string
}

export interface Memory {
  id: number
  layer: MemoryLayer
  content: string
  source: MemorySource
  createdAt: string
}

export class MemoryStore {
  private readonly db: DatabaseSync

  constructor(path: string) {
    this.db = new DatabaseSync(path)
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS tasks (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('active','waiting','done','postponed')),
        due TEXT,
        summary TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS memories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        layer TEXT NOT NULL CHECK (layer IN ('profile','pattern','fact')),
        content TEXT NOT NULL,
        source TEXT NOT NULL CHECK (source IN ('explicit','proposed')),
        created_at TEXT NOT NULL
      );
    `)
  }

  createTask(title: string, due: string | null, createdAt = new Date().toISOString()): Task {
    const task: Task = {
      id: randomUUID(),
      title,
      status: 'active',
      due,
      summary: '',
      createdAt,
      updatedAt: createdAt
    }
    this.db
      .prepare(
        'INSERT INTO tasks (id, title, status, due, summary, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
      )
      .run(task.id, task.title, task.status, task.due, task.summary, task.createdAt, task.updatedAt)
    return task
  }

  listTasks(limit = 30): Task[] {
    const rows = this.db
      .prepare(
        'SELECT id, title, status, due, summary, created_at, updated_at FROM tasks ORDER BY updated_at DESC LIMIT ?'
      )
      .all(limit) as Record<string, string | null>[]
    return rows.map(toTask)
  }

  getTask(id: string): Task | null {
    const row = this.db
      .prepare(
        'SELECT id, title, status, due, summary, created_at, updated_at FROM tasks WHERE id = ?'
      )
      .get(id) as Record<string, string | null> | undefined
    return row ? toTask(row) : null
  }

  updateTaskStatus(id: string, status: TaskStatus, summary?: string): Task | null {
    const now = new Date().toISOString()
    if (summary !== undefined) {
      this.db
        .prepare('UPDATE tasks SET status = ?, summary = ?, updated_at = ? WHERE id = ?')
        .run(status, summary, now, id)
    } else {
      this.db
        .prepare('UPDATE tasks SET status = ?, updated_at = ? WHERE id = ?')
        .run(status, now, id)
    }
    return this.getTask(id)
  }

  deleteTask(id: string): void {
    this.db.prepare('DELETE FROM tasks WHERE id = ?').run(id)
  }

  addMemory(layer: MemoryLayer, content: string, source: MemorySource): Memory {
    const createdAt = new Date().toISOString()
    const result = this.db
      .prepare('INSERT INTO memories (layer, content, source, created_at) VALUES (?, ?, ?, ?)')
      .run(layer, content, source, createdAt)
    return { id: Number(result.lastInsertRowid), layer, content, source, createdAt }
  }

  listMemories(limit = 100): Memory[] {
    const rows = this.db
      .prepare(
        'SELECT id, layer, content, source, created_at FROM memories ORDER BY id DESC LIMIT ?'
      )
      .all(limit) as Record<string, string | number>[]
    return rows.map((r) => ({
      id: Number(r.id),
      layer: r.layer as MemoryLayer,
      content: String(r.content),
      source: r.source as MemorySource,
      createdAt: String(r.created_at)
    }))
  }

  deleteMemory(id: number): void {
    this.db.prepare('DELETE FROM memories WHERE id = ?').run(id)
  }

  /**
   * Простой поиск по подстроке. Регистр сравниваем в JavaScript: SQLite lower() не понижает кириллицу.
   * Поиск по смыслу — позже.
   */
  search(query: string): { tasks: Task[]; memories: Memory[] } {
    const q = query.toLowerCase()
    const tasks = this.listTasks(500).filter(
      (t) => t.title.toLowerCase().includes(q) || t.summary.toLowerCase().includes(q)
    )
    const memories = this.listMemories(500).filter((m) => m.content.toLowerCase().includes(q))
    return { tasks: tasks.slice(0, 20), memories: memories.slice(0, 20) }
  }

  /** Соединение с базой: общая memory.sqlite для других хранилищ (беседы). */
  get database(): DatabaseSync {
    return this.db
  }

  close(): void {
    this.db.close()
  }
}

function toTask(r: Record<string, string | null>): Task {
  return {
    id: String(r.id),
    title: String(r.title),
    status: r.status as TaskStatus,
    due: r.due ?? null,
    summary: String(r.summary ?? ''),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at)
  }
}
