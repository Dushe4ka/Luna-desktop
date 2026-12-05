import type { ReactElement } from 'react'
import type { SettingsData } from '../../../../../shared/luna'
import { RadioGroup, TextSetting, type SectionProps } from './controls'
import { useFieldSave } from './useFieldSave'

const SEARCH_OPTIONS: { value: SettingsData['searchProvider']; label: string; hint: string }[] = [
  { value: 'wikipedia', label: 'Википедия', hint: 'Бесплатно, без ключа.' },
  { value: 'searxng', label: 'Свой SearXNG', hint: 'Открытый поисковик на вашем сервере.' },
  {
    value: 'openai',
    label: 'Поиск OpenAI (запрос уйдёт в OpenAI)',
    hint: 'Нужен ключ OpenAI.'
  }
]

/** Поиск: Википедия, свой SearXNG с адресом или поиск OpenAI. */
export function SearchSection({ settings, save }: SectionProps): ReactElement {
  const search = useFieldSave(save)
  return (
    <div className="st-fields">
      <RadioGroup
        legend="Источник поиска"
        options={SEARCH_OPTIONS}
        value={settings.searchProvider}
        onChange={(searchProvider) => void search.run({ searchProvider })}
        error={search.error}
      />
      {settings.searchProvider === 'searxng' && (
        <TextSetting
          label="Адрес SearXNG"
          value={settings.searxngURL}
          placeholder="http://127.0.0.1:8888"
          save={(searxngURL) => save({ searxngURL })}
        />
      )}
    </div>
  )
}
