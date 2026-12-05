import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ app: { getPath: () => '/tmp' } }))

import { DEFAULT_SETTINGS, sanitize, type Settings } from '../../src/main/settings'

const make = (patch: Record<string, unknown>): Settings =>
  sanitize({ ...DEFAULT_SETTINGS, ...patch } as unknown as Settings)

describe('sanitize: режим и геометрия окон', () => {
  it('неизвестный viewMode заменяется на orb', () => {
    expect(make({ viewMode: 'x' }).viewMode).toBe('orb')
    expect(make({ viewMode: 'window' }).viewMode).toBe('window')
  })
  it('orbPosition: только конечные числа', () => {
    expect(make({ orbPosition: { x: 10, y: 20 } }).orbPosition).toEqual({ x: 10, y: 20 })
    expect(make({ orbPosition: { x: NaN, y: 1 } }).orbPosition).toBeNull()
    expect(make({ orbPosition: { x: '1', y: 1 } }).orbPosition).toBeNull()
    expect(make({ orbPosition: { x: 1 } }).orbPosition).toBeNull()
    expect(make({ orbPosition: 'abc' }).orbPosition).toBeNull()
  })
  it('windowBounds: округляет, ограничивает и отбрасывает мусор', () => {
    expect(
      make({ windowBounds: { x: 1.4, y: 2, width: 800.6, height: 600 } }).windowBounds
    ).toEqual({
      x: 1,
      y: 2,
      width: 801,
      height: 600
    })
    expect(
      make({ windowBounds: { x: 0, y: 0, width: 99999, height: 600 } }).windowBounds?.width
    ).toBe(10000)
    expect(make({ windowBounds: { x: 0, y: 0, width: 0, height: 600 } }).windowBounds).toBeNull()
    expect(make({ windowBounds: { x: 0, y: 0, width: -5, height: 600 } }).windowBounds).toBeNull()
    expect(make({ windowBounds: { x: NaN, y: 0, width: 1, height: 1 } }).windowBounds).toBeNull()
    expect(make({ windowBounds: { x: 0, y: 0, width: '9', height: 1 } }).windowBounds).toBeNull()
    expect(make({ windowBounds: { x: 0, y: 0, width: 5 } }).windowBounds).toBeNull()
  })
})

describe('sanitize: внешний вид', () => {
  it('по умолчанию — системная тема, фон включён, плотность средняя', () => {
    const s = make({})
    expect(s.theme).toBe('system')
    expect(s.background).toBe(true)
    expect(s.density).toBe('medium')
  })
  it('принимает известные значения', () => {
    const s = make({ theme: 'light', background: false, density: 'high' })
    expect(s.theme).toBe('light')
    expect(s.background).toBe(false)
    expect(s.density).toBe('high')
  })
  it('мусор заменяется значениями по умолчанию', () => {
    const s = make({ theme: 'neon', background: 'нет', density: 9 })
    expect(s.theme).toBe('system')
    expect(s.background).toBe(true)
    expect(s.density).toBe('medium')
  })
})
