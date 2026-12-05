import type { LunaSnapshot } from '../../../shared/luna'
import { useLunaValue } from './useLunaValue'

/** Состояние Луны (значок, ответ, подтверждение). null — ещё не получено. */
export function useSnapshot(): LunaSnapshot | null {
  return useLunaValue<LunaSnapshot | null>(
    null,
    () => window.luna.getSnapshot(),
    (cb) => window.luna.onSnapshot(cb)
  )
}
