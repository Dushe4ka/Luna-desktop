import { describe, expect, it } from 'vitest'
import { JOURNAL_GROUPS, JOURNAL_KINDS } from '../../src/shared/luna'
import {
  JOURNAL_KIND_LABEL,
  SOURCE_LABEL,
  STATUS_LABEL,
  journalKindLabel,
  splitTasks
} from '../../src/shared/ui/tasks'

describe('splitTasks', () => {
  it('готовые отдельно, остальные — активные', () => {
    const r = splitTasks([
      { id: '1', status: 'active' as const },
      { id: '2', status: 'done' as const },
      { id: '3', status: 'waiting' as const },
      { id: '4', status: 'postponed' as const }
    ])
    expect(r.active.map((t) => t.id)).toEqual(['1', '3', '4'])
    expect(r.done.map((t) => t.id)).toEqual(['2'])
  })
  it('у каждого статуса есть подпись', () => {
    expect(Object.keys(STATUS_LABEL).sort()).toEqual(['active', 'done', 'postponed', 'waiting'])
  })
  it('у каждого источника есть подпись', () => {
    expect(SOURCE_LABEL.explicit).toBe('вы попросили')
    expect(SOURCE_LABEL.proposed).toBe('предложено')
  })
})

describe('подписи журнала', () => {
  it('каждый вид журнала назван по-русски', () => {
    for (const kind of JOURNAL_KINDS) {
      expect(JOURNAL_KIND_LABEL[kind], kind).toMatch(/[а-яё]/i)
    }
  })
  it('каждый вид журнала входит ровно в одну группу фильтра', () => {
    const grouped = Object.values(JOURNAL_GROUPS).flat()
    for (const kind of JOURNAL_KINDS) {
      expect(
        grouped.filter((k) => k === kind),
        kind
      ).toHaveLength(1)
    }
    expect(grouped.length).toBe(JOURNAL_KINDS.length)
  })
  it('неизвестный вид показывается как есть', () => {
    expect(journalKindLabel('read')).toBe(JOURNAL_KIND_LABEL.read)
    expect(journalKindLabel('new_kind')).toBe('new_kind')
  })
})
