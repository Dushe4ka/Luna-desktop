import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it } from 'vitest'
import { ConversationService, makeTitle } from '../../../src/main/conversations/service'
import { ConversationStore } from '../../../src/main/conversations/store'

let active: string | null
let changed: number
let svc: ConversationService
beforeEach(() => {
  active = null
  changed = 0
  svc = new ConversationService({
    store: new ConversationStore(new DatabaseSync(':memory:')),
    getActiveId: () => active,
    setActiveId: (id) => (active = id),
    onChanged: () => changed++
  })
})

describe('create', () => {
  it('пустая активная беседа возвращается, а не плодится заново', () => {
    const first = svc.create()
    expect(svc.create().id).toBe(first.id)
    expect(svc.list()).toHaveLength(1)
  })
  it('активная беседа с сообщениями — создаётся новая', () => {
    const first = svc.create()
    svc.addUserMessage(first.id, 'вопрос')
    const second = svc.create()
    expect(second.id).not.toBe(first.id)
    expect(active).toBe(second.id)
  })
})

describe('makeTitle', () => {
  it('короткий текст — целиком, без лишних пробелов', () => {
    expect(makeTitle('  Привет,   Луна  ')).toBe('Привет, Луна')
  })
  it('длинный — до 48 символов по границе слова с многоточием', () => {
    const t = makeTitle('Найди в почте письмо от бухгалтерии про отчёт за ноябрь и ответь им')
    expect(t.length).toBeLessThanOrEqual(49)
    expect(t.endsWith('…')).toBe(true)
    expect(t).toBe('Найди в почте письмо от бухгалтерии про отчёт…')
  })
  it('пустой текст — «Новая беседа»', () => {
    expect(makeTitle('   ')).toBe('Новая беседа')
  })
})

/** Вопрос и ответ одной парой, как в ходе. */
function exchange(id: string, q: string, a: string): void {
  svc.addUserMessage(id, q)
  svc.addReply(id, a)
}

describe('ConversationService', () => {
  it('первый запрос без активной беседы создаёт её с названием из текста', () => {
    const c = svc.ensureForRequest('Составь план на неделю')
    expect(active).toBe(c.id)
    expect(c.title).toBe('Составь план на неделю')
    expect(changed).toBeGreaterThan(0)
  })
  it('«Новая беседа» получает название по первому запросу', () => {
    const c = svc.create()
    expect(c.title).toBe('Новая беседа')
    const same = svc.ensureForRequest('Переведи письмо')
    expect(same.id).toBe(c.id)
    expect(same.title).toBe('Переведи письмо')
  })
  it('пишет обмен и отдаёт историю для модели', () => {
    const c = svc.ensureForRequest('вопрос')
    exchange(c.id, 'вопрос', 'ответ')
    expect(svc.history(c.id, 24)).toEqual([
      { role: 'user', content: 'вопрос' },
      { role: 'assistant', content: 'ответ' }
    ])
  })
  it('ошибки видны в беседе, но не попадают в историю для модели', () => {
    const c = svc.ensureForRequest('вопрос')
    svc.addUserMessage(c.id, 'вопрос')
    svc.addReply(c.id, 'Не указан ключ провайдера.', 'error')
    expect(svc.messages(c.id).map((m) => [m.role, m.kind])).toEqual([
      ['user', 'text'],
      ['assistant', 'error']
    ])
    expect(svc.history(c.id, 24)).toEqual([{ role: 'user', content: 'вопрос' }])
  })
  it('удаление активной беседы сбрасывает активную', () => {
    const c = svc.ensureForRequest('x')
    svc.remove(c.id)
    expect(active).toBeNull()
    expect(svc.activeId()).toBeNull()
    expect(svc.list()).toEqual([])
  })
  it('неизвестный сохранённый id считается отсутствием активной', () => {
    active = 'удалённая-раньше'
    expect(svc.activeId()).toBeNull()
    const c = svc.ensureForRequest('новый')
    expect(active).toBe(c.id)
  })
  it('сжатие отдаёт старые реплики, после сводки история без них, сообщения остаются', () => {
    const c = svc.ensureForRequest('x')
    for (let i = 0; i < 6; i++) exchange(c.id, `q${i}`, `a${i}`)
    const pending = svc.forCompression(c.id, 4)
    expect(pending?.messages.map((m) => m.content)).toEqual([
      'q0',
      'a0',
      'q1',
      'a1',
      'q2',
      'a2',
      'q3',
      'a3'
    ])
    svc.setSummary(c.id, 'сводка', pending!.until)
    expect(svc.summary(c.id)).toBe('сводка')
    expect(svc.history(c.id, 24).map((m) => m.content)).toEqual(['q4', 'a4', 'q5', 'a5'])
    expect(svc.messages(c.id)).toHaveLength(12)
    expect(svc.forCompression(c.id, 4)).toBeNull()
  })
  it('без сохранённой сводки (сбой модели) отметка прежняя и история полная', () => {
    const c = svc.ensureForRequest('x')
    for (let i = 0; i < 6; i++) exchange(c.id, `q${i}`, `a${i}`)
    expect(svc.forCompression(c.id, 4)).not.toBeNull()
    // setSummary не вызван: сводка не получилась.
    expect(svc.history(c.id, 24)).toHaveLength(12)
    expect(svc.forCompression(c.id, 4)?.messages).toHaveLength(8)
  })
  it('в сводку за раз уходит не больше 2×keep самых старых реплик', () => {
    const c = svc.ensureForRequest('x')
    for (let i = 0; i < 10; i++) exchange(c.id, `q${i}`, `a${i}`)
    const pending = svc.forCompression(c.id, 2)
    expect(pending?.messages.map((m) => m.content)).toEqual(['q0', 'a0', 'q1', 'a1'])
  })
  it('ошибки не входят в материал для сводки', () => {
    const c = svc.ensureForRequest('x')
    for (let i = 0; i < 3; i++) {
      svc.addUserMessage(c.id, `q${i}`)
      svc.addReply(c.id, `сбой${i}`, 'error')
    }
    expect(svc.forCompression(c.id, 1)?.messages.map((m) => m.content)).toEqual(['q0', 'q1'])
  })
  it('переименование: пустое название не принимается', () => {
    const c = svc.create()
    expect(svc.rename(c.id, '   ')).toBe(false)
    expect(svc.rename(c.id, 'Отчёт')).toBe(true)
  })
})
