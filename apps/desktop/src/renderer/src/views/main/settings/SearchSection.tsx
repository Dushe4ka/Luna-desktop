import type { ReactElement } from 'react'
import type { SettingsData } from '../../../../../shared/luna'
import { RadioGroup, TextSetting, type SectionProps } from './controls'
import { useFieldSave } from './useFieldSave'

const SEARCH_OPTIONS: { value: SettingsData['searchProvider']; label: string; hint: string }[] = [
  {
    value: 'browser',
    label: 'Браузер',
    hint: 'Бесплатно, без ключа: DuckDuckGo во встроенном браузере.'
  },
  {
    value: 'openai',
    label: 'Поиск OpenAI (запрос уйдёт в OpenAI)',
    hint: 'Нужен ключ OpenAI.'
  },
  { value: 'searxng', label: 'Свой SearXNG', hint: 'Открытый поисковик на вашем сервере.' },
  {
    value: 'wikipedia',
    label: 'Википедия',
    hint: 'Только статьи энциклопедии: погоды, новостей и цен там нет.'
  }
]

/**
 * Поиск: браузер, OpenAI, свой SearXNG или Википедия.
 * Если выбранный способ не сработал, Луна пробует браузер.
 */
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
