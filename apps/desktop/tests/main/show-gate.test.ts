import { describe, expect, it } from 'vitest'
import { ShowGate } from '../../src/main/windows/gate'

describe('ShowGate', () => {
  it('показывает сразу, если страница уже загружена', () => {
    let n = 0
    new ShowGate(() => n++, true).request(true)
    expect(n).toBe(1)
  })
  it('откладывает показ до загрузки', () => {
    let n = 0
    const g = new ShowGate(() => n++, false)
    g.request(true)
    expect(n).toBe(0)
    g.loadFinished()
    expect(n).toBe(1)
  })
  it('скрытие отменяет отложенный показ', () => {
    let n = 0
    const g = new ShowGate(() => n++, false)
    g.request(true)
    g.request(false)
    g.loadFinished()
    expect(n).toBe(0)
    expect(g.isWanted()).toBe(false)
  })
  it('после перезагрузки показывает снова, если окно нужно', () => {
    let n = 0
    const g = new ShowGate(() => n++, true)
    g.request(true)
    g.loadStarted()
    g.loadFinished()
    expect(n).toBe(2)
  })
})
