import { describe, expect, it } from 'vitest'
import type { MessageItem, OrbState } from '../../src/shared/luna'
import {
  ACCESS_BADGE,
  NEAR_BOTTOM_PX,
  PAUSE_REPLY,
  composerRows,
  exampleAction,
  isBusy,
  isNearBottom,
  isTextEntry,
  isTurnHere,
  restingReply,
  showsPendingTurn,
  trackTurn,
  type TurnTracking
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

describe('ход и беседа', () => {
  const idle: TurnTracking = { busy: false, conversation: null }

  it('беседа хода фиксируется при переходе «покой → ход»', () => {
    const started = trackTurn(idle, true, 'a')
    expect(started).toEqual({ busy: true, conversation: 'a' })
    // Переключились на другую беседу во время хода — беседа хода не меняется.
    expect(trackTurn(started, true, 'b')).toBe(started)
    const ended = trackTurn(started, false, 'b')
    expect(ended).toEqual({ busy: false, conversation: 'a' })
    expect(trackTurn(ended, false, 'c')).toBe(ended)
  })

  it('беседа, созданная запросом, подхватывается, если её не было на старте', () => {
    const started = trackTurn(idle, true, null)
    expect(trackTurn(started, true, 'new')).toEqual({ busy: true, conversation: 'new' })
  })

  it('ход относится к беседе на экране только при совпадении', () => {
    expect(isTurnHere({ busy: true, conversation: 'a' }, 'a')).toBe(true)
    expect(isTurnHere({ busy: true, conversation: 'a' }, 'b')).toBe(false)
    expect(isTurnHere({ busy: true, conversation: null }, null)).toBe(true)
  })
})

describe('ответ вне беседы', () => {
  const stored = [msg(1, 'user'), { ...msg(2, 'assistant'), text: 'готово' }]

  it('ошибка не рисуется отдельно: она всегда в ленте, а пауза — пузырь ошибки', () => {
    // Ошибка хранится в беседе сообщением «error»: ни здесь, ни в другой или пустой беседе
    // (приветствие после «Новой беседы») она отдельным пузырём не всплывает.
    expect(restingReply('error', 'Нет сети', stored, true)).toBeNull()
    expect(restingReply('error', 'Нет сети', stored, false)).toBeNull()
    expect(restingReply('error', 'Нет сети', [], false)).toBeNull()
    expect(restingReply('paused', PAUSE_REPLY, [], false)).toEqual({
      text: PAUSE_REPLY,
      error: true
    })
  })

  it('пауза из меню не выдаёт прошлый ответ за ошибку в другой беседе', () => {
    expect(restingReply('paused', 'прошлый ответ', [], false)).toBeNull()
    // В беседе хода незаписанный ответ остаётся обычным ответом, не ошибкой.
    expect(restingReply('paused', 'прошлый ответ', [], true)).toEqual({
      text: 'прошлый ответ',
      error: false
    })
  })

  it('ответ хода этой беседы, не записанный в базу, — обычный пузырь', () => {
    expect(restingReply('idle', 'частичный', stored, true)).toEqual({
      text: 'частичный',
      error: false
    })
    expect(restingReply('idle', 'частичный', stored, false)).toBeNull()
  })

  it('уже записанный ответ, пустой ответ и идущий ход — ничего', () => {
    expect(restingReply('idle', 'готово', stored, true)).toBeNull()
    expect(restingReply('error', 'готово', stored, true)).toBeNull()
    expect(restingReply('idle', '', stored, true)).toBeNull()
    expect(restingReply('idle', null, stored, true)).toBeNull()
    expect(restingReply('thinking', 'x', stored, true)).toBeNull()
  })
})

describe('мелочи поля ввода', () => {
  it('поле ввода в фокусе — подтверждение фокус не забирает', () => {
    expect(isTextEntry({ tagName: 'TEXTAREA', isContentEditable: false })).toBe(true)
    expect(isTextEntry({ tagName: 'INPUT', isContentEditable: false })).toBe(true)
    expect(isTextEntry({ tagName: 'DIV', isContentEditable: true })).toBe(true)
    expect(isTextEntry({ tagName: 'BUTTON', isContentEditable: false })).toBe(false)
    expect(isTextEntry(null)).toBe(false)
  })

  it('пример с «…» вставляется в поле, остальные отправляются', () => {
    expect(exampleAction('Что у меня на экране?')).toEqual({
      type: 'send',
      text: 'Что у меня на экране?'
    })
    expect(exampleAction('Найди в интернете свежие новости о …')).toEqual({
      type: 'insert',
      text: 'Найди в интернете свежие новости о '
    })
  })
})
