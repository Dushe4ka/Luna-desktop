import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PALETTE, type Palette } from '../../src/shared/ui/palette'

const TOKENS = readFileSync(join(__dirname, '../../src/renderer/src/styles/tokens.css'), 'utf8')

/** Переменные темы из tokens.css: блок `[data-theme='<theme>'] { … }`. */
function themeVars(theme: 'dark' | 'light'): Map<string, string> {
  const start = TOKENS.indexOf(`[data-theme='${theme}'] {`)
  expect(start, `блок темы ${theme} в tokens.css`).toBeGreaterThanOrEqual(0)
  const body = TOKENS.slice(start, TOKENS.indexOf('}', start))
  const vars = new Map<string, string>()
  for (const m of body.matchAll(/(--[\w-]+):\s*([^;]+);/g)) vars.set(m[1], m[2].trim())
  return vars
}

/** Цвет #rrggbb → [r, g, b]. */
function hexRgb(hex: string): number[] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** `rgb(r g b / a)` поверх непрозрачного фона → #rrggbb. */
function over(rgba: string, bg: string): string {
  const m = rgba.match(/^rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)$/)
  if (!m) throw new Error(`не rgb с прозрачностью: ${rgba}`)
  const a = Number(m[4])
  const base = hexRgb(bg)
  return (
    '#' +
    [m[1], m[2], m[3]]
      .map((v, i) => Math.round(Number(v) * a + base[i] * (1 - a)))
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  )
}

/** Непрозрачные цвета палитры и их переменные в tokens.css. */
const SOLID: [keyof Palette, string][] = [
  ['bg', '--bg'],
  ['bg2', '--bg-2'],
  ['text', '--text'],
  ['text2', '--text-2'],
  ['text3', '--text-3'],
  ['accent', '--accent'],
  ['accentInk', '--accent-ink'],
  ['ai', '--ai'],
  ['danger', '--danger'],
  ['success', '--success'],
  ['warning', '--warning'],
  ['fullAccess', '--full-access']
]

/** Полупрозрачные подложки: в палитре — их итоговый цвет поверх --bg. */
const OVER_BG: [keyof Palette, string][] = [
  ['surfaceSolid', '--surface'],
  ['bubbleUserSolid', '--bubble-user'],
  ['bubbleLunaSolid', '--bubble-luna']
]

describe('palette.ts совпадает с tokens.css', () => {
  for (const theme of ['dark', 'light'] as const) {
    const vars = themeVars(theme)
    const p = PALETTE[theme]

    it.each(SOLID)(`${theme}: %s = %s`, (key, name) => {
      expect(vars.get(name)?.toLowerCase()).toBe(p[key])
    })

    it.each(OVER_BG)(`${theme}: %s = %s поверх --bg`, (key, name) => {
      const value = vars.get(name)
      expect(value, name).toBeDefined()
      // Округление до ±1 на канал: в палитре — уже смешанный цвет.
      const mixed = hexRgb(over(value!, p.bg))
      hexRgb(p[key]).forEach((v, i) => expect(Math.abs(v - mixed[i])).toBeLessThanOrEqual(1))
    })
  }
})
