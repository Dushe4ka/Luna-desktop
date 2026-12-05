/**
 * Логика отложенного показа окна без зависимости от Electron.
 * Показ выполняется, только если окно всё ещё «нужно видимым» и страница загружена;
 * поздний показ после скрытия невозможен.
 */
export class ShowGate {
  private wantedVisible = false
  private loaded: boolean

  constructor(
    private readonly apply: () => void,
    loaded: boolean
  ) {
    this.loaded = loaded
  }

  isWanted(): boolean {
    return this.wantedVisible
  }

  /** Запрос показать (true) или спрятать (false). Само скрытие выполняет вызывающий. */
  request(visible: boolean): void {
    this.wantedVisible = visible
    if (visible && this.loaded) this.apply()
  }

  /** Страница начала (пере)загружаться: показывать пока нечего. */
  loadStarted(): void {
    this.loaded = false
  }

  /** Страница загружена: показываем, если окно всё ещё нужно. */
  loadFinished(): void {
    this.loaded = true
    if (this.wantedVisible) this.apply()
  }
}
