import type { ConversationsState } from '../../../shared/luna'
import { useLunaValue } from './useLunaValue'

const EMPTY: ConversationsState = { activeId: null, items: [], dbUnavailable: false }

/** Список бесед и активная беседа; обновляется по событиям главного процесса. */
export function useConversations(): ConversationsState {
  return useLunaValue(
    EMPTY,
    () => window.luna.listConversations(),
    (cb) => window.luna.onConversations(cb)
  )
}
