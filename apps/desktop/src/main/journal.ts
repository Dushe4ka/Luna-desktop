import { app } from 'electron'
import {
  appendFileSync,
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readSync,
  statSync
} from 'node:fs'
import { join } from 'node:path'

/**
 * Журнал действий Луны (спека §4.1, §6). Пишет только факты: что предложено, что решил пользователь,
 * что выполнено. Содержимое экрана и текст запросов в журнал не попадают.
 */
export type JournalKind =
  | 'read'
  | 'read_refused'
  | 'tool_proposed'
  | 'tool_invalid'
  | 'tool_denied'
  | 'approval_requested'
  | 'approval_granted'
  | 'approval_denied'
  | 'approval_auto'
  | 'settings_changed'
  | 'action_done'
  | 'action_failed'
  | 'stop'
  | 'summary'

export interface JournalEntry {
  kind: JournalKind
  /** Короткое описание: приложение, действие, причина. Без содержимого экрана. */
  detail?: string
  chars?: number
}

let dir: string | null = null

function file(): string {
  if (!dir) {
    dir = join(app.getPath('userData'), 'journal')
    mkdirSync(dir, { recursive: true })
  }
  return join(dir, 'actions.jsonl')
}

export function journal(entry: JournalEntry): void {
  const line = JSON.stringify({ ts: new Date().toISOString(), ...entry }) + '\n'
  appendFileSync(file(), line, 'utf8')
}

export interface JournalRecord {
  ts: string
  kind: JournalKind
  detail?: string
  chars?: number
}

/** Разбор файла журнала: последние limit записей, новые первыми. Битые строки пропускаются. */
export function parseJournal(text: string, limit: number): JournalRecord[] {
  const out: JournalRecord[] = []
  const lines = text.split('\n')
  for (let i = lines.length - 1; i >= 0 && out.length < limit; i--) {
    const line = lines[i].trim()
    if (!line) continue
    try {
      const rec = JSON.parse(line) as Partial<JournalRecord>
      if (typeof rec.ts !== 'string' || typeof rec.kind !== 'string') continue
      const item: JournalRecord = { ts: rec.ts, kind: rec.kind }
      if (typeof rec.detail === 'string') item.detail = rec.detail
      if (typeof rec.chars === 'number') item.chars = rec.chars
      out.push(item)
    } catch {
      continue
    }
  }
  return out
}

/** Последние записи журнала для экрана «Журнал». Читает хвост файла (до 512 КБ). */
export function readJournal(limit = 200): JournalRecord[] {
  const path = file()
  if (!existsSync(path)) return []
  const size = statSync(path).size
  const start = Math.max(0, size - 512 * 1024)
  const fd = openSync(path, 'r')
  try {
    const buf = Buffer.alloc(size - start)
    readSync(fd, buf, 0, buf.length, start)
    return parseJournal(buf.toString('utf8'), limit)
  } finally {
    closeSync(fd)
  }
}
