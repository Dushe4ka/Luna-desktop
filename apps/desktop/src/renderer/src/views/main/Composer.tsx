import {
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
  type Ref
} from 'react'
import { COMPOSER_MAX_ROWS, composerRows } from '../../../../shared/ui/chat'
import { IconButton } from '../../components/Button'

/** Управление полем снаружи: вставить заготовку примера. */
export interface ComposerHandle {
  /** Заменяет текст поля, ставит фокус и курсор в конец. */
  insert(text: string): void
}

/** «Стоп» сразу после отправки — скорее всего, второй клик двойного нажатия: пропускаем. */
const STOP_GUARD_MS = 400

export interface ComposerProps {
  /** Идёт ответ: вместо «Отправить» — «Стоп». */
  busy: boolean
  onSubmit(text: string): void
  onStop(): void
  autoFocus?: boolean
  ref?: Ref<ComposerHandle>
}

/** Поле ввода: растёт до 8 строк, Enter — отправить, Shift+Enter — перенос. */
export function Composer({ busy, onSubmit, onStop, autoFocus, ref }: ComposerProps): ReactElement {
  const [text, setText] = useState('')
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const empty = text.trim() === ''
  const sentAt = useRef(0)
  const caretToEnd = useRef(false)

  useImperativeHandle(
    ref,
    () => ({
      insert: (next) => {
        const el = inputRef.current
        el?.focus()
        // Тот же текст не вызовет перерисовку: курсор ставим сразу, иначе флаг остался бы
        // висеть и сдвинул бы курсор при следующем вводе.
        if (el && el.value === next) el.setSelectionRange(next.length, next.length)
        else {
          caretToEnd.current = true
          setText(next)
        }
      }
    }),
    []
  )

  // ⌥Space в режиме окна ставит фокус в поле.
  useEffect(() => window.luna.onFocusInput(() => inputRef.current?.focus()), [])

  // Высота по содержимому: сначала одна строка, затем столько, сколько занял текст.
  useLayoutEffect(() => {
    const el = inputRef.current
    if (!el) return
    const style = getComputedStyle(el)
    const lineHeight = parseFloat(style.lineHeight)
    const paddingY = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom)
    el.rows = 1
    const rows = composerRows(el.scrollHeight, lineHeight, paddingY)
    el.rows = rows
    el.style.overflowY = rows >= COMPOSER_MAX_ROWS ? 'auto' : 'hidden'
    if (caretToEnd.current) {
      caretToEnd.current = false
      el.setSelectionRange(text.length, text.length)
    }
  }, [text])

  const send = (): void => {
    if (empty) return
    sentAt.current = performance.now()
    onSubmit(text)
    setText('')
  }

  return (
    <form
      className="composer glass"
      onSubmit={(e) => {
        e.preventDefault()
        send()
      }}
    >
      <textarea
        ref={inputRef}
        className="composer-input"
        rows={1}
        value={text}
        autoFocus={autoFocus}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
          e.preventDefault()
          send()
        }}
        placeholder="Спросите Луну или дайте задачу…"
        aria-label="Сообщение Луне"
      />
      {busy ? (
        <IconButton
          icon="stop"
          label="Остановить"
          className="composer-btn stop"
          onClick={() => {
            if (performance.now() - sentAt.current >= STOP_GUARD_MS) onStop()
          }}
        />
      ) : (
        <IconButton
          type="submit"
          icon="send"
          label="Отправить (Enter)"
          className="composer-btn send"
          disabled={empty}
        />
      )}
    </form>
  )
}
