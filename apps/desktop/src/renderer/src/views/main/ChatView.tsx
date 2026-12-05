import { useState, type ReactElement } from 'react'
import type { LunaSnapshot, SettingsData } from '../../../../shared/luna'
import { ACCESS_BADGE, isBusy, showsPendingTurn } from '../../../../shared/ui/chat'
import { ConstellationBackground } from '../../components/ConstellationBackground'
import { useConversations } from '../../state/useConversations'
import { useMessages } from '../../state/useMessages'
import { Composer } from './Composer'
import { EmptyChat } from './EmptyChat'
import { MessageList } from './MessageList'

export interface ChatViewProps {
  snapshot: LunaSnapshot | null
  settings: SettingsData | null
}

const submit = (text: string): void => window.luna.submit(text)
const decide = (id: string, allow: boolean): void => window.luna.decide(id, allow)

/**
 * Чат полного окна: фон «Созвездия» первым слоем, поверх — лента и поле ввода.
 * Подложка только у сообщений и поля ввода, между ними видны звёзды.
 */
export function ChatView({ snapshot, settings }: ChatViewProps): ReactElement {
  const messages = useMessages()
  const { activeId } = useConversations()
  // Элемент области в состоянии: фон получает уже смонтированную цель для курсора.
  const [area, setArea] = useState<HTMLElement | null>(null)

  const state = snapshot?.state ?? null
  const busy = isBusy(state)
  const pending = showsPendingTurn(state, messages)

  // Заметка хода относится к беседе, где шёл ход: в другой беседе её не показываем.
  const [turnConversation, setTurnConversation] = useState<string | null>(null)
  if (busy && turnConversation !== activeId) setTurnConversation(activeId)
  const screenNote = turnConversation === activeId ? (snapshot?.screenNote ?? null) : null

  const approval = snapshot?.approval ?? null
  const empty = messages.length === 0 && !pending && !approval
  const badge = settings ? ACCESS_BADGE[settings.accessLevel] : null

  return (
    <section className="chat" ref={setArea} aria-label="Чат">
      <ConstellationBackground
        density={settings?.density ?? 'medium'}
        enabled={settings?.background ?? false}
        pointerTarget={area}
      />
      {empty ? (
        <EmptyChat onPick={submit} />
      ) : (
        <MessageList
          key={activeId ?? ''}
          messages={messages}
          pending={pending}
          reply={snapshot?.reply ?? null}
          screenNote={screenNote}
          approval={approval}
          onDecide={decide}
        />
      )}
      <div className="chat-bottom">
        {settings && badge && (
          <div className="composer-meta">
            <span className={`composer-badge glass${badge.danger ? ' danger' : ''}`}>
              {badge.label}
            </span>
            {settings.model && <span className="composer-model">{settings.model}</span>}
          </div>
        )}
        <Composer busy={busy} onSubmit={submit} onStop={() => window.luna.stop()} autoFocus />
      </div>
    </section>
  )
}
