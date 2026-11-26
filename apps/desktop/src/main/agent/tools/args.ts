// Помощники для разбора аргументов инструментов и сборки результатов.

import type { ParseResult, ToolResult } from './types'

/** Строковый аргумент без пробелов по краям; отсутствие — пустая строка. */
export function str(args: Record<string, unknown>, key: string): string {
  const value = args[key]
  return typeof value === 'string'
    ? value.trim()
    : value === undefined || value === null
      ? ''
      : String(value).trim()
}

/** Числовой аргумент; если не число — значение по умолчанию. */
export function num(args: Record<string, unknown>, key: string, fallback: number): number {
  const value = Number(args[key])
  return Number.isFinite(value) ? value : fallback
}

export function ok(text: string, journal: string): ToolResult {
  return { ok: true, text, journal }
}

export function fail(text: string, journal: string): ToolResult {
  return { ok: false, text, journal }
}

export function parsed(args: Record<string, unknown>): ParseResult {
  return { ok: true, args }
}

export function invalid(error: string): ParseResult {
  return { ok: false, error }
}
