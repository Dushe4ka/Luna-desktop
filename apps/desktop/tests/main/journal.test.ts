import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ app: { getPath: () => '/tmp' } }))

const { parseJournal } = await import('../../src/main/journal')

describe('parseJournal', () => {
  it('новые первыми, не больше limit, битые строки пропускаются', () => {
    const text = [
      '{"ts":"2026-12-01T10:00:00Z","kind":"read","detail":"Safari","chars":120}',
      'не json',
      '{"ts":"2026-12-01T10:01:00Z","kind":"stop"}',
      '{"kind":"stop"}',
      '{"ts":"2026-12-01T10:02:00Z","kind":"action_done","detail":"open_app: Notes"}',
      ''
    ].join('\n')
    expect(parseJournal(text, 2)).toEqual([
      { ts: '2026-12-01T10:02:00Z', kind: 'action_done', detail: 'open_app: Notes' },
      { ts: '2026-12-01T10:01:00Z', kind: 'stop' }
    ])
  })
  it('пустой файл — пустой список', () => {
    expect(parseJournal('', 200)).toEqual([])
  })
})
