import {
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type ReactElement
} from 'react'
import { Button, IconButton } from './Button'

/**
 * Куда перенести фокус, когда строка исчезнет: корзина соседней строки списка,
 * иначе заголовок раздела. Иначе фокус терялся бы на body.
 */
function focusAfterRemoval(from: HTMLElement | null): void {
  const row = from?.closest('li')
  const neighbour = row?.nextElementSibling ?? row?.previousElementSibling
  const target =
    neighbour?.querySelector<HTMLElement>('[data-trash]') ??
    document.getElementById('mv-section-title')
  target?.focus()
}

/**
 * Удаление с подтверждением на месте. Фокус уходит на «Отмена» (безопасный выбор),
 * Esc с любой из двух кнопок отменяет и возвращает фокус на корзину; клик мимо — отменяет.
 */
export function ConfirmDelete({
  label,
  onConfirm
}: {
  /** Что удаляется: для подписи корзины и чтения с экрана. */
  label: string
  onConfirm(): void
}): ReactElement {
  const [confirming, setConfirming] = useState(false)
  const trashRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const restoreFocus = useRef(false)
  const groupRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (confirming) cancelRef.current?.focus()
    else if (restoreFocus.current) {
      restoreFocus.current = false
      trashRef.current?.focus()
    }
  }, [confirming])

  const cancel = (): void => {
    restoreFocus.current = true
    setConfirming(false)
  }

  if (!confirming) {
    return (
      <IconButton
        ref={trashRef}
        icon="trash"
        size={32}
        label={`Удалить: ${label}`}
        data-trash=""
        onClick={() => setConfirming(true)}
      />
    )
  }

  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.key !== 'Escape') return
    e.preventDefault()
    e.stopPropagation()
    cancel()
  }

  // Фокус ушёл за пределы двух кнопок (клик мимо, Tab дальше) — подтверждение снимается.
  const onBlur = (e: FocusEvent<HTMLDivElement>): void => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setConfirming(false)
  }

  const confirm = (): void => {
    focusAfterRemoval(groupRef.current)
    onConfirm()
  }

  return (
    <div
      ref={groupRef}
      className="confirm-delete"
      role="group"
      aria-label={`Удалить «${label}»?`}
      onKeyDown={onKeyDown}
      onBlur={onBlur}
    >
      <Button ref={cancelRef} variant="ghost" onClick={cancel}>
        Отмена
      </Button>
      <Button variant="danger" onClick={confirm}>
        Удалить
      </Button>
    </div>
  )
}
