import { findProvider } from '../shared/providers'
import type { ModelProvider } from './agent/types'

export interface ProviderConfig {
  provider: string
  model: string
  apiKey: string
  baseURL: string
}

export interface ProviderSettings {
  provider: string
  model: string
  baseURL: string
}

export type ResolvedProvider = { ok: true; config: ProviderConfig } | { ok: false; error: string }

/** Настройки интерфейса + переменные окружения (важнее, для разработки) + ключ из хранилища. */
export async function resolveProviderConfig(
  settings: ProviderSettings,
  env: NodeJS.ProcessEnv,
  getKey: (providerId: string) => Promise<string | null>
): Promise<ResolvedProvider> {
  const info = findProvider(env.LUNA_PROVIDER || settings.provider) ?? findProvider('openai')!
  const model = env.LUNA_MODEL || settings.model || info.defaultModel
  const baseURL = env.LUNA_BASE_URL || settings.baseURL || info.baseURL
  if (!model) return { ok: false, error: 'Укажите модель в настройках.' }
  if (!baseURL) return { ok: false, error: 'Укажите адрес сервера в настройках.' }
  let apiKey = info.needsKey
    ? env.LUNA_API_KEY || (info.id === 'openai' ? env.OPENAI_API_KEY || '' : '')
    : 'ollama'
  if (info.needsKey && !apiKey) apiKey = (await getKey(info.id)) ?? ''
  if (info.needsKey && !apiKey)
    return { ok: false, error: `Ключ для «${info.name}» не найден. Введите его в настройках.` }
  return { ok: true, config: { provider: info.id, model, apiKey, baseURL } }
}

/** Кэш провайдера: создаётся заново при смене настроек; ошибки не запоминаются. */
export class ProviderCache {
  private cached: { key: string; provider: ModelProvider } | null = null

  constructor(private readonly create: (config: ProviderConfig) => ModelProvider) {}

  async get(
    settings: ProviderSettings,
    env: NodeJS.ProcessEnv,
    getKey: (id: string) => Promise<string | null>
  ): Promise<{ provider: ModelProvider } | { error: string }> {
    const resolved = await resolveProviderConfig(settings, env, getKey)
    if (!resolved.ok) return { error: resolved.error }
    const key = JSON.stringify(resolved.config)
    if (this.cached?.key !== key) this.cached = { key, provider: this.create(resolved.config) }
    return { provider: this.cached.provider }
  }

  reset(): void {
    this.cached = null
  }
}
