import { useRef, useState, type ReactElement } from 'react'
import type { LunaSnapshot, SettingsData } from '../../../../shared/luna'
import {
  ACCESS_BADGE,
  exampleAction,
  isBusy,
  isTurnHere,
  restingReply,
  showsPendingTurn,
  trackTurn,
  type TurnTracking
} from '../../../../shared/ui/chat'
import { ConstellationBackground } from '../../components/ConstellationBackground'
import { useConversations } from '../../state/useConversations'
import { useMessages } from '../../state/useMessages'
import { Composer, type ComposerHandle } from './Composer'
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
  const composerRef = useRef<ComposerHandle>(null)

  const state = snapshot?.state ?? null
  const busy = isBusy(state)

  // Ход принадлежит беседе, где начался: в других беседах его пузырь и заметка не видны.
  const [turn, setTurn] = useState<TurnTracking>({ busy: false, conversation: null })
  const nextTurn = trackTurn(turn, busy, activeId)
  if (nextTurn !== turn) setTurn(nextTurn)
  const here = isTurnHere(nextTurn, activeId)

  const pending = here && showsPendingTurn(state, messages)
  const resting = restingReply(state, snapshot?.reply ?? null, messages, here)
  const screenNote = here ? (snapshot?.screenNote ?? null) : null
  const approval = snapshot?.approval ?? null
  const empty = messages.length === 0 && !pending && !resting && !approval
  const badge = settings ? ACCESS_BADGE[settings.accessLevel] : null

  const pickExample = (text: string): void => {
    const action = exampleAction(text)
    if (action.type === 'send') submit(action.text)
    else composerRef.current?.insert(action.text)
  }

  return (
    <section className="chat" aria-label="Чат">
      <ConstellationBackground
        density={settings?.density ?? 'medium'}
        enabled={settings?.background ?? false}
      />
      {empty ? (
        <EmptyChat onPick={pickExample} />
      ) : (
        <MessageList
          key={activeId ?? ''}
          messages={messages}
          pending={pending}
          reply={snapshot?.reply ?? null}
          resting={resting}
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
        <Composer
          ref={composerRef}
          busy={busy}
          onSubmit={submit}
          onStop={() => window.luna.stop()}
          autoFocus
        />
      </div>
    </section>
  )
}
