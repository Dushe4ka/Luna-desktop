import { useCallback, useEffect, useState } from 'react'
import type { SettingsData } from '../../../shared/luna'

export type SettingsPatch = Partial<SettingsData> & { confirmFull?: boolean }

export type SaveSettings = (patch: SettingsPatch) => Promise<void>

/**
 * Настройки, функция сохранения и перечитывания. Сохранение возвращает настройки после
 * проверки главным процессом — их и показываем. Ошибка сохранения уходит вызывающему.
 * Перечитывание нужно, когда настройки поменялись в обход saveSettings (ключ в Keychain).
 * Подписка на рассылку главного процесса держит настройки одинаковыми во всех окнах.
 */
export function useSettings(): [SettingsData | null, SaveSettings, () => Promise<void>] {
  const [data, setData] = useState<SettingsData | null>(null)

  useEffect(() => {
    let active = true
    // Сохранение в любом окне приходит сюда же: тема, фон и плотность меняются сразу.
    const off = window.luna.onSettingsChanged((next) => {
      if (active) setData(next)
    })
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
      off()
    }
  }, [])

  const save = useCallback(async (patch: SettingsPatch): Promise<void> => {
    setData(await window.luna.saveSettings(patch))
  }, [])

  const reload = useCallback(async (): Promise<void> => {
    setData(await window.luna.getSettings())
  }, [])

  return [data, save, reload]
}
