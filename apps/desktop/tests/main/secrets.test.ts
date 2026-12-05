import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { migrateAccounts, SecretStore, type Cipher } from '../../src/main/secrets/store'

/** Тестовый шифр: обратимый, но меняет байты, чтобы в файле не было открытого текста. */
const cipher: Cipher = {
  available: () => true,
  encrypt: (s) => Buffer.from(Buffer.from(s, 'utf8').map((b) => b ^ 0x5a)),
  decrypt: (b) => Buffer.from(b.map((x) => x ^ 0x5a)).toString('utf8')
}

let dir = ''
beforeEach(() => (dir = mkdtempSync(join(tmpdir(), 'luna-secrets-'))))
afterEach(() => rmSync(dir, { recursive: true, force: true }))

describe('SecretStore', () => {
  it('сохраняет и читает ключ, в файле нет открытого текста', () => {
    const file = join(dir, 'secrets.json')
    const s = new SecretStore(file, cipher)
    expect(s.set('openai', 'sk-test-123')).toBe(true)
    expect(new SecretStore(file, cipher).get('openai')).toBe('sk-test-123')
    expect(readFileSync(file, 'utf8')).not.toContain('sk-test-123')
  })
  it('без шифрования не сохраняет', () => {
    const s = new SecretStore(join(dir, 's.json'), { ...cipher, available: () => false })
    expect(s.set('openai', 'sk-x')).toBe(false)
    expect(s.get('openai')).toBeNull()
  })
  it('удаление и проверка наличия', () => {
    const s = new SecretStore(join(dir, 's.json'), cipher)
    s.set('provider-groq', 'gsk-1')
    expect(s.has('provider-groq')).toBe(true)
    s.delete('provider-groq')
    expect(s.has('provider-groq')).toBe(false)
  })
})

describe('migrateAccounts', () => {
  it('после успешной записи и чтения удаляет старую запись', async () => {
    const s = new SecretStore(join(dir, 's.json'), cipher)
    const deleted: string[] = []
    const moved = await migrateAccounts(
      s,
      ['openai', 'provider-groq'],
      async (a) => (a === 'openai' ? 'sk-old-key' : null),
      async (a) => void deleted.push(a)
    )
    expect(moved).toBe(1)
    expect(s.get('openai')).toBe('sk-old-key')
    expect(deleted).toEqual(['openai'])
  })
  it('если запись не удалась (шифр недоступен), старая запись остаётся', async () => {
    const s = new SecretStore(join(dir, 's.json'), { ...cipher, available: () => false })
    const deleted: string[] = []
    const moved = await migrateAccounts(
      s,
      ['openai'],
      async () => 'sk-old-key',
      async (a) => void deleted.push(a)
    )
    expect(moved).toBe(0)
    expect(deleted).toEqual([])
  })
  it('если чтение не совпало с записанным, старая запись остаётся', async () => {
    const broken: Cipher = { ...cipher, decrypt: () => 'другое' }
    const s = new SecretStore(join(dir, 's.json'), broken)
    const deleted: string[] = []
    const moved = await migrateAccounts(
      s,
      ['openai'],
      async () => 'sk-old-key',
      async (a) => void deleted.push(a)
    )
    expect(moved).toBe(0)
    expect(deleted).toEqual([])
  })
  it('исключение при шифровании пропускает аккаунт, остальные переносятся', async () => {
    const flaky: Cipher = {
      ...cipher,
      encrypt: (s) => {
        if (s === 'sk-bad') throw new Error('boom')
        return cipher.encrypt(s)
      }
    }
    const s = new SecretStore(join(dir, 's.json'), flaky)
    const deleted: string[] = []
    const moved = await migrateAccounts(
      s,
      ['a', 'b'],
      async (a) => (a === 'a' ? 'sk-bad' : 'sk-good'),
      async (a) => void deleted.push(a)
    )
    expect(moved).toBe(1)
    expect(deleted).toEqual(['b'])
    expect(s.get('b')).toBe('sk-good')
  })
  it('уже перенесённый ключ не трогает', async () => {
    const s = new SecretStore(join(dir, 's.json'), cipher)
    s.set('openai', 'sk-new')
    let reads = 0
    await migrateAccounts(
      s,
      ['openai'],
      async () => (reads++, 'sk-old'),
      async () => {}
    )
    expect(reads).toBe(0)
    expect(s.get('openai')).toBe('sk-new')
  })
})
