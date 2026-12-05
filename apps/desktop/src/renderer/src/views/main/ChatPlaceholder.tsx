import { useEffect, useRef, useState, type ReactElement } from 'react'
import { Button } from '../../components/Button'
import { Reply } from '../../components/Reply'
import { useMessages } from '../../state/useMessages'

/**
 * Временный чат: лента активной беседы и простое поле ввода, чтобы окно оставалось рабочим.
 * Полный чат (оформление, «думает», подтверждения, многострочный ввод) — задача 8.
 */
export function ChatPlaceholder(): ReactElement {
  const messages = useMessages()
  const [text, setText] = useState('')
  const feedRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    feedRef.current?.scrollTo({ top: feedRef.current.scrollHeight })
  }, [messages])

  const send = (): void => {
    if (!text.trim()) return
    window.luna.submit(text)
    setText('')
  }

  return (
    <section className="mv-chat" aria-label="Чат">
      <div className="mv-chat-feed" ref={feedRef}>
        {messages.length === 0 && <p className="mv-chat-empty">Напишите Луне, чтобы начать.</p>}
        {messages.map((m) => (
          <div key={m.id} className={`mv-msg ${m.role}${m.kind === 'error' ? ' error' : ''}`}>
            {m.role === 'assistant' && m.kind === 'text' ? <Reply text={m.text} /> : m.text}
          </div>
        ))}
      </div>
      <form
        className="mv-chat-input"
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Спросите Луну или дайте задачу…"
          aria-label="Сообщение Луне"
        />
        <Button type="submit" variant="primary" icon="send" disabled={!text.trim()}>
          Отправить
        </Button>
      </form>
    </section>
  )
}
