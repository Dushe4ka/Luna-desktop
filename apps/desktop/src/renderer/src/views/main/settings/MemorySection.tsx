import type { ReactElement } from 'react'
import { TextSetting, type SectionProps } from './controls'

/** Память и Obsidian: папка, куда пишется зеркало памяти. */
export function MemorySection({ settings, save }: SectionProps): ReactElement {
  return (
    <div className="st-fields">
      <TextSetting
        label="Папка зеркала"
        hint="Путь к папке в хранилище Obsidian."
        value={settings.vaultDir}
        trim={false}
        save={(vaultDir) => save({ vaultDir })}
      />
    </div>
  )
}
