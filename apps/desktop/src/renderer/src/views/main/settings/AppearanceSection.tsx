import type { ReactElement } from 'react'
import type { SettingsData } from '../../../../../shared/luna'
import { RadioGroup, Switch, type SectionProps } from './controls'
import { useFieldSave } from './useFieldSave'

const THEME_OPTIONS: { value: SettingsData['theme']; label: string }[] = [
  { value: 'system', label: 'Системная' },
  { value: 'dark', label: 'Тёмная' },
  { value: 'light', label: 'Светлая' }
]

const DENSITY_OPTIONS: { value: SettingsData['density']; label: string }[] = [
  { value: 'low', label: 'Мало' },
  { value: 'medium', label: 'Средне' },
  { value: 'high', label: 'Много' }
]

/** Внешний вид: тема, фон «Созвездия» и плотность звёзд. */
export function AppearanceSection({ settings, save }: SectionProps): ReactElement {
  const theme = useFieldSave(save)
  const background = useFieldSave(save)
  const density = useFieldSave(save)
  return (
    <div className="st-fields">
      <RadioGroup
        legend="Тема"
        options={THEME_OPTIONS}
        value={settings.theme}
        onChange={(next) => void theme.run({ theme: next })}
        error={theme.error}
        inline
      />
      <Switch
        label="Фон «Созвездие»"
        checked={settings.background}
        onChange={(next) => void background.run({ background: next })}
        error={background.error}
      />
      <RadioGroup
        legend="Плотность звёзд"
        hint={settings.background ? undefined : 'Доступна, когда фон включён.'}
        options={DENSITY_OPTIONS}
        value={settings.density}
        onChange={(next) => void density.run({ density: next })}
        disabled={!settings.background}
        error={density.error}
        inline
      />
    </div>
  )
}
