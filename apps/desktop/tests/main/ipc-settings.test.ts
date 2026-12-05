import { beforeEach, describe, expect, it, vi } from 'vitest'
import { IPC } from '../../src/shared/luna'

// Каналы настроек без Electron: обработчики ipcMain собираем в словарь, окна — заглушка.
const handlers = vi.hoisted(() => new Map<string, (...args: unknown[]) => unknown>())
vi.mock('electron', () => ({
  ipcMain: {
    handle: (channel: string, fn: (...args: unknown[]) => unknown) => handlers.set(channel, fn)
  }
}))
const broadcast = vi.fn()
vi.mock('../../src/main/windows', () => ({
  broadcast: (...args: unknown[]) => broadcast(...args)
}))
vi.mock('../../src/main/chat', () => ({ resetProvider: vi.fn(), syncVault: vi.fn() }))
vi.mock('../../src/main/context/screen', () => ({ setExcludedApps: vi.fn() }))
vi.mock('../../src/main/journal', () => ({ journal: vi.fn() }))
vi.mock('../../src/main/state', () => ({ update: vi.fn() }))
const settings = vi.hoisted(() => ({
  provider: 'openai',
  model: 'm',
  mode: 'assist',
  accessLevel: 'ask',
  excludedApps: [] as string[],
  theme: 'dark'
}))
vi.mock('../../src/main/settings', () => ({
  getSettings: () => settings,
  saveSettings: (patch: Partial<typeof settings>) => Object.assign(settings, patch)
}))
const hasSecret = vi.fn()
const setSecret = vi.fn()
vi.mock('../../src/main/secrets', () => ({
  getSecret: vi.fn(async () => null),
  hasSecret: (...args: unknown[]) => hasSecret(...args),
  setSecret: (...args: unknown[]) => setSecret(...args),
  keyAccount: (id: string) => id
}))

const { registerSettingsIpc } = await import('../../src/main/ipc/settings')
registerSettingsIpc()

const call = (channel: string, ...args: unknown[]): unknown =>
  handlers.get(channel)!({} as unknown, ...args)

describe('IPC настроек', () => {
  beforeEach(() => {
    broadcast.mockReset()
    hasSecret.mockReset()
    hasSecret.mockResolvedValue(true)
    setSecret.mockReset()
    setSecret.mockResolvedValue(true)
  })

  it('сохранение рассылает новые настройки всем окнам', async () => {
    const saved = await call(IPC.settingsSave, { theme: 'light' })
    expect(saved).toMatchObject({ theme: 'light', hasKey: true })
    expect(broadcast).toHaveBeenCalledWith(IPC.settingsChanged, saved)
  })

  it('сохранённый ключ рассылает признак «ключ есть»', async () => {
    await expect(call(IPC.settingsProviderKey, 'openai', 'sk-1234567890')).resolves.toBe(true)
    expect(broadcast).toHaveBeenCalledWith(
      IPC.settingsChanged,
      expect.objectContaining({ hasKey: true })
    )
  })

  it('сбой рассылки после сохранения ключа не выдаётся за неудачу', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    hasSecret.mockRejectedValue(new Error('keychain locked'))
    await expect(call(IPC.settingsProviderKey, 'openai', 'sk-1234567890')).resolves.toBe(true)
    expect(warn).toHaveBeenCalled()
    warn.mockRestore()
  })
})
