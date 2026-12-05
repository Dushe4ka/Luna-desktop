import { useCallback, useState } from 'react'
import type { SaveSettings, SettingsPatch } from '../../../state/useSettings'

export const SAVE_ERROR = 'Не удалось сохранить. Попробуйте ещё раз.'

/** Сохранение одного поля: ошибка остаётся под этим полем, пока следующее сохранение не пройдёт. */
export function useFieldSave(save: SaveSettings): {
  error: string
  setError: (message: string) => void
  run: (patch: SettingsPatch) => Promise<boolean>
} {
  const [error, setError] = useState('')
  const run = useCallback(
    async (patch: SettingsPatch): Promise<boolean> => {
      try {
        await save(patch)
        setError('')
        return true
      } catch {
        setError(SAVE_ERROR)
        return false
      }
    },
    [save]
  )
  return { error, setError, run }
}
