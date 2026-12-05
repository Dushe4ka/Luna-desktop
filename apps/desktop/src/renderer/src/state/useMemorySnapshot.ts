import { useEffect, useState } from 'react'
import type { MemorySnapshot } from '../../../shared/luna'

/** Задачи и память: начальный запрос и перезапрос при каждом изменении в главном процессе. */
export function useMemorySnapshot(): MemorySnapshot | null {
  const [data, setData] = useState<MemorySnapshot | null>(null)

  useEffect(() => {
    let active = true
    const load = (): void => {
      window.luna
        .listMemory()
        .then((next) => {
          if (active) setData(next)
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
