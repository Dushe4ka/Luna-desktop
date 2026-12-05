import { registerChatIpc } from './chat'
import { registerConversationsIpc } from './conversations'
import { registerJournalIpc } from './journal'
import { registerMemoryIpc } from './memory'
import { registerModesIpc } from './modes'
import { registerSettingsIpc } from './settings'

/** Все каналы между интерфейсом и главным процессом, по областям. Каждый проверяет типы входа. */
export function registerIpc(): void {
  registerChatIpc()
  registerConversationsIpc()
  registerMemoryIpc()
  registerJournalIpc()
  registerSettingsIpc()
  registerModesIpc()
}
