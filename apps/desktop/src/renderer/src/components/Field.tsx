import { cloneElement, useId, type ReactElement } from 'react'

/** Свойства, которые Field передаёт полю: связь с подписью, пояснением и ошибкой. */
interface FieldControlProps {
  id?: string
  'aria-describedby'?: string
  'aria-invalid'?: boolean
}

/** Подпись над полем, пояснение и ошибка под ним. Поле получает id и aria-describedby. */
export function Field({
  label,
  hint,
  error,
  children
}: {
  label: string
  hint?: string
  /** Текст ошибки под полем; пусто — ошибки нет. */
  error?: string
  children: ReactElement<FieldControlProps>
}): ReactElement {
  const autoId = useId()
  const controlId = children.props.id ?? autoId
  const hintId = `${controlId}-hint`
  const errorId = `${controlId}-error`
  const described = [children.props['aria-describedby'], hint && hintId, error && errorId]
    .filter(Boolean)
    .join(' ')
  const control = cloneElement(children, {
    id: controlId,
    'aria-describedby': described || undefined,
    'aria-invalid': error ? true : children.props['aria-invalid']
  })
  return (
    <div className="field">
      <label className="field-label" htmlFor={controlId}>
        {label}
      </label>
      {control}
      {hint && (
        <span id={hintId} className="field-hint">
          {hint}
        </span>
      )}
      {error && (
        <span id={errorId} className="field-error" role="alert">
          {error}
        </span>
      )}
    </div>
  )
}
