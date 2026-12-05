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
    svc.appendExchange(c.id, 'вопрос', 'ответ')
    expect(svc.history(c.id, 24)).toEqual([
      { role: 'user', content: 'вопрос' },
      { role: 'assistant', content: 'ответ' }
    ])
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
  it('сжатие отдаёт старые сообщения и оставляет keep последних', () => {
    const c = svc.ensureForRequest('x')
    for (let i = 0; i < 6; i++) svc.appendExchange(c.id, `q${i}`, `a${i}`)
    const old = svc.takeForCompression(c.id, 4)
    expect(old.map((m) => m.content)).toEqual(['q0', 'a0', 'q1', 'a1', 'q2', 'a2', 'q3', 'a3'])
    expect(svc.history(c.id, 24).map((m) => m.content)).toEqual(['q4', 'a4', 'q5', 'a5'])
    expect(svc.takeForCompression(c.id, 4)).toEqual([])
  })
  it('переименование: пустое название не принимается', () => {
    const c = svc.create()
    expect(svc.rename(c.id, '   ')).toBe(false)
    expect(svc.rename(c.id, 'Отчёт')).toBe(true)
  })
})
