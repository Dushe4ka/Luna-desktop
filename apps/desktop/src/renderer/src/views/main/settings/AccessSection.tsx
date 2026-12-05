import { useId, useState, type ReactElement } from 'react'
import type { SettingsData } from '../../../../../shared/luna'
import { addListItem, isAllowlistRule } from '../../../../../shared/ui/settings'
import { Button, IconButton } from '../../../components/Button'
import { Icon } from '../../../components/Icon'
import type { SaveSettings, SettingsPatch } from '../../../state/useSettings'
import { RadioGroup, type SectionProps } from './controls'
import { useFieldSave } from './useFieldSave'

const MODE_OPTIONS: { value: SettingsData['mode']; label: string }[] = [
  { value: 'observe', label: 'Наблюдать (только чтение)' },
  { value: 'assist', label: 'Помогать' }
]

const LEVEL_OPTIONS: { value: SettingsData['accessLevel']; label: string; hint: string }[] = [
  { value: 'ask', label: 'Спрашивать всегда', hint: 'Любое действие ждёт вашего «да».' },
  {
    value: 'safe',
    label: 'Безопасные без вопросов',
    hint: 'Заметки и задачи без вопросов; действия на компьютере — с вопросом.'
  },
  {
    value: 'allowlist',
    label: 'По списку',
    hint: 'Без вопросов только то, что вы добавили в список ниже.'
  },
  {
    value: 'full',
    label: 'Полный доступ',
    hint: 'Ничего не спрашивает, в том числе отправку сообщений и снимки окон, пока вы не отключите.'
  }
]

const CONSENT_TEXT =
  'Я понимаю: при полном доступе Луна ничего не спрашивает. Она открывает приложения, ' +
  'вводит текст, нажимает клавиши, в том числе отправляет сообщения, и отдаёт снимки окон ' +
  'в облачную модель, пока я не отключу это.'

/** Доступ: режим, уровень доступа с согласием на полный, список разрешённых и исключения. */
export function AccessSection({ settings, save }: SectionProps): ReactElement {
  const mode = useFieldSave(save)
  const level = useFieldSave(save)
  const [consentFull, setConsentFull] = useState(false)
  const consentId = useId()
  // Согласие одноразовое: как только полный доступ включён, галочка снимается, и после
  // выключения повторное включение снова требует согласия.
  if (settings.accessLevel === 'full' && consentFull) setConsentFull(false)

  const chooseLevel = (next: SettingsData['accessLevel']): void => {
    if (next === 'full' && settings.accessLevel !== 'full') {
      // Без галочки согласия полный доступ не включаем.
      if (!consentFull) {
        level.setError('Поставьте галочку согласия, чтобы включить полный доступ')
        return
      }
      void level.run({ accessLevel: 'full', confirmFull: true })
      return
    }
    void level.run({ accessLevel: next })
  }

  return (
    <div className="st-fields">
      <RadioGroup
        legend="Режим"
        options={MODE_OPTIONS}
        value={settings.mode}
        onChange={(next) => void mode.run({ mode: next })}
        error={mode.error}
        inline
      />

      <div className="field">
        <RadioGroup
          legend="Уровень доступа"
          options={LEVEL_OPTIONS}
          value={settings.accessLevel}
          onChange={chooseLevel}
          error={level.error}
        />
        {settings.accessLevel === 'full' ? (
          <p className="st-warn" role="status">
            <Icon name="alert" size={16} />
            Полный доступ включён. Значок показывает это постоянно.
          </p>
        ) : (
          <label className="st-consent" htmlFor={consentId}>
            <input
              id={consentId}
              type="checkbox"
              checked={consentFull}
              onChange={(e) => {
                setConsentFull(e.currentTarget.checked)
                if (e.currentTarget.checked) level.setError('')
              }}
            />
            <span>{CONSENT_TEXT}</span>
          </label>
        )}
      </div>

      {settings.accessLevel === 'allowlist' && (
        <ListSetting
          label="Разрешённые без вопросов"
          hint="По одному правилу в строке: инструмент:приложение."
          items={settings.allowlist}
          placeholder="open_app:Calculator"
          removeLabel={(rule) => `Убрать правило ${rule}`}
          invalid={(rule) =>
            isAllowlistRule(rule)
              ? ''
              : 'Нужен вид инструмент:приложение, например open_app:Calculator'
          }
          save={save}
          patch={(allowlist) => ({ allowlist })}
        />
      )}

      <ListSetting
        label="Исключённые приложения"
        hint="Эти приложения Луна не читает и не снимает."
        items={settings.excludedApps}
        placeholder="Название приложения"
        removeLabel={(app) => `Убрать ${app} из исключений`}
        save={save}
        patch={(excludedApps) => ({ excludedApps })}
      />
    </div>
  )
}

/** Список строк: каждая — отдельной строкой с кнопкой удаления, ниже поле добавления. */
function ListSetting({
  label,
  hint,
  items,
  placeholder,
  removeLabel,
  invalid,
  save,
  patch
}: {
  label: string
  hint: string
  items: string[]
  placeholder: string
  removeLabel: (item: string) => string
  /** Текст ошибки для неподходящей строки; пусто — строка подходит. */
  invalid?: (item: string) => string
  save: SaveSettings
  patch: (list: string[]) => SettingsPatch
}): ReactElement {
  const { error, setError, run } = useFieldSave(save)
  const [draft, setDraft] = useState('')
  const inputId = useId()
  const hintId = `${inputId}-hint`
  const errorId = `${inputId}-error`

  const add = (): void => {
    const problem = invalid?.(draft.trim()) ?? ''
    if (problem) {
      setError(problem)
      return
    }
    const next = addListItem(items, draft)
    if (!next) {
      setError('Это уже есть в списке')
      return
    }
    setDraft('')
    void run(patch(next))
  }

  return (
    <div className="field">
      <label className="field-label" htmlFor={inputId}>
        {label}
      </label>
      {items.length > 0 && (
        <ul className="st-list" aria-label={label}>
          {items.map((item) => (
            <li key={item} className="st-list-row">
              <span className="st-list-text">{item}</span>
              <IconButton
                icon="close"
                size={32}
                label={removeLabel(item)}
                onClick={() => void run(patch(items.filter((i) => i !== item)))}
              />
            </li>
          ))}
        </ul>
      )}
      <div className="st-inline">
        <input
          id={inputId}
          value={draft}
          placeholder={placeholder}
          spellCheck={false}
          aria-describedby={error ? `${hintId} ${errorId}` : hintId}
          aria-invalid={error ? true : undefined}
          onChange={(e) => {
            setDraft(e.currentTarget.value)
            if (error) setError('')
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && draft.trim()) add()
          }}
        />
        <Button variant="secondary" onClick={add} disabled={!draft.trim()}>
          Добавить
        </Button>
      </div>
      <span id={hintId} className="field-hint">
        {hint}
      </span>
      {error && (
        <span id={errorId} className="field-error" role="alert">
          {error}
        </span>
      )}
    </div>
  )
}
