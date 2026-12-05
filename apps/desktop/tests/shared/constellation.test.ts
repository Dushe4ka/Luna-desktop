import { describe, expect, it } from 'vitest'
import {
  LINK_RATIO,
  STAR_COUNT,
  cursorLinks,
  links,
  makeStars,
  rescaleStars,
  stepStars
} from '../../src/shared/ui/constellation'

const seq = (values: number[]): (() => number) => {
  let i = 0
  return () => values[i++ % values.length]
}

describe('созвездия', () => {
  it('число звёзд по плотности', () => {
    expect(STAR_COUNT).toEqual({ low: 40, medium: 64, high: 90 })
    expect(makeStars(STAR_COUNT.high, 800, 600, Math.random)).toHaveLength(90)
  })
  it('звёзды внутри области', () => {
    for (const s of makeStars(64, 800, 600, Math.random)) {
      expect(s.x).toBeGreaterThanOrEqual(0)
      expect(s.x).toBeLessThanOrEqual(800)
      expect(s.y).toBeGreaterThanOrEqual(0)
      expect(s.y).toBeLessThanOrEqual(600)
    }
  })
  it('линия только ближе 24% меньшей стороны, прозрачность убывает с расстоянием', () => {
    const stars = [
      { x: 0, y: 0, vx: 0, vy: 0, r: 1 },
      { x: 100, y: 0, vx: 0, vy: 0, r: 1 },
      { x: 0, y: 140, vx: 0, vy: 0, r: 1 },
      { x: 500, y: 500, vx: 0, vy: 0, r: 1 }
    ]
    const l = links(stars, 1000, 600)
    const max = 600 * LINK_RATIO
    expect(l.map((p) => `${p.a}-${p.b}`)).toEqual(['0-1', '0-2'])
    expect(l[0].alpha).toBeCloseTo(1 - 100 / max)
    expect(l[0].alpha).toBeGreaterThan(l[1].alpha)
  })
  it('связи с курсором в радиусе ×1.4', () => {
    const stars = [
      { x: 0, y: 0, vx: 0, vy: 0, r: 1 },
      { x: 190, y: 0, vx: 0, vy: 0, r: 1 },
      { x: 300, y: 0, vx: 0, vy: 0, r: 1 }
    ]
    expect(cursorLinks(stars, 1000, 600, 0, 0).map((c) => c.i)).toEqual([0, 1])
  })
  it('дрейф отражается от краёв', () => {
    const s = [{ x: 799, y: 10, vx: 10, vy: 0, r: 1 }]
    stepStars(s, 800, 600, 1)
    expect(s[0].x).toBeLessThanOrEqual(800)
    expect(s[0].vx).toBeLessThan(0)
  })
  it('makeStars детерминирован при одной функции случайности', () => {
    const a = makeStars(3, 100, 100, seq([0.1, 0.5, 0.9]))
    const b = makeStars(3, 100, 100, seq([0.1, 0.5, 0.9]))
    expect(a).toEqual(b)
  })
})

describe('созвездия: смена размера', () => {
  it('звёзды сохраняются, координаты масштабируются пропорционально', () => {
    const stars = [
      { x: 100, y: 50, vx: 1, vy: 2, r: 1 },
      { x: 400, y: 300, vx: -1, vy: 0, r: 1.5 }
    ]
    const same = stars
    rescaleStars(stars, 800, 600, 400, 1200)
    expect(stars).toBe(same)
    expect(stars[0]).toEqual({ x: 50, y: 100, vx: 1, vy: 2, r: 1 })
    expect(stars[1]).toEqual({ x: 200, y: 600, vx: -1, vy: 0, r: 1.5 })
  })
  it('из нулевого размера не масштабирует (нет пропорции)', () => {
    const stars = [{ x: 10, y: 20, vx: 0, vy: 0, r: 1 }]
    rescaleStars(stars, 0, 0, 400, 300)
    expect(stars[0]).toMatchObject({ x: 10, y: 20 })
  })
})
