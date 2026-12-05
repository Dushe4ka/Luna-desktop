import { useId, type ReactElement } from 'react'
import { Button } from './Button'

/**
 * Карточка подтверждения действия. «Отклонить» получает фокус первой: Enter не разрешает.
 * autoFocus: false — фокус не забирается (например, пока пользователь печатает в поле ввода).
 */
export function ApprovalCard({
  approval,
  onDecide,
  autoFocus = true
}: {
  approval: { id: string; description: string }
  onDecide(id: string, allow: boolean): void
  autoFocus?: boolean
}): ReactElement {
  const textId = useId()
  return (
    <div
      className="approval-card"
      role="alertdialog"
      aria-label="Подтверждение действия"
      aria-describedby={textId}
    >
      <p id={textId} className="approval-card-text">
        Луна хочет: {approval.description}
      </p>
      <div className="approval-card-actions">
        <Button
          variant="secondary"
          autoFocus={autoFocus}
          onClick={() => onDecide(approval.id, false)}
        >
          Отклонить
        </Button>
        <Button variant="primary" onClick={() => onDecide(approval.id, true)}>
          Разрешить
        </Button>
      </div>
    </div>
  )
}
