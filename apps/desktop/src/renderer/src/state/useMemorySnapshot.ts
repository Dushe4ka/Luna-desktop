import { useSyncExternalStore } from 'react'
import type { MemorySnapshot } from '../../../shared/luna'

/** Задачи и память окна: данные последнего удачного запроса и признак, что последний не удался. */
export interface MemoryState {
  data: MemorySnapshot | null
  failed: boolean
}

let state: MemoryState = { data: null, failed: false }
const listeners = new Set<() => void>()
// Номер запроса: ответ на старый запрос не перезаписывает более свежий.
let latest = 0
let offChanged: (() => void) | null = null

function set(next: MemoryState): void {
  state = next
  for (const listener of listeners) listener()
}

/** Перезапросить задачи и память; все разделы окна получат новый результат. */
export function reloadMemory(): void {
  const request = ++latest
  window.luna
    .listMemory()
    .then((data) => {
      if (request === latest) set({ data, failed: false })
    })
    .catch(() => {
      // Прежние данные остаются; разделы показывают «Не удалось загрузить» и «Повторить».
      if (request === latest) set({ data: state.data, failed: true })
    })
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  if (listeners.size === 1) {
    offChanged = window.luna.onMemoryChanged(reloadMemory)
    reloadMemory()
  }
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      offChanged?.()
      offChanged = null
    }
  }
}

/**
 * Задачи и память: общий для всех разделов окна запрос и перезапрос при каждом изменении
 * в главном процессе. failed — последний запрос не удался (данные — от предыдущего).
 */
export function useMemoryState(): MemoryState {
  return useSyncExternalStore(subscribe, () => state)
}

/** Только данные: null, пока первый запрос не ответил. */
export function useMemorySnapshot(): MemorySnapshot | null {
  return useMemoryState().data
}
