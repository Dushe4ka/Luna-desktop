import { app } from 'electron'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { DEFAULT_OPENAI_MODEL, LEGACY_OPENAI_MODEL, PROVIDERS } from '../shared/providers'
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
  /** Версия файла настроек: по ней однократно переносим старые значения. */
  settingsVersion: number
}

/**
 * 2 — поиск по умолчанию «Браузер» вместо Википедии (06.12.2026).
 * 3 — модель OpenAI по умолчанию gpt-6-luna вместо gpt-4.1-mini (07.12.2026).
 */
export const SETTINGS_VERSION = 3

/** Разумный предел размера окна из файла настроек. */
const MAX_WINDOW_SIZE = 10000

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

export const DEFAULT_SETTINGS: Settings = {
  provider: 'openai',
  model: DEFAULT_OPENAI_MODEL,
  baseURL: '',
  searchProvider: 'browser',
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
  windowBounds: null,
  settingsVersion: SETTINGS_VERSION
}

let filePath = ''
let current: Settings = { ...DEFAULT_SETTINGS }

/**
 * Однократный перенос старых значений; выбор, сделанный после переноса, не трогаем.
 * До версии 2: Википедия была поиском по умолчанию, но это не поиск по интернету — «Браузер».
 * До версии 3: прежняя модель по умолчанию gpt-4.1-mini у OpenAI — gpt-6-luna.
 */
export function migrateSettings(raw: Partial<Settings>): {
  settings: Partial<Settings>
  changed: boolean
} {
  const version = typeof raw.settingsVersion === 'number' ? raw.settingsVersion : 1
  if (version >= SETTINGS_VERSION) return { settings: raw, changed: false }
  const settings: Partial<Settings> = { ...raw, settingsVersion: SETTINGS_VERSION }
  if (version < 2 && raw.searchProvider === 'wikipedia') settings.searchProvider = 'browser'
  const openai = (raw.provider ?? 'openai') === 'openai'
  if (version < 3 && openai && raw.model === LEGACY_OPENAI_MODEL) {
    settings.model = DEFAULT_OPENAI_MODEL
  }
  return { settings, changed: true }
}

export function loadSettings(): Settings {
  filePath = join(app.getPath('userData'), 'settings.json')
  let raw: Partial<Settings>
  try {
    raw = JSON.parse(readFileSync(filePath, 'utf8')) as Partial<Settings>
  } catch {
    current = { ...DEFAULT_SETTINGS }
    return current
  }
  const { settings, changed } = migrateSettings(raw)
  current = sanitize({ ...DEFAULT_SETTINGS, ...settings })
  if (changed) {
    try {
      writeFileSync(filePath, JSON.stringify(current, null, 2), 'utf8')
    } catch {
      // Не записали — перенесём при следующем запуске; работаем с перенесёнными значениями.
    }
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
    windowBounds: sanitizeBounds(input.windowBounds),
    settingsVersion:
      isNum(input.settingsVersion) && input.settingsVersion > 0
        ? Math.floor(input.settingsVersion)
        : SETTINGS_VERSION
  }
}

function sanitizeBounds(b: Settings['windowBounds'] | undefined): Settings['windowBounds'] {
  if (!b || !isNum(b.x) || !isNum(b.y) || !isNum(b.width) || !isNum(b.height)) return null
  if (b.width < 1 || b.height < 1) return null
  const clamp = (v: number): number => Math.min(MAX_WINDOW_SIZE, Math.round(v))
  return { x: Math.round(b.x), y: Math.round(b.y), width: clamp(b.width), height: clamp(b.height) }
}
