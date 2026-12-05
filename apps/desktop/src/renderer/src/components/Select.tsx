import type { ReactElement, Ref } from 'react'
import { Field } from './Field'

export interface SelectProps<T extends string> {
  value: T
  options: { value: T; label: string }[]
  onChange(value: T): void
  /** Видимая подпись над списком. Без неё список кладут в Field или передают aria-label. */
  label?: string
  /** Имя для чтения с экрана, когда видимой подписи нет. */
  'aria-label'?: string
  id?: string
  disabled?: boolean
  'aria-describedby'?: string
  ref?: Ref<HTMLSelectElement>
}

/** Выпадающий список со строгим типом значения: onChange получает только значение из options. */
export function Select<T extends string>({
  value,
  options,
  onChange,
  label,
  ...rest
}: SelectProps<T>): ReactElement {
  const select = (
    <select
      {...rest}
      className="select"
      value={value}
      onChange={(e) => {
        const next = options.find((o) => o.value === e.target.value)
        if (next) onChange(next.value)
      }}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
  return label ? <Field label={label}>{select}</Field> : select
}
