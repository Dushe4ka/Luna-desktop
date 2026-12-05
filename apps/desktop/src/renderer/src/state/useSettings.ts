import { useCallback, useEffect, useState } from 'react'
import type { SettingsData } from '../../../shared/luna'

export type SettingsPatch = Partial<SettingsData> & { confirmFull?: boolean }

/**
 * Настройки и функция сохранения. Сохранение возвращает настройки после проверки
 * главным процессом — их и показываем. Ошибка сохранения уходит вызывающему.
 */
export function useSettings(): [SettingsData | null, (patch: SettingsPatch) => Promise<void>] {
  const [data, setData] = useState<SettingsData | null>(null)

  useEffect(() => {
    let active = true
    window.luna
      .getSettings()
      .then((next) => {
        if (active) setData((prev) => prev ?? next)
      })
      .catch(() => {
        // Настройки не прочитаны — экран остаётся в ожидании.
      })
    return () => {
      active = false
    }
  }, [])

  const save = useCallback(async (patch: SettingsPatch): Promise<void> => {
    setData(await window.luna.saveSettings(patch))
  }, [])

  return [data, save]
}
