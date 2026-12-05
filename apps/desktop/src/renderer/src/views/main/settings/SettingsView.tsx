import { useState, type ComponentType, type ReactElement } from 'react'
import type { LunaSnapshot, SettingsData } from '../../../../../shared/luna'
import { SETTINGS_CATEGORIES, type SettingsCategoryId } from '../../../../../shared/ui/settings'
import type { SaveSettings } from '../../../state/useSettings'
import { AccessSection } from './AccessSection'
import { AppearanceSection } from './AppearanceSection'
import type { SectionProps } from './controls'
import { HotkeysSection } from './HotkeysSection'
import { MemorySection } from './MemorySection'
import { ModelSection } from './ModelSection'
import { SearchSection } from './SearchSection'
import { VoiceSection } from './VoiceSection'

const SECTIONS: Record<SettingsCategoryId, ComponentType<SectionProps>> = {
  model: ModelSection,
  search: SearchSection,
  access: AccessSection,
  voice: VoiceSection,
  memory: MemorySection,
  appearance: AppearanceSection,
  hotkeys: HotkeysSection
}

/**
 * Раздел «Настройки»: категории слева, содержимое справа. Каждое поле сохраняется сразу,
 * без общей кнопки; настройки приходят из полного окна, чтобы тема менялась без задержки.
 */
export function SettingsView({
  settings,
  save,
  reload,
  snapshot
}: {
  settings: SettingsData | null
  save: SaveSettings
  reload: () => Promise<void>
  snapshot: LunaSnapshot | null
}): ReactElement {
  const [categoryId, setCategoryId] = useState<SettingsCategoryId>('model')
  const category = SETTINGS_CATEGORIES.find((c) => c.id === categoryId) ?? SETTINGS_CATEGORIES[0]
  const Section = SECTIONS[category.id]

  return (
    <section className="mv-section st-view" aria-labelledby="mv-section-title">
      <h1 id="mv-section-title" className="mv-section-title">
        Настройки
      </h1>
      <div className="st-layout">
        <nav className="st-nav" aria-label="Категории настроек">
          {SETTINGS_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              className="st-nav-item"
              aria-current={c.id === category.id ? 'true' : undefined}
              onClick={() => setCategoryId(c.id)}
            >
              {c.title}
            </button>
          ))}
        </nav>
        <section className="st-panel" aria-labelledby="st-category-title">
          <h2 id="st-category-title" className="st-title">
            {category.title}
          </h2>
          <p className="st-lead">{category.lead}</p>
          {settings ? (
            <Section
              key={category.id}
              settings={settings}
              save={save}
              reload={reload}
              snapshot={snapshot}
            />
          ) : (
            <p className="field-hint">Загружаю настройки…</p>
          )}
        </section>
      </div>
    </section>
  )
}
