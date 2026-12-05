import { describe, expect, it } from 'vitest'
import { PALETTE, contrast } from '../../src/shared/ui/palette'

describe('контраст палитры', () => {
  for (const theme of ['dark', 'light'] as const) {
    const p = PALETTE[theme]
    it.each([
      ['text/bg', p.text, p.bg],
      ['text/surface', p.text, p.surfaceSolid],
      ['text-2/bg', p.text2, p.bg],
      ['text-2/surface', p.text2, p.surfaceSolid],
      ['text/bubble-user', p.text, p.bubbleUserSolid],
      ['text/bubble-luna', p.text, p.bubbleLunaSolid],
      ['text-2/bubble-user', p.text2, p.bubbleUserSolid],
      ['text-2/bubble-luna', p.text2, p.bubbleLunaSolid],
      ['accent-ink/accent', p.accentInk, p.accent],
      ['text/bg-2', p.text, p.bg2],
      ['text-2/bg-2', p.text2, p.bg2],
      // Подписи, даты, заметки «Прочитано: …».
      ['text-3/bg', p.text3, p.bg],
      ['text-3/bg-2', p.text3, p.bg2],
      ['text-3/surface', p.text3, p.surfaceSolid],
      ['text-3/bubble-luna', p.text3, p.bubbleLunaSolid],
      // Текст ошибок, предупреждений и статуса «Полный доступ».
      ['danger/bg', p.danger, p.bg],
      ['danger/surface', p.danger, p.surfaceSolid],
      ['danger/bubble-luna', p.danger, p.bubbleLunaSolid],
      ['warning/bg', p.warning, p.bg],
      ['warning/surface', p.warning, p.surfaceSolid],
      ['full-access/bg', p.fullAccess, p.bg],
      ['full-access/bg-2', p.fullAccess, p.bg2],
      ['full-access/bubble-luna', p.fullAccess, p.bubbleLunaSolid]
    ])(`${theme}: %s ≥ 4.5`, (_n, fg, bg) => {
      expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5)
    })

    // Не текст (точки «думает», статус, бейдж значка): WCAG 1.4.11 — не ниже 3:1.
    it.each([
      ['ai/bubble-luna', p.ai, p.bubbleLunaSolid],
      ['success/bg-2', p.success, p.bg2],
      ['full-access/bg-2', p.fullAccess, p.bg2],
      ['accent/bg', p.accent, p.bg]
    ])(`${theme}: %s ≥ 3`, (_n, fg, bg) => {
      expect(contrast(fg, bg)).toBeGreaterThanOrEqual(3)
    })
  }
})

describe('contrast', () => {
  it('чёрный на белом — 21:1, порядок аргументов не важен', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5)
    expect(contrast('#ffffff', '#000000')).toBeCloseTo(21, 5)
  })
  it('одинаковые цвета — 1:1', () => {
    expect(contrast('#8fc8ff', '#8fc8ff')).toBeCloseTo(1, 5)
  })
})
