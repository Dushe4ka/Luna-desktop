import { cloneElement, useId, type ReactElement } from 'react'

/** Свойства, которые Field передаёт полю: связь с подписью и пояснением. */
interface FieldControlProps {
  id?: string
  'aria-describedby'?: string
}

/** Подпись над полем и пояснение под ним. Поле получает id и aria-describedby. */
export function Field({
  label,
  hint,
  children
}: {
  label: string
  hint?: string
  children: ReactElement<FieldControlProps>
}): ReactElement {
  const autoId = useId()
  const controlId = children.props.id ?? autoId
  const hintId = `${controlId}-hint`
  const control = cloneElement(children, {
    id: controlId,
    'aria-describedby': hint ? hintId : children.props['aria-describedby']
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
    </div>
  )
}
