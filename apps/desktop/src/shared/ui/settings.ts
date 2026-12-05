import { HOTKEY_INPUT, HOTKEY_MODE } from '../hotkeys'
import type { ProviderInfo } from '../providers'

export type SettingsCategoryId =
  'model' | 'search' | 'access' | 'voice' | 'memory' | 'appearance' | 'hotkeys'

/** Категории настроек (спека §6): заголовок и одно предложение пояснения. */
export const SETTINGS_CATEGORIES: { id: SettingsCategoryId; title: string; lead: string }[] = [
  { id: 'model', title: 'Модель и сервер', lead: 'Какая модель отвечает и где она работает.' },
  { id: 'search', title: 'Поиск', lead: 'Где Луна ищет сведения в интернете.' },
  {
    id: 'access',
    title: 'Доступ',
    lead: 'Что Луна делает сама, а что — после вашего разрешения.'
  },
  { id: 'voice', title: 'Голос', lead: 'Как Луна говорит о себе.' },
  { id: 'memory', title: 'Память и Obsidian', lead: 'Куда Луна записывает копию памяти.' },
  { id: 'appearance', title: 'Внешний вид', lead: 'Тема, фон и плотность звёзд.' },
  { id: 'hotkeys', title: 'Горячие клавиши', lead: 'Сочетания для вызова Луны.' }
]

/** Сочетания для просмотра: accelerator — как его регистрирует главный процесс. */
export const HOTKEY_ROWS: { accelerator: string; keys: string; action: string }[] = [
  { accelerator: HOTKEY_INPUT, keys: '⌥ Space', action: 'ввод' },
  { accelerator: HOTKEY_MODE, keys: '⌥ ⇧ Space', action: 'значок ⇄ окно' }
]

/** Подпись провайдера в списке: непроверенный адрес помечается. */
export const providerLabel = (p: ProviderInfo): string =>
  p.verified ? p.name : `${p.name} · не проверен`

/** Поле адреса нужно своему серверу, при уже заданном адресе или по просьбе пользователя. */
export const needsAddressField = (provider: string, baseURL: string, requested: boolean): boolean =>
  provider === 'custom' || baseURL !== '' || requested

/** Правило списка разрешённых: «инструмент:приложение», например open_app:Calculator. */
export const isAllowlistRule = (rule: string): boolean => /^[a-z_]+:.+$/.test(rule)

/** Новый список с добавленной строкой или null, если строка пустая или уже есть. */
export function addListItem(list: string[], raw: string): string[] | null {
  const item = raw.trim()
  if (!item || list.includes(item)) return null
  return [...list, item]
}
