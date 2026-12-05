import { useEffect, useState } from 'react'
import type { MemorySnapshot } from '../../../shared/luna'

/** Задачи и память: начальный запрос и перезапрос при каждом изменении в главном процессе. */
export function useMemorySnapshot(): MemorySnapshot | null {
  const [data, setData] = useState<MemorySnapshot | null>(null)

  useEffect(() => {
    let active = true
    // Номер запроса: ответ на старый запрос не перезаписывает более свежий.
    let latest = 0
    const load = (): void => {
      const request = ++latest
      window.luna
        .listMemory()
        .then((next) => {
          if (active && request === latest) setData(next)
        })
        .catch(() => {
          // Главный процесс недоступен — остаётся прежнее значение до следующего события.
        })
    }
    load()
    const off = window.luna.onMemoryChanged(load)
    return () => {
      active = false
      off()
    }
  }, [])

  return data
}
