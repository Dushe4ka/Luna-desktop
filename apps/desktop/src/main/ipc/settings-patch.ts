import type { Settings } from '../settings'

/** Поля, которые ведёт главный процесс: из интерфейса их не принимаем. */
const MAIN_ONLY_KEYS = [
  'viewMode',
  'activeConversationId',
  'orbPosition',
  'windowBounds',
  'settingsVersion'
] as const

/** Убирает из патча настроек от интерфейса поля главного процесса; confirmFull отделяет от патча. */
export function stripUiPatch(input: Record<string, unknown>): {
  patch: Partial<Settings>
  confirmFull: unknown
} {
  const { confirmFull, ...rest } = input
  const patch = rest as Partial<Settings>
  for (const key of MAIN_ONLY_KEYS) delete patch[key]
  return { patch, confirmFull }
}
