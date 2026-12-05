// Логика ленты чата полного окна без React и DOM: что показывать и когда прокручивать.

import type { MessageItem, OrbState } from '../luna'
import type { AccessLevel } from '../types'

/** Ход идёт: Луна думает, действует или ждёт подтверждения. */
export function isBusy(state: OrbState | null): boolean {
  return state === 'thinking' || state === 'acting' || state === 'approval'
}

/**
 * Пузырь текущего хода: ход идёт, а ответа в беседе ещё нет. Вопрос пишется в беседу
 * в начале хода, ответ — в конце, поэтому последний вопрос без ответа и есть текущий ход.
 * Без базы сообщений нет вовсе — тогда пузырь виден весь ход.
 */
export function showsPendingTurn(state: OrbState | null, messages: MessageItem[]): boolean {
  if (!isBusy(state)) return false
  const last = messages.at(-1)
  return !last || last.role === 'user'
}

/** Порог «пользователь внизу ленты» для автопрокрутки. */
export const NEAR_BOTTOM_PX = 80

export function isNearBottom(el: {
  scrollTop: number
  scrollHeight: number
  clientHeight: number
}): boolean {
  return el.scrollHeight - el.scrollTop - el.clientHeight <= NEAR_BOTTOM_PX
}

/** Наибольшая высота поля ввода в строках; дальше — прокрутка. */
export const COMPOSER_MAX_ROWS = 8

/** Строк в поле ввода по высоте содержимого: от 1 до COMPOSER_MAX_ROWS. */
export function composerRows(scrollHeight: number, lineHeight: number, paddingY: number): number {
  if (lineHeight <= 0) return 1
  const rows = Math.ceil((scrollHeight - paddingY) / lineHeight - 0.01)
  return Math.min(COMPOSER_MAX_ROWS, Math.max(1, rows))
}

/** Бейдж уровня доступа над полем ввода. */
export const ACCESS_BADGE: Record<AccessLevel, { label: string; danger: boolean }> = {
  ask: { label: 'Спрашивать', danger: false },
  safe: { label: 'Безопасные', danger: false },
  allowlist: { label: 'По списку', danger: false },
  full: { label: 'Полный доступ', danger: true }
}

/** Беседа, в которой идёт (или шёл последний) ход. */
export interface TurnTracking {
  busy: boolean
  conversation: string | null
}

/**
 * Беседа хода фиксируется при переходе «покой → ход» и не меняется при переключении бесед.
 * Если на старте беседы не было (запрос её создаёт), подхватывается первая появившаяся.
 * Возвращает тот же объект, если ничего не изменилось.
 */
export function trackTurn(
  prev: TurnTracking,
  busy: boolean,
  activeId: string | null
): TurnTracking {
  if (busy && !prev.busy) return { busy: true, conversation: activeId }
  if (busy && prev.conversation === null && activeId !== null)
    return { busy: true, conversation: activeId }
  if (!busy && prev.busy) return { busy: false, conversation: prev.conversation }
  return prev
}

/** Ход (текущий или последний) относится к беседе на экране. */
export function isTurnHere(turn: TurnTracking, activeId: string | null): boolean {
  return turn.conversation === activeId
}

/** Ответ Луны на запрос во время паузы. */
export const PAUSE_REPLY = 'Луна на паузе. Снимите паузу в меню, чтобы продолжить.'

/**
 * Ответ из состояния Луны, которого нет в беседе: пауза и ответ хода, не записанный в базу.
 * Ошибки сюда не попадают: они всегда лежат в ленте сообщением вида «error» (в базе или в ленте
 * сеанса), поэтому после «Новой беседы» старая ошибка не всплывает. Ответ паузы виден в любой
 * беседе, прочее — только в беседе хода. Пауза из меню оставляет в состоянии прошлый ответ:
 * он не ошибка и не для другой беседы.
 */
export function restingReply(
  state: OrbState | null,
  reply: string | null,
  messages: MessageItem[],
  turnHere: boolean
): { text: string; error: boolean } | null {
  if (isBusy(state) || !reply) return null
  const lastLuna = messages.findLast((m) => m.role === 'assistant')
  if (lastLuna?.text === reply) return null
  if (state === 'error') return null
  const error = state === 'paused' && reply === PAUSE_REPLY
  if (!error && !turnHere) return null
  return { text: reply, error }
}

/** Элемент — поле для текста: пока в нём фокус, карточка подтверждения фокус не забирает. */
export function isTextEntry(el: { tagName: string; isContentEditable: boolean } | null): boolean {
  if (!el) return false
  return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable
}

/** Пример с «…» на конце — заготовка: вставляется в поле ввода, а не отправляется. */
export function exampleAction(text: string): { type: 'send' | 'insert'; text: string } {
  return text.endsWith('…') ? { type: 'insert', text: text.slice(0, -1) } : { type: 'send', text }
}
