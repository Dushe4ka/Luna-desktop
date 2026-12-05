import { describe, expect, it } from 'vitest'
import type { MessageItem, OrbState } from '../../src/shared/luna'
import {
  ACCESS_BADGE,
  NEAR_BOTTOM_PX,
  composerRows,
  isBusy,
  isNearBottom,
  showsPendingTurn
} from '../../src/shared/ui/chat'

const msg = (
  id: number,
  role: MessageItem['role'],
  kind: MessageItem['kind'] = 'text'
): MessageItem => ({
  id,
  role,
  kind,
  text: `m${id}`,
  createdAt: '2026-12-05T10:00:00Z'
})

describe('лента чата', () => {
  it('ход идёт в состояниях «думает», «действует», «подтверждение»', () => {
    const busy: OrbState[] = ['thinking', 'acting', 'approval']
    const rest: OrbState[] = ['idle', 'listening', 'error', 'paused']
    for (const s of busy) expect(isBusy(s)).toBe(true)
    for (const s of rest) expect(isBusy(s)).toBe(false)
    expect(isBusy(null)).toBe(false)
  })

  it('пузырь текущего хода — пока ответа ещё нет в беседе', () => {
    expect(showsPendingTurn('thinking', [msg(1, 'user')])).toBe(true)
    expect(showsPendingTurn('acting', [msg(1, 'user'), msg(2, 'assistant'), msg(3, 'user')])).toBe(
      true
    )
    // Без базы сообщений нет, а ход идёт.
    expect(showsPendingTurn('thinking', [])).toBe(true)
  })

  it('ответ уже записан или хода нет — пузыря нет', () => {
    expect(showsPendingTurn('acting', [msg(1, 'user'), msg(2, 'assistant')])).toBe(false)
    expect(showsPendingTurn('idle', [msg(1, 'user')])).toBe(false)
    expect(showsPendingTurn('error', [msg(1, 'user'), msg(2, 'assistant', 'error')])).toBe(false)
    expect(showsPendingTurn(null, [msg(1, 'user')])).toBe(false)
  })

  it('«внизу» — ближе 80 px к концу ленты', () => {
    expect(NEAR_BOTTOM_PX).toBe(80)
    expect(isNearBottom({ scrollTop: 520, scrollHeight: 1000, clientHeight: 400 })).toBe(true)
    expect(isNearBottom({ scrollTop: 600, scrollHeight: 1000, clientHeight: 400 })).toBe(true)
    expect(isNearBottom({ scrollTop: 519, scrollHeight: 1000, clientHeight: 400 })).toBe(false)
    expect(isNearBottom({ scrollTop: 0, scrollHeight: 300, clientHeight: 400 })).toBe(true)
  })

  it('поле ввода растёт по строкам до 8, дальше прокрутка', () => {
    // строка 21 px, вертикальные отступы 20 px
    expect(composerRows(41, 21, 20)).toBe(1)
    expect(composerRows(20, 21, 20)).toBe(1)
    expect(composerRows(83, 21, 20)).toBe(3)
    expect(composerRows(20 + 21 * 8, 21, 20)).toBe(8)
    expect(composerRows(20 + 21 * 30, 21, 20)).toBe(8)
    expect(composerRows(100, 0, 20)).toBe(1)
  })

  it('бейджи уровня доступа; полный доступ отмечен как опасный', () => {
    expect(ACCESS_BADGE.ask.label).toBe('Спрашивать')
    expect(ACCESS_BADGE.safe.label).toBe('Безопасные')
    expect(ACCESS_BADGE.allowlist.label).toBe('По списку')
    expect(ACCESS_BADGE.full).toEqual({ label: 'Полный доступ', danger: true })
    expect(ACCESS_BADGE.ask.danger).toBe(false)
  })
})
