import { describe, expect, it } from 'vitest'
import { filterByTitle, groupByDay, renameTarget } from '../../src/shared/ui/conversation-groups'

const now = new Date('2026-12-05T12:00:00')
const item = (
  id: string,
  updatedAt: string,
  title = id
): { id: string; title: string; updatedAt: string } => ({
  id,
  title,
  updatedAt
})

describe('groupByDay', () => {
  it('раскладывает по местным суткам', () => {
    const g = groupByDay(
      [
        item('a', new Date('2026-12-05T00:10:00').toISOString()),
        item('b', new Date('2026-12-04T23:50:00').toISOString()),
        item('c', new Date('2026-12-01T10:00:00').toISOString())
      ],
      now
    )
    expect(g.today.map((x) => x.id)).toEqual(['a'])
    expect(g.yesterday.map((x) => x.id)).toEqual(['b'])
    expect(g.earlier.map((x) => x.id)).toEqual(['c'])
  })
  it('битая дата уходит в «Ранее»', () => {
    expect(groupByDay([item('x', 'не дата')], now).earlier).toHaveLength(1)
  })
})

describe('filterByTitle', () => {
  it('ищет без учёта регистра, в том числе кириллицу', () => {
    const list = [item('1', '', 'Отчёт за ноябрь'), item('2', '', 'Письмо')]
    expect(filterByTitle(list, 'ОТЧ').map((x) => x.id)).toEqual(['1'])
    expect(filterByTitle(list, '  ')).toHaveLength(2)
  })
})

describe('renameTarget', () => {
  it('возвращает обрезанное новое название', () => {
    expect(renameTarget('  План поездки  ', 'Старое')).toBe('План поездки')
  })
  it('пустое поле и то же название — не переименовывать', () => {
    expect(renameTarget('   ', 'Старое')).toBeNull()
    expect(renameTarget('Старое ', 'Старое')).toBeNull()
  })
})
