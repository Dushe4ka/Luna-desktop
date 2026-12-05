import { useEffect, useRef, useState, type KeyboardEvent, type ReactElement } from 'react'
import { Button, IconButton } from './Button'

/**
 * Удаление с подтверждением на месте. Фокус уходит на «Отмена» (безопасный выбор),
 * Esc с любой из двух кнопок отменяет и возвращает фокус на корзину.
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

  return (
    <div
      className="confirm-delete"
      role="group"
      aria-label={`Удалить «${label}»?`}
      onKeyDown={onKeyDown}
    >
      <Button ref={cancelRef} variant="ghost" onClick={cancel}>
        Отмена
      </Button>
      <Button variant="danger" onClick={onConfirm}>
        Удалить
      </Button>
    </div>
  )
}
