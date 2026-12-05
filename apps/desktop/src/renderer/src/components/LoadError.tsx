import type { ReactElement } from 'react'
import { Button, IconButton } from './Button'
import { Icon } from './Icon'

/**
 * Данные не загрузились: пояснение и «Повторить». compact — для свёрнутой боковой панели:
 * только кнопка-иконка с подписью для чтения с экрана.
 */
export function LoadError({
  text = 'Не удалось загрузить',
  onRetry,
  compact
}: {
  text?: string
  onRetry(): void
  compact?: boolean
}): ReactElement {
  if (compact) {
    return (
      <div className="load-error compact" role="alert">
        <IconButton icon="alert" label={`${text}. Повторить`} onClick={onRetry} />
      </div>
    )
  }
  return (
    <div className="load-error" role="alert">
      <span className="load-error-text">
        <Icon name="alert" size={16} />
        {text}
      </span>
      <Button variant="secondary" onClick={onRetry}>
        Повторить
      </Button>
    </div>
  )
}
