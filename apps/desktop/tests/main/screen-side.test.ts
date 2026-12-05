import { describe, expect, it } from 'vitest'
import { screenSide } from '../../src/main/windows/side'

const area = { x: 0, y: 25, width: 1440, height: 875 }

describe('screenSide', () => {
  it('значок правее центра экрана — правая сторона', () => {
    expect(screenSide({ x: 1300, y: 0, width: 128, height: 128 }, area)).toBe('right')
  })

  it('значок левее центра экрана — левая сторона', () => {
    expect(screenSide({ x: 20, y: 600, width: 128, height: 128 }, area)).toBe('left')
  })

  it('считает по центру значка, а не по левому краю', () => {
    // Левый край левее центра (720), но центр значка (740) уже правее.
    expect(screenSide({ x: 676, y: 0, width: 128, height: 128 }, area)).toBe('right')
  })

  it('учитывает смещение второго экрана', () => {
    const second = { x: -1920, y: 0, width: 1920, height: 1080 }
    expect(screenSide({ x: -1900, y: 0, width: 128, height: 128 }, second)).toBe('left')
    expect(screenSide({ x: -200, y: 0, width: 128, height: 128 }, second)).toBe('right')
  })
})
