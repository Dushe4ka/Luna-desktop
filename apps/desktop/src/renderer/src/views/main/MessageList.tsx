import { useLayoutEffect, useRef, type ReactElement } from 'react'
import type { LunaSnapshot, MessageItem } from '../../../../shared/luna'
import { isNearBottom } from '../../../../shared/ui/chat'
import { ApprovalCard } from '../../components/ApprovalCard'
import { Icon } from '../../components/Icon'
import { Reply } from '../../components/Reply'

export interface MessageListProps {
  messages: MessageItem[]
  /** Текущий ход ещё без ответа в беседе: пузырь Луны с текстом или тремя точками. */
  pending: boolean
  /** Текст текущего хода; пустой — Луна ещё думает. */
  reply: string | null
  /** Заметка хода («Прочитано: …») под текущим или последним ответом; null — строки нет. */
  screenNote: string | null
  approval: LunaSnapshot['approval']
  onDecide(id: string, allow: boolean): void
}

/** Лента беседы: у каждого сообщения своя стеклянная подложка, общей подложки нет. */
export function MessageList({
  messages,
  pending,
  reply,
  screenNote,
  approval,
  onDecide
}: MessageListProps): ReactElement {
  const feedRef = useRef<HTMLDivElement>(null)
  // Пользователь у конца ленты: только тогда новые сообщения прокручивают её вниз.
  const stickRef = useRef(true)

  useLayoutEffect(() => {
    const feed = feedRef.current
    if (feed && stickRef.current) feed.scrollTop = feed.scrollHeight
  }, [messages, pending, reply, screenNote, approval])

  const last = messages.at(-1)
  const noteAfterLast = screenNote && !pending && last?.role === 'assistant'

  return (
    <div
      className="chat-feed"
      ref={feedRef}
      onScroll={(e) => {
        stickRef.current = isNearBottom(e.currentTarget)
      }}
    >
      <ol className="chat-thread" aria-label="Сообщения">
        {messages.map((m) => (
          <li key={m.id} className={`chat-row ${m.role}`}>
            <Message message={m} />
            {noteAfterLast && m === last && <ScreenNote text={screenNote} />}
          </li>
        ))}
        {pending && (
          <li className="chat-row assistant" aria-live="polite">
            <div className="bubble glass luna">
              {reply ? (
                <Reply text={reply} />
              ) : (
                <span className="typing" role="status" aria-label="Луна думает">
                  <i />
                  <i />
                  <i />
                </span>
              )}
            </div>
            {screenNote && <ScreenNote text={screenNote} />}
          </li>
        )}
        {approval && (
          <li className="chat-row approval">
            <ApprovalCard approval={approval} onDecide={onDecide} />
          </li>
        )}
      </ol>
    </div>
  )
}

function Message({ message }: { message: MessageItem }): ReactElement {
  if (message.role === 'user') return <div className="bubble glass user">{message.text}</div>
  if (message.kind === 'error')
    return (
      <div className="bubble glass luna error">
        <Icon name="alert" size={18} />
        <span className="bubble-error-text">{message.text}</span>
      </div>
    )
  return (
    <div className="bubble glass luna">
      <Reply text={message.text} />
    </div>
  )
}

function ScreenNote({ text }: { text: string }): ReactElement {
  return <p className="chat-note">{text}</p>
}
