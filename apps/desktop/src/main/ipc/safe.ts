/** Ошибка базы в обработчике не должна стать неперехваченным исключением главного процесса. */
export function safeOn<A extends unknown[]>(handler: (...args: A) => void): (...args: A) => void {
  return (...args) => {
    try {
      handler(...args)
    } catch (error) {
      console.warn('Ошибка обработчика IPC:', error instanceof Error ? error.message : error)
    }
  }
}

/** Для invoke-обработчиков: при ошибке возвращает безопасное значение. */
export function safeHandle<A extends unknown[], R>(
  handler: (...args: A) => R,
  fallback: () => R
): (...args: A) => R {
  return (...args) => {
    try {
      return handler(...args)
    } catch (error) {
      console.warn('Ошибка обработчика IPC:', error instanceof Error ? error.message : error)
      return fallback()
    }
  }
}
