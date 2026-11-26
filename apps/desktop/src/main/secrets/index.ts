import { app, safeStorage } from 'electron'
import { execFile } from 'node:child_process'
import { join } from 'node:path'
import { migrateAccounts, SecretStore } from './store'

/** Имя записи в старом хранилище (macOS Keychain через утилиту security). */
const LEGACY_SERVICE = 'luna-desktop'
let store: SecretStore | null = null

/** safeStorage доступен только после app ready, поэтому хранилище создаётся лениво. */
function secrets(): SecretStore {
  if (!store) {
    store = new SecretStore(join(app.getPath('userData'), 'secrets.json'), {
      available: () => safeStorage.isEncryptionAvailable(),
      encrypt: (plain) => safeStorage.encryptString(plain),
      decrypt: (data) => safeStorage.decryptString(data)
    })
  }
  return store
}

/** Имя записи для ключа провайдера. У OpenAI сохраняем прежнее имя. */
export function keyAccount(providerId: string): string {
  return providerId === 'openai' ? 'openai' : `provider-${providerId}`
}

export async function getSecret(account: string): Promise<string | null> {
  return secrets().get(account)
}

export async function setSecret(account: string, value: string): Promise<boolean> {
  return secrets().set(account, value)
}

export async function hasSecret(account: string): Promise<boolean> {
  return secrets().has(account)
}

/** Читает старую запись Keychain. Значение не логируется. */
function readLegacy(account: string): Promise<string | null> {
  return new Promise((resolve) => {
    execFile(
      'security',
      ['find-generic-password', '-s', LEGACY_SERVICE, '-a', account, '-w'],
      (error, stdout) => resolve(error ? null : stdout.trim() || null)
    )
  })
}

function deleteLegacy(account: string): Promise<void> {
  return new Promise((resolve) => {
    execFile('security', ['delete-generic-password', '-s', LEGACY_SERVICE, '-a', account], () =>
      resolve()
    )
  })
}

/** Однократный перенос ключей из старого Keychain в safeStorage. Вызывать после app ready. */
export function migrateLegacySecrets(accounts: string[]): Promise<number> {
  return migrateAccounts(secrets(), accounts, readLegacy, deleteLegacy)
}
