import { app } from 'electron'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { PROVIDERS } from '../shared/providers'
import {
  ACCESS_LEVELS,
  ASSISTANT_MODES,
  DENSITIES,
  PERSONAS,
  SEARCH_PROVIDERS,
  THEMES,
  VIEW_MODES,
  isOneOf,
  type AccessLevel,
  type AssistantMode,
  type Density,
  type Persona,
  type SearchProviderId,
  type Theme,
  type ViewMode
} from '../shared/types'

/**
 * Настройки Луны (файл settings.json в папке данных приложения).
 * Ключи провайдеров сюда не пишем: они лежат в зашифрованном файле safeStorage.
 */
export interface Settings {
  provider: string
  model: string
  /** Адрес провайдера (нужен для «своего сервера» или своего адреса). Пусто — из каталога. */
  baseURL: string
  /** Поиск в интернете. */
  searchProvider: SearchProviderId
  /** Адрес своего SearXNG. */
  searxngURL: string
  vaultDir: string
  excludedApps: string[]
  mode: AssistantMode
  accessLevel: AccessLevel
  /** Пол Луны: от него зависит род слов о себе и (позже) выбор голосов. */
  persona: Persona
  /** Записи вида "open_app:Calculator" для уровня «по списку». */
  allowlist: string[]
  /** Тема оформления (спека §6–7). */
  theme: Theme
  /** Фон «Созвездия» за лентой чата включён. */
  background: boolean
  /** Плотность звёзд фона. */
  density: Density
  /** Активная беседа (спека §4). null — активной нет. */
  activeConversationId: string | null
  /** Последний режим: значок или полное окно (спека §3). */
  viewMode: ViewMode
  /** Позиция окна значка; null — угол по умолчанию. */
  orbPosition: { x: number; y: number } | null
  /** Границы полного окна; null — размер по умолчанию. */
  windowBounds: { x: number; y: number; width: number; height: number } | null
}

/** Разумный предел размера окна из файла настроек. */
const MAX_WINDOW_SIZE = 10000

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

export const DEFAULT_SETTINGS: Settings = {
  provider: 'openai',
  model: 'gpt-4.1-mini',
  baseURL: '',
  searchProvider: 'wikipedia',
  searxngURL: '',
  vaultDir: join(homedir(), 'Documents', 'Obsidian Vault', 'Память Luna'),
  excludedApps: ['1Password', 'Bitwarden', 'Keychain Access', 'Связка ключей', 'Электронный ключ'],
  mode: 'assist',
  accessLevel: 'ask',
  persona: 'female',
  allowlist: [],
  theme: 'system',
  background: true,
  density: 'medium',
  activeConversationId: null,
  viewMode: 'orb',
  orbPosition: null,
  windowBounds: null
}

let filePath = ''
let current: Settings = { ...DEFAULT_SETTINGS }

export function loadSettings(): Settings {
  filePath = join(app.getPath('userData'), 'settings.json')
  try {
    current = sanitize({
      ...DEFAULT_SETTINGS,
      ...(JSON.parse(readFileSync(filePath, 'utf8')) as Partial<Settings>)
    })
  } catch {
    current = { ...DEFAULT_SETTINGS }
  }
  return current
}

export function getSettings(): Settings {
  return current
}

export function saveSettings(patch: Partial<Settings>): Settings {
  current = sanitize({ ...current, ...patch })
  mkdirSync(dirname(filePath), { recursive: true })
  writeFileSync(filePath, JSON.stringify(current, null, 2), 'utf8')
  return current
}

/** Проверяем значения из интерфейса: лишнего не пропускаем. */
export function sanitize(input: Settings): Settings {
  return {
    provider: PROVIDERS.some((p) => p.id === input.provider)
      ? input.provider
      : DEFAULT_SETTINGS.provider,
    model: String(input.model ?? '')
      .trim()
      .slice(0, 80),
    baseURL: String(input.baseURL ?? '')
      .trim()
      .slice(0, 300),
    searchProvider: isOneOf(SEARCH_PROVIDERS, input.searchProvider)
      ? input.searchProvider
      : DEFAULT_SETTINGS.searchProvider,
    searxngURL: String(input.searxngURL ?? '')
      .trim()
      .slice(0, 300),
    vaultDir:
      String(input.vaultDir ?? '')
        .trim()
        .slice(0, 500) || DEFAULT_SETTINGS.vaultDir,
    excludedApps: (Array.isArray(input.excludedApps) ? input.excludedApps : [])
      .map((a) => String(a).trim().slice(0, 80))
      .filter(Boolean)
      .slice(0, 50),
    mode: isOneOf(ASSISTANT_MODES, input.mode) ? input.mode : DEFAULT_SETTINGS.mode,
    accessLevel: isOneOf(ACCESS_LEVELS, input.accessLevel)
      ? input.accessLevel
      : DEFAULT_SETTINGS.accessLevel,
    persona: isOneOf(PERSONAS, input.persona) ? input.persona : DEFAULT_SETTINGS.persona,
    allowlist: (Array.isArray(input.allowlist) ? input.allowlist : [])
      .map((a) => String(a).trim().slice(0, 120))
      .filter((a) => /^[a-z_]+:.+$/.test(a))
      .slice(0, 100),
    theme: isOneOf(THEMES, input.theme) ? input.theme : DEFAULT_SETTINGS.theme,
    background:
      typeof input.background === 'boolean' ? input.background : DEFAULT_SETTINGS.background,
    density: isOneOf(DENSITIES, input.density) ? input.density : DEFAULT_SETTINGS.density,
    activeConversationId:
      typeof input.activeConversationId === 'string' && input.activeConversationId.trim()
        ? input.activeConversationId.trim().slice(0, 100)
        : null,
    viewMode: isOneOf(VIEW_MODES, input.viewMode) ? input.viewMode : DEFAULT_SETTINGS.viewMode,
    orbPosition:
      input.orbPosition && isNum(input.orbPosition.x) && isNum(input.orbPosition.y)
        ? { x: input.orbPosition.x, y: input.orbPosition.y }
        : null,
    windowBounds: sanitizeBounds(input.windowBounds)
  }
}

function sanitizeBounds(b: Settings['windowBounds'] | undefined): Settings['windowBounds'] {
  if (!b || !isNum(b.x) || !isNum(b.y) || !isNum(b.width) || !isNum(b.height)) return null
  if (b.width < 1 || b.height < 1) return null
  const clamp = (v: number): number => Math.min(MAX_WINDOW_SIZE, Math.round(v))
  return { x: Math.round(b.x), y: Math.round(b.y), width: clamp(b.width), height: clamp(b.height) }
}
