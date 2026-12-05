import type { ViewMode } from '../../../shared/types'
import { useLunaValue } from './useLunaValue'

/** Пока ответ не пришёл: полное окно показывается только в режиме «окно». */
const guess = (): ViewMode =>
  new URLSearchParams(window.location.search).get('view') === 'main' ? 'window' : 'orb'

/** Текущий режим: значок или полное окно. */
export function useViewMode(): ViewMode {
  return useLunaValue(
    guess(),
    () => window.luna.getViewMode(),
    (cb) => window.luna.onViewModeChanged(cb)
  )
}
