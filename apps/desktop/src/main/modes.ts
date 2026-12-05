import type { ViewMode } from '../shared/types'

/** Сколько ждём, пока окно доиграет анимацию ухода (спека §3, §9). */
export const LEAVE_TIMEOUT_MS = 300

export interface ModeWindows {
  show(mode: ViewMode): void
  hide(mode: ViewMode): void
  askLeave(mode: ViewMode): void
}

export interface ModeDeps {
  windows: ModeWindows
  persist(mode: ViewMode): void
  notify(mode: ViewMode): void
  setTimer(fn: () => void, ms: number): unknown
  clearTimer(handle: unknown): void
}

export interface ResignState {
  mode: ViewMode
  transitioning: boolean
  mainVisible: boolean
  mainFullScreen: boolean
}

/**
 * Сворачивать ли полное окно в значок, когда пользователь ушёл в другую программу.
 * Полноэкранное окно не трогаем: уход со своего пространства — не просьба закрыть Луну.
 */
export function shouldCollapseOnResign(s: ResignState): boolean {
  return s.mode === 'window' && !s.transitioning && s.mainVisible && !s.mainFullScreen
}

/**
 * Один режим на экране: значок или полное окно. Переход: окно-источник играет «уход»,
 * сообщает о завершении (или истекает таймаут), затем прячем его и показываем другое.
 */
export class ModeController {
  private mode: ViewMode
  private transition: { from: ViewMode; to: ViewMode; timer: unknown } | null = null

  constructor(
    initial: ViewMode,
    private readonly deps: ModeDeps
  ) {
    this.mode = initial
  }

  current(): ViewMode {
    return this.mode
  }

  toggle(): void {
    this.set(this.mode === 'orb' ? 'window' : 'orb')
  }

  set(target: ViewMode): void {
    if (this.transition || target === this.mode) return
    const from = this.mode
    const timer = this.deps.setTimer(() => this.finish(from), LEAVE_TIMEOUT_MS)
    this.transition = { from, to: target, timer }
    this.deps.windows.askLeave(from)
  }

  /** Идёт ли сейчас переход между режимами (ждём окно или таймер). */
  isTransitioning(): boolean {
    return this.transition !== null
  }

  leaveDone(from: ViewMode): void {
    if (this.transition?.from === from) this.finish(from)
  }

  private finish(from: ViewMode): void {
    const t = this.transition
    if (!t || t.from !== from) return
    this.deps.clearTimer(t.timer)
    this.transition = null
    this.deps.windows.hide(t.from)
    this.deps.windows.show(t.to)
    this.mode = t.to
    // Сбой записи настроек не должен пропустить уведомление окон о смене режима.
    try {
      this.deps.persist(t.to)
    } catch (error) {
      console.warn('Режим не сохранён:', error instanceof Error ? error.message : error)
    }
    this.deps.notify(t.to)
  }
}

let instance: ModeController | null = null

/** Единственный контроллер приложения: создаётся при запуске, используется меню, IPC и клавишами. */
export function setModes(controller: ModeController): void {
  instance = controller
}

export function getModes(): ModeController {
  if (!instance) throw new Error('Контроллер режимов ещё не создан')
  return instance
}
