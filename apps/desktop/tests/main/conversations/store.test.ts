import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it } from 'vitest'
import { ConversationStore } from '../../../src/main/conversations/store'

let store: ConversationStore
beforeEach(() => {
  store = new ConversationStore(new DatabaseSync(':memory:'))
})

describe('ConversationStore', () => {
  it('создаёт, находит и сортирует по последнему изменению', () => {
    const a = store.create('Первая', '2026-12-01T10:00:00.000Z')
    const b = store.create('Вторая', '2026-12-02T10:00:00.000Z')
    store.addMessage(a.id, 'user', 'привет', { now: '2026-12-03T10:00:00.000Z' })
    expect(store.list().map((c) => c.id)).toEqual([a.id, b.id])
    expect(store.get(b.id)?.title).toBe('Вторая')
  })
  it('переименовывает; несуществующую — null', () => {
    const a = store.create('Старое')
    expect(store.rename(a.id, 'Новое')?.title).toBe('Новое')
    expect(store.rename('нет', 'x')).toBeNull()
  })
  it('удаляет беседу вместе с сообщениями', () => {
    const a = store.create('x')
    store.addMessage(a.id, 'user', 'один')
    store.delete(a.id)
    expect(store.get(a.id)).toBeNull()
    expect(store.messages(a.id)).toEqual([])
  })
  it('возвращает последние limit сообщений в хронологическом порядке', () => {
    const a = store.create('x')
    for (let i = 1; i <= 5; i++) store.addMessage(a.id, i % 2 ? 'user' : 'assistant', `m${i}`)
    expect(store.messages(a.id, 3).map((m) => m.text)).toEqual(['m3', 'm4', 'm5'])
    expect(store.countMessages(a.id)).toBe(5)
  })
  it('сводка хранит отметку, сообщения не удаляются', () => {
    const a = store.create('x')
    const ids = [1, 2, 3, 4].map((i) => store.addMessage(a.id, 'user', `m${i}`).id)
    store.setSummary(a.id, 'сводка', ids[1])
    expect(store.messages(a.id).map((m) => m.text)).toEqual(['m1', 'm2', 'm3', 'm4'])
    expect(store.get(a.id)).toMatchObject({ summary: 'сводка', summarizedUntil: ids[1] })
    expect(store.textMessagesAfter(a.id, ids[1]).map((m) => m.text)).toEqual(['m3', 'm4'])
  })
  it('ошибки хранятся с kind error и не входят в обычные реплики', () => {
    const a = store.create('x')
    store.addMessage(a.id, 'user', 'вопрос')
    store.addMessage(a.id, 'assistant', 'Нет ключа', { kind: 'error' })
    expect(store.messages(a.id).map((m) => m.kind)).toEqual(['text', 'error'])
    expect(store.textMessagesAfter(a.id, 0).map((m) => m.text)).toEqual(['вопрос'])
    expect(() => store.addMessage(a.id, 'user', 'x', { kind: 'other' as 'text' })).toThrow()
  })
  it('добавляет новые столбцы в базу старой схемы', () => {
    const db = new DatabaseSync(':memory:')
    db.exec(`
      CREATE TABLE conversations (id TEXT PRIMARY KEY, title TEXT NOT NULL,
        summary TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
      CREATE TABLE messages (id INTEGER PRIMARY KEY AUTOINCREMENT,
        conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
        role TEXT NOT NULL CHECK (role IN ('user', 'assistant')), text TEXT NOT NULL,
        created_at TEXT NOT NULL);
      INSERT INTO conversations VALUES ('c1', 'Старая', '', '2026-01-01', '2026-01-01');
      INSERT INTO messages (conversation_id, role, text, created_at)
        VALUES ('c1', 'user', 'старое', '2026-01-01');
    `)
    const old = new ConversationStore(db)
    expect(old.get('c1')?.summarizedUntil).toBe(0)
    expect(old.messages('c1')[0].kind).toBe('text')
    // Повторное открытие не пытается добавить столбцы второй раз.
    expect(() => new ConversationStore(db)).not.toThrow()
    old.addMessage('c1', 'assistant', 'ошибка', { kind: 'error' })
    expect(old.textMessagesAfter('c1', 0).map((m) => m.text)).toEqual(['старое'])
  })
  it('отклоняет неверную роль на уровне базы', () => {
    const a = store.create('x')
    expect(() => store.addMessage(a.id, 'system' as 'user', 'x')).toThrow()
  })
})
