// Общие перечисления для главного процесса, моста и интерфейса. Единственный источник значений.

export const ACCESS_LEVELS = ['ask', 'safe', 'allowlist', 'full'] as const
export type AccessLevel = (typeof ACCESS_LEVELS)[number]

export const ASSISTANT_MODES = ['observe', 'assist'] as const
export type AssistantMode = (typeof ASSISTANT_MODES)[number]

export const TASK_STATUSES = ['active', 'waiting', 'done', 'postponed'] as const
export type TaskStatus = (typeof TASK_STATUSES)[number]

export const MEMORY_LAYERS = ['profile', 'pattern', 'fact'] as const
export type MemoryLayer = (typeof MEMORY_LAYERS)[number]

export const MEMORY_SOURCES = ['explicit', 'proposed'] as const
export type MemorySource = (typeof MEMORY_SOURCES)[number]

export const VIEW_MODES = ['orb', 'window'] as const
export type ViewMode = (typeof VIEW_MODES)[number]

export const PERSONAS = ['female', 'male'] as const
export type Persona = (typeof PERSONAS)[number]

export const SEARCH_PROVIDERS = ['browser', 'openai', 'searxng', 'wikipedia'] as const
export type SearchProviderId = (typeof SEARCH_PROVIDERS)[number]

/** Тема оформления: system — по настройке системы. */
export const THEMES = ['system', 'dark', 'light'] as const
export type Theme = (typeof THEMES)[number]

/** Плотность звёзд фона «Созвездия»: мало, средне, много. */
export const DENSITIES = ['low', 'medium', 'high'] as const
export type Density = (typeof DENSITIES)[number]

/** Проверка, что значение входит в список. Подходит для данных из IPC, файлов и ответов модели. */
export function isOneOf<T extends readonly string[]>(list: T, value: unknown): value is T[number] {
  return typeof value === 'string' && (list as readonly string[]).includes(value)
}
