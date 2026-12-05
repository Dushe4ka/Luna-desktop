import { useEffect, useSyncExternalStore } from 'react'
import type { SettingsData } from '../../../shared/luna'

const DARK_QUERY = '(prefers-color-scheme: dark)'

function subscribe(callback: () => void): () => void {
  const media = window.matchMedia(DARK_QUERY)
  media.addEventListener('change', callback)
  return () => media.removeEventListener('change', callback)
}

const systemIsDark = (): boolean => window.matchMedia(DARK_QUERY).matches

/**
 * Итоговая тема окна. Ставит data-theme на <html>; при теме «системная»
 * следует за настройкой системы и переключается вместе с ней.
 */
export function useTheme(settings: SettingsData | null): 'dark' | 'light' {
  const systemDark = useSyncExternalStore(subscribe, systemIsDark)
  const choice = settings?.theme ?? 'system'
  const theme = choice === 'system' ? (systemDark ? 'dark' : 'light') : choice

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  return theme
}
