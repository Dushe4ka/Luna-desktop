import { useEffect, useState } from 'react'

/**
 * Значение из главного процесса: начальный запрос плюс подписка на изменения.
 * Если событие пришло раньше ответа на запрос, устаревший ответ не затирает его.
 * Подписка снимается при размонтировании.
 */
export function useLunaValue<T>(
  initial: T,
  load: () => Promise<T>,
  subscribe: (callback: (value: T) => void) => () => void
): T {
  const [value, setValue] = useState<T>(initial)

  useEffect(() => {
    let active = true
    let pushed = false
    const off = subscribe((next) => {
      pushed = true
      if (active) setValue(next)
    })
    load()
      .then((next) => {
        if (active && !pushed) setValue(next)
      })
      .catch(() => {
        // Главный процесс недоступен — остаётся начальное значение до следующего события.
      })
    return () => {
      active = false
      off()
    }
    // load и subscribe — функции моста window.luna, они не меняются за жизнь окна.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return value
}
