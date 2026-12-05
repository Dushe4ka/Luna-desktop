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
