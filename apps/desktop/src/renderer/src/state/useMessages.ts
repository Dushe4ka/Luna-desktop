import type { MessageItem } from '../../../shared/luna'
import { useLunaValue } from './useLunaValue'

const NONE: MessageItem[] = []

/** Сообщения активной беседы; при смене беседы главный процесс присылает новый список. */
export function useMessages(): MessageItem[] {
  return useLunaValue(
    NONE,
    () => window.luna.getMessages(),
    (cb) => window.luna.onMessages(cb)
  )
}
