import { useId, useRef, useState, type ReactElement } from 'react'
import type { LunaSnapshot, SettingsData } from '../../../../../shared/luna'
import { Field } from '../../../components/Field'
import type { SaveSettings } from '../../../state/useSettings'
import { SAVE_ERROR } from './useFieldSave'

/** Что получает каждая категория настроек. */
export interface SectionProps {
  settings: SettingsData
  save: SaveSettings
  reload: () => Promise<void>
  snapshot: LunaSnapshot | null
}

/**
 * Текстовая настройка: сохраняется при уходе с поля или по Enter, а не на каждую букву.
 * Черновик сбрасывается на сохранённое значение, когда оно меняется; поле не пересоздаётся,
 * поэтому фокус после Enter остаётся в нём.
 */
export function TextSetting({
  label,
  hint,
  value,
  placeholder,
  trim = true,
  save
}: {
  label: string
  hint?: string
  value: string
  placeholder?: string
  /** Обрезать пробелы по краям перед сохранением. */
  trim?: boolean
  save: (value: string) => Promise<void>
}): ReactElement {
  const [error, setError] = useState('')
  const [draft, setDraft] = useState(value)
  const [saved, setSaved] = useState(value)
  if (saved !== value) {
    setSaved(value)
    setDraft(value)
  }
  // Enter и следующий за ним уход с поля не должны сохранять одно и то же дважды.
  const pending = useRef<string | null>(null)
  const commit = (raw: string): void => {
    const next = trim ? raw.trim() : raw
    if (next === value || next === pending.current) return
    pending.current = next
    save(next)
      .then(() => setError(''))
      .catch(() => setError(SAVE_ERROR))
      .finally(() => {
        pending.current = null
      })
  }
  return (
    <Field label={label} hint={hint} error={error}>
      <input
        value={draft}
        placeholder={placeholder}
        spellCheck={false}
        onChange={(e) => setDraft(e.currentTarget.value)}
        onBlur={(e) => commit(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit(e.currentTarget.value)
        }}
      />
    </Field>
  )
}

export interface RadioOption<T extends string> {
  value: T
  label: string
  hint?: string
}

/** Группа переключателей с подписью-легендой и ошибкой под группой. */
export function RadioGroup<T extends string>({
  legend,
  hint,
  options,
  value,
  onChange,
  disabled,
  error,
  inline
}: {
  legend: string
  hint?: string
  options: RadioOption<T>[]
  value: T
  onChange: (value: T) => void
  disabled?: boolean
  error?: string
  /** В строку (короткие варианты) или столбцом (варианты с пояснением). */
  inline?: boolean
}): ReactElement {
  const name = useId()
  const hintId = `${name}-hint`
  const errorId = `${name}-error`
  const described = [hint && hintId, error && errorId].filter(Boolean).join(' ')
  return (
    <fieldset className="st-group" disabled={disabled} aria-describedby={described || undefined}>
      <legend className="field-label">{legend}</legend>
      <div className={inline ? 'st-radios st-radios-inline' : 'st-radios'}>
        {options.map((o) => (
          <label key={o.value} className="st-radio">
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              aria-invalid={error ? true : undefined}
              onChange={() => onChange(o.value)}
            />
            <span className="st-radio-text">
              <span>{o.label}</span>
              {o.hint && <span className="field-hint">{o.hint}</span>}
            </span>
          </label>
        ))}
      </div>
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
    </fieldset>
  )
}

/** Переключатель «вкл/выкл» — флажок с ролью switch. */
export function Switch({
  label,
  hint,
  checked,
  onChange,
  error
}: {
  label: string
  hint?: string
  checked: boolean
  onChange: (checked: boolean) => void
  error?: string
}): ReactElement {
  const id = useId()
  const described = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ')
  return (
    <div className="field">
      <label className="st-switch">
        <input
          type="checkbox"
          role="switch"
          checked={checked}
          aria-describedby={described || undefined}
          onChange={(e) => onChange(e.currentTarget.checked)}
        />
        <span className="st-switch-track" aria-hidden="true" />
        <span>{label}</span>
      </label>
      {hint && (
        <span id={`${id}-hint`} className="field-hint">
          {hint}
        </span>
      )}
      {error && (
        <span id={`${id}-error`} className="field-error" role="alert">
          {error}
        </span>
      )}
    </div>
  )
}
