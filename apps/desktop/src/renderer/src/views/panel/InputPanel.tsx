import { useEffect, useLayoutEffect, useRef, useState, type ReactElement } from 'react'
import type { LunaSnapshot } from '../../../../shared/luna'
import { composerRows, isTextEntry } from '../../../../shared/ui/chat'
import { ApprovalCard } from '../../components/ApprovalCard'
import { Button, IconButton } from '../../components/Button'
import { Reply } from '../../components/Reply'

/** Поле в маленькой панели растёт не выше этого: ниже остаётся место для ответа. */
const PANEL_MAX_ROWS = 3
/** «Стоп» сразу после отправки — скорее всего, второй клик двойного нажатия: пропускаем. */
const STOP_GUARD_MS = 400

export interface InputPanelProps {
  reply: string | null
  state: LunaSnapshot['state']
  screenNote: string | null
  approval: LunaSnapshot['approval']
}

/** Ввод от значка: ответ Луны, подтверждение и поле. Enter — отправить, Shift+Enter — перенос. */
export function InputPanel({ reply, state, screenNote, approval }: InputPanelProps): ReactElement {
  const busy = state === 'thinking' || state === 'acting' || state === 'approval'
  const [text, setText] = useState('')
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const empty = text.trim() === ''
  const sentAt = useRef(0)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  // Высота по содержимому: от одной строки до PANEL_MAX_ROWS, дальше — прокрутка.
  useLayoutEffect(() => {
    const el = inputRef.current
    if (!el) return
    const style = getComputedStyle(el)
    const paddingY = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom)
    el.rows = 1
    const rows = Math.min(
      PANEL_MAX_ROWS,
      composerRows(el.scrollHeight, parseFloat(style.lineHeight), paddingY)
    )
    el.rows = rows
    el.style.overflowY = rows >= PANEL_MAX_ROWS ? 'auto' : 'hidden'
  }, [text])

  const send = (): void => {
    if (empty) return
    sentAt.current = performance.now()
    window.luna.submit(text)
    setText('')
  }

  return (
    <div className="pn-card pn-input">
      <div className="pn-input-head">
        <span className="pn-eyebrow">Луна · {state === 'thinking' ? 'думаю' : 'текст'}</span>
        <Button
          variant="ghost"
          className="pn-open"
          onClick={() => {
            window.luna.hidePanel()
            window.luna.setViewMode('window')
          }}
        >
          Открыть окно ↗
        </Button>
      </div>
      {screenNote && <div className="pn-screen-note">{screenNote}</div>}
      {approval && (
        // Пока в поле набран текст, фокус не забираем: Enter не должен решить подтверждение.
        <ApprovalCard
          key={approval.id}
          approval={approval}
          onDecide={(id, allow) => window.luna.decide(id, allow)}
          autoFocus={empty || !isTextEntry(document.activeElement as HTMLElement | null)}
        />
      )}
      <div className="pn-reply" aria-live="polite">
        {reply ? (
          <Reply text={reply} />
        ) : (
          <span className="pn-empty">Напишите запрос. Голос подключим позже.</span>
        )}
      </div>
      <form
        className="pn-composer"
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
      >
        <textarea
          ref={inputRef}
          className="pn-field"
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
            e.preventDefault()
            send()
          }}
          placeholder="Спросите Луну…"
          aria-label="Запрос Луне"
        />
        {busy ? (
          <IconButton
            icon="stop"
            label="Остановить"
            className="pn-btn stop"
            onClick={() => {
              if (performance.now() - sentAt.current >= STOP_GUARD_MS) window.luna.stop()
            }}
          />
        ) : (
          <IconButton
            type="submit"
            icon="send"
            label="Отправить (Enter)"
            className="pn-btn send"
            disabled={empty}
          />
        )}
      </form>
    </div>
  )
}
