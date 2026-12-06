import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ app: { getPath: () => '/tmp' } }))

import { DEFAULT_SETTINGS, SETTINGS_VERSION, migrateSettings } from '../../src/main/settings'

describe('migrateSettings', () => {
  it('старая Википедия по умолчанию становится браузером', () => {
    const { settings, changed } = migrateSettings({ searchProvider: 'wikipedia' })
    expect(changed).toBe(true)
    expect(settings.searchProvider).toBe('browser')
    expect(settings.settingsVersion).toBe(SETTINGS_VERSION)
  })

  it('другой выбор поиска в старом файле не меняется', () => {
    expect(migrateSettings({ searchProvider: 'openai' }).settings.searchProvider).toBe('openai')
  })

  it('Википедию, выбранную после переноса, не трогаем', () => {
    const raw = { searchProvider: 'wikipedia' as const, settingsVersion: SETTINGS_VERSION }
    expect(migrateSettings(raw)).toEqual({ settings: raw, changed: false })
  })

  it('по умолчанию поиск — браузер', () => {
    expect(DEFAULT_SETTINGS.searchProvider).toBe('browser')
  })
})
