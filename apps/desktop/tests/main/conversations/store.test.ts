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
    store.addMessage(a.id, 'user', 'привет', '2026-12-03T10:00:00.000Z')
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
  it('удаляет самые старые сообщения при сжатии и хранит сводку', () => {
    const a = store.create('x')
    for (let i = 1; i <= 4; i++) store.addMessage(a.id, 'user', `m${i}`)
    store.deleteOldestMessages(a.id, 2)
    store.setSummary(a.id, 'сводка')
    expect(store.messages(a.id).map((m) => m.text)).toEqual(['m3', 'm4'])
    expect(store.get(a.id)?.summary).toBe('сводка')
  })
  it('отклоняет неверную роль на уровне базы', () => {
    const a = store.create('x')
    expect(() => store.addMessage(a.id, 'system' as 'user', 'x')).toThrow()
  })
})
