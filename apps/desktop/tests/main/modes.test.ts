import { describe, expect, it, vi } from 'vitest'
import {
  LEAVE_TIMEOUT_MS,
  ModeController,
  shouldCollapseOnResign,
  type ModeDeps
} from '../../src/main/modes'
import type { ViewMode } from '../../src/shared/types'

function setup(
  initial: ViewMode = 'orb',
  persist?: (mode: ViewMode) => void
): {
  c: ModeController
  log: string[]
  fire: () => void
  persisted: ViewMode[]
} {
  const log: string[] = []
  const persisted: ViewMode[] = []
  let pending: (() => void) | null = null
  const deps: ModeDeps = {
    windows: {
      show: (m) => log.push(`show:${m}`),
      hide: (m) => log.push(`hide:${m}`),
      askLeave: (m) => log.push(`leave:${m}`)
    },
    persist: persist ?? ((m) => persisted.push(m)),
    notify: (m) => log.push(`notify:${m}`),
    setTimer: (fn, ms) => {
      expect(ms).toBe(LEAVE_TIMEOUT_MS)
      pending = fn
      return 1
    },
    clearTimer: () => (pending = null)
  }
  return {
    c: new ModeController(initial, deps),
    log,
    persisted,
    fire: () => {
      const fn = pending
      pending = null
      fn?.()
    }
  }
}

describe('ModeController', () => {
  it('orb → window: просит значок уйти, после ответа прячет его и показывает окно', () => {
    const { c, log, persisted } = setup('orb')
    c.toggle()
    expect(log).toEqual(['leave:orb'])
    c.leaveDone('orb')
    expect(log).toEqual(['leave:orb', 'hide:orb', 'show:window', 'notify:window'])
    expect(c.current()).toBe('window')
    expect(persisted).toEqual(['window'])
  })
  it('если окно не ответило за 300 мс — переключает по таймеру', () => {
    const { c, log, fire } = setup('window')
    c.set('orb')
    fire()
    expect(log).toEqual(['leave:window', 'hide:window', 'show:orb', 'notify:orb'])
  })
  it('повторное нажатие во время анимации игнорируется, режим не застревает', () => {
    const { c, log } = setup('orb')
    c.toggle()
    c.toggle()
    c.leaveDone('orb')
    expect(c.current()).toBe('window')
    expect(log.filter((l) => l.startsWith('show:'))).toEqual(['show:window'])
    c.toggle()
    c.leaveDone('window')
    expect(c.current()).toBe('orb')
  })
  it('запоздалый leaveDone от прошлого перехода не меняет режим', () => {
    const { c, log, fire } = setup('orb')
    c.toggle()
    fire()
    c.leaveDone('orb')
    expect(log.filter((l) => l.startsWith('show:'))).toEqual(['show:window'])
  })
  it('set в текущий режим ничего не делает', () => {
    const { c, log } = setup('orb')
    c.set('orb')
    expect(log).toEqual([])
  })
  it('isTransitioning: true между set и завершением', () => {
    const { c } = setup('orb')
    expect(c.isTransitioning()).toBe(false)
    c.toggle()
    expect(c.isTransitioning()).toBe(true)
    c.leaveDone('orb')
    expect(c.isTransitioning()).toBe(false)
  })

  it('сбой записи режима не пропускает уведомление окон', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { c, log } = setup('orb', () => {
      throw new Error('EACCES')
    })
    c.toggle()
    c.leaveDone('orb')
    expect(log).toEqual(['leave:orb', 'hide:orb', 'show:window', 'notify:window'])
    expect(c.current()).toBe('window')
    expect(warn).toHaveBeenCalledWith('Режим не сохранён:', 'EACCES')
    warn.mockRestore()
  })
})

describe('shouldCollapseOnResign', () => {
  const base = {
    mode: 'window' as ViewMode,
    transitioning: false,
    mainVisible: true,
    mainFullScreen: false
  }

  it('сворачивает видимое полное окно при уходе в другую программу', () => {
    expect(shouldCollapseOnResign(base)).toBe(true)
  })

  it('не трогает режим значка, переход, скрытое и полноэкранное окно', () => {
    expect(shouldCollapseOnResign({ ...base, mode: 'orb' })).toBe(false)
    expect(shouldCollapseOnResign({ ...base, transitioning: true })).toBe(false)
    expect(shouldCollapseOnResign({ ...base, mainVisible: false })).toBe(false)
    expect(shouldCollapseOnResign({ ...base, mainFullScreen: true })).toBe(false)
  })
})
