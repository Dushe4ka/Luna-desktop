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
      ['accent-ink/accent', p.accentInk, p.accent]
    ])(`${theme}: %s ≥ 4.5`, (_n, fg, bg) => {
      expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5)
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
