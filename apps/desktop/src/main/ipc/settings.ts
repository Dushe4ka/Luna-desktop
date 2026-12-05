import { ipcMain } from 'electron'
import { resetProvider, syncVault } from '../chat'
import { setExcludedApps } from '../context/screen'
import { journal } from '../journal'
import { getSecret, hasSecret, keyAccount, setSecret } from '../secrets'
import { getSettings, saveSettings, type Settings } from '../settings'
import { update } from '../state'
import { IPC } from '../../shared/luna'
import { findProvider } from '../../shared/providers'

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

async function withKeyFlag(s: Settings): Promise<Settings & { hasKey: boolean }> {
  return { ...s, hasKey: await hasSecret(keyAccount(s.provider)) }
}

async function saveFromUI(input: unknown): Promise<Settings & { hasKey: boolean }> {
  const before = getSettings()
  if (!isRecord(input)) return withKeyFlag(before)
  const { confirmFull, ...patch } = input as Partial<Settings> & { confirmFull?: unknown }
  // Режим и геометрию окон ведёт главный процесс, из интерфейса их не принимаем.
  delete (patch as Partial<Settings>).viewMode
  delete (patch as Partial<Settings>).activeConversationId
  delete (patch as Partial<Settings>).orbPosition
  delete (patch as Partial<Settings>).windowBounds
  // Полный доступ включается только с явным подтверждением (спека §6).
  if (patch.accessLevel === 'full' && before.accessLevel !== 'full' && confirmFull !== true) {
    delete patch.accessLevel
  }
  const next = saveSettings(patch)
  if (next.accessLevel !== before.accessLevel) {
    journal({ kind: 'settings_changed', detail: `уровень доступа: ${next.accessLevel}` })
  }
  // Что-то из настроек влияет на работу сразу.
  setExcludedApps(next.excludedApps)
  if (next.provider !== before.provider || next.model !== before.model) resetProvider()
  update({ mode: next.mode, fullAccess: next.accessLevel === 'full' })
  syncVault()
  return withKeyFlag(next)
}

async function saveProviderKey(providerId: unknown, value: unknown): Promise<boolean> {
  if (typeof providerId !== 'string' || typeof value !== 'string') return false
  const key = value.trim()
  if (!findProvider(providerId)?.needsKey || key.length < 8 || key.length > 500) return false
  const ok = await setSecret(keyAccount(providerId), key)
  if (ok) resetProvider()
  return ok
}

async function testProvider(): Promise<{ ok: boolean; message: string }> {
  const s = getSettings()
  const info = findProvider(s.provider)
  const base = s.baseURL || info?.baseURL || ''
  if (!base) return { ok: false, message: 'Адрес не задан.' }
  const key = info?.needsKey ? ((await getSecret(keyAccount(s.provider))) ?? '') : ''
  try {
    const res = await fetch(`${base.replace(/\/$/, '')}/models`, {
      headers: key ? { Authorization: `Bearer ${key}` } : {},
      signal: AbortSignal.timeout(10000)
    })
    if (res.ok) return { ok: true, message: 'Подключение работает.' }
    return { ok: false, message: `Сервер ответил ${res.status}. Проверьте ключ и адрес.` }
  } catch (error) {
    return {
      ok: false,
      message: `Сервер недоступен: ${error instanceof Error ? error.message.slice(0, 120) : String(error)}`
    }
  }
}

/** Настройки, ключи провайдеров и проверка подключения. */
export function registerSettingsIpc(): void {
  ipcMain.handle(IPC.settingsGet, () => withKeyFlag(getSettings()))
  ipcMain.handle(IPC.settingsSave, (_event, input: unknown) => saveFromUI(input))
  ipcMain.handle(IPC.settingsProviderKey, (_event, providerId: unknown, value: unknown) =>
    saveProviderKey(providerId, value)
  )
  ipcMain.handle(IPC.settingsTest, () => testProvider())
}
