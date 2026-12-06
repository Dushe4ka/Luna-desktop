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

  it('Википедию, выбранную на версии 2, перенос до версии 3 не трогает', () => {
    const { settings } = migrateSettings({ searchProvider: 'wikipedia', settingsVersion: 2 })
    expect(settings.searchProvider).toBe('wikipedia')
    expect(settings.settingsVersion).toBe(SETTINGS_VERSION)
  })

  it('прежняя модель OpenAI по умолчанию становится gpt-6-luna', () => {
    const { settings, changed } = migrateSettings({
      provider: 'openai',
      model: 'gpt-4.1-mini',
      settingsVersion: 2
    })
    expect(changed).toBe(true)
    expect(settings.model).toBe('gpt-6-luna')
  })

  it('другую модель OpenAI и gpt-4.1-mini у другого провайдера не меняем', () => {
    expect(migrateSettings({ provider: 'openai', model: 'gpt-5.4-mini' }).settings.model).toBe(
      'gpt-5.4-mini'
    )
    expect(migrateSettings({ provider: 'openrouter', model: 'gpt-4.1-mini' }).settings.model).toBe(
      'gpt-4.1-mini'
    )
  })

  it('gpt-4.1-mini, выбранную после переноса, не трогаем', () => {
    const raw = { provider: 'openai', model: 'gpt-4.1-mini', settingsVersion: SETTINGS_VERSION }
    expect(migrateSettings(raw).changed).toBe(false)
  })

  it('по умолчанию модель — gpt-6-luna', () => {
    expect(DEFAULT_SETTINGS.model).toBe('gpt-6-luna')
  })
})
