import type { ReactElement } from 'react'
import type { SettingsData } from '../../../../../shared/luna'
import { RadioGroup, type SectionProps } from './controls'
import { useFieldSave } from './useFieldSave'

const PERSONA_OPTIONS: { value: SettingsData['persona']; label: string }[] = [
  { value: 'female', label: 'Женский' },
  { value: 'male', label: 'Мужской' }
]

/** Голос: пол Луны. Сам голос выберем в следующей версии. */
export function VoiceSection({ settings, save }: SectionProps): ReactElement {
  const persona = useFieldSave(save)
  return (
    <div className="st-fields">
      <RadioGroup
        legend="Пол Луны"
        hint="Выбор голоса появится в следующей версии."
        options={PERSONA_OPTIONS}
        value={settings.persona}
        onChange={(next) => void persona.run({ persona: next })}
        error={persona.error}
        inline
      />
    </div>
  )
}
