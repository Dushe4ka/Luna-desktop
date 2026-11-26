import { describe, expect, it } from 'vitest'
import { ProviderCache, resolveProviderConfig } from '../../src/main/provider'
import type { ModelProvider } from '../../src/main/agent/types'

const noKey = async (): Promise<string | null> => null

describe('resolveProviderConfig', () => {
  it('Ollama не требует ключа и берёт адрес каталога', async () => {
    const r = await resolveProviderConfig(
      { provider: 'ollama', model: 'qwen3-vl:8b', baseURL: '' },
      {},
      noKey
    )
    expect(r).toEqual({
      ok: true,
      config: {
        provider: 'ollama',
        model: 'qwen3-vl:8b',
        apiKey: 'ollama',
        baseURL: 'http://127.0.0.1:11434/v1'
      }
    })
  })
  it('без ключа для облака — понятная ошибка', async () => {
    const r = await resolveProviderConfig({ provider: 'groq', model: 'm', baseURL: '' }, {}, noKey)
    expect(r).toEqual({ ok: false, error: 'Ключ для «Groq» не найден. Введите его в настройках.' })
  })
  it('без модели — понятная ошибка', async () => {
    const r = await resolveProviderConfig(
      { provider: 'lmstudio', model: '', baseURL: '' },
      {},
      noKey
    )
    expect(r).toEqual({ ok: false, error: 'Укажите модель в настройках.' })
  })
  it('переменные окружения важнее настроек (для разработки)', async () => {
    const r = await resolveProviderConfig(
      { provider: 'openai', model: 'a', baseURL: '' },
      { LUNA_MODEL: 'b', OPENAI_API_KEY: 'sk-env' },
      noKey
    )
    expect(r.ok && r.config.model).toBe('b')
    expect(r.ok && r.config.apiKey).toBe('sk-env')
  })
})

describe('ProviderCache', () => {
  const fake = { id: 'f', model: 'm' } as unknown as ModelProvider
  it('ошибка не запоминается: при появлении ключа следующий вызов работает', async () => {
    const cache = new ProviderCache(() => fake)
    let key: string | null = null
    const getKey = async (): Promise<string | null> => key
    const s = { provider: 'groq', model: 'm', baseURL: '' }
    expect(await cache.get(s, {}, getKey)).toHaveProperty('error')
    key = 'gsk-123456789'
    expect(await cache.get(s, {}, getKey)).toEqual({ provider: fake })
  })
  it('создаёт провайдера один раз для тех же настроек', async () => {
    let created = 0
    const cache = new ProviderCache(() => {
      created++
      return fake
    })
    const s = { provider: 'ollama', model: 'q', baseURL: '' }
    await cache.get(s, {}, noKey)
    await cache.get(s, {}, noKey)
    expect(created).toBe(1)
  })
})
