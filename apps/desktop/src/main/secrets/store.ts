import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

/** Шифр ключей. В приложении — safeStorage Electron (ключ шифрования хранится в Keychain). */
export interface Cipher {
  encrypt(plain: string): Buffer
  decrypt(data: Buffer): string
  available(): boolean
}

/** Ключи провайдеров в зашифрованном файле. Открытый текст на диск не пишется. */
export class SecretStore {
  constructor(
    private readonly file: string,
    private readonly cipher: Cipher
  ) {}

  get(account: string): string | null {
    const data = this.read()[account]
    if (!data || !this.cipher.available()) return null
    try {
      return this.cipher.decrypt(Buffer.from(data, 'base64'))
    } catch {
      return null
    }
  }

  set(account: string, value: string): boolean {
    if (!this.cipher.available()) return false
    const all = this.read()
    all[account] = this.cipher.encrypt(value).toString('base64')
    this.write(all)
    return true
  }

  delete(account: string): void {
    const all = this.read()
    delete all[account]
    this.write(all)
  }

  has(account: string): boolean {
    return this.get(account) !== null
  }

  private read(): Record<string, string> {
    if (!existsSync(this.file)) return {}
    try {
      return JSON.parse(readFileSync(this.file, 'utf8')) as Record<string, string>
    } catch {
      return {}
    }
  }

  private write(all: Record<string, string>): void {
    mkdirSync(dirname(this.file), { recursive: true })
    writeFileSync(this.file, JSON.stringify(all, null, 2), { encoding: 'utf8', mode: 0o600 })
  }
}

/**
 * Переносит ключи из старого хранилища в SecretStore. Старую запись удаляем только
 * после того, как значение прочитано обратно из нового хранилища и совпало.
 */
export async function migrateAccounts(
  store: SecretStore,
  accounts: string[],
  readLegacy: (account: string) => Promise<string | null>,
  deleteLegacy: (account: string) => Promise<void>
): Promise<number> {
  let moved = 0
  for (const account of accounts) {
    try {
      if (store.has(account)) continue
      const value = await readLegacy(account)
      if (value && store.set(account, value) && store.get(account) === value) {
        await deleteLegacy(account)
        moved++
      }
    } catch {
      // Ошибку не логируем (в ней может оказаться значение); аккаунт пропускаем, старая запись остаётся.
    }
  }
  return moved
}
