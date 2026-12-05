import { describe, expect, it } from 'vitest'
import { JOURNAL_GROUPS } from '../../src/shared/luna'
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
  it('каждый вид из групп фильтра и служебные виды названы по-русски', () => {
    const kinds = [...Object.values(JOURNAL_GROUPS).flat(), 'settings_changed', 'summary']
    for (const kind of kinds) {
      expect(JOURNAL_KIND_LABEL[kind], kind).toMatch(/[а-яё]/i)
    }
  })
  it('неизвестный вид показывается как есть', () => {
    expect(journalKindLabel('read')).toBe(JOURNAL_KIND_LABEL.read)
    expect(journalKindLabel('new_kind')).toBe('new_kind')
  })
})
