import { describe, expect, it } from 'vitest'
import { HOTKEY_INPUT, HOTKEY_MODE } from '../../src/shared/hotkeys'
import { findProvider } from '../../src/shared/providers'
import {
  HOTKEY_ROWS,
  SETTINGS_CATEGORIES,
  addListItem,
  isAllowlistRule,
  needsAddressField,
  providerLabel
} from '../../src/shared/ui/settings'

describe('SETTINGS_CATEGORIES', () => {
  it('семь категорий спеки по порядку, у каждой одно предложение пояснения', () => {
    expect(SETTINGS_CATEGORIES.map((c) => c.title)).toEqual([
      'Модель и сервер',
      'Поиск',
      'Доступ',
      'Голос',
      'Память и Obsidian',
      'Внешний вид',
      'Горячие клавиши'
    ])
    for (const c of SETTINGS_CATEGORIES) expect(c.lead).toMatch(/^[А-ЯЁ][^.]*\.$/)
    expect(new Set(SETTINGS_CATEGORIES.map((c) => c.id)).size).toBe(7)
  })
})

describe('HOTKEY_ROWS', () => {
  it('показывает те же сочетания, что регистрирует главный процесс', () => {
    expect(HOTKEY_ROWS.map((r) => r.accelerator)).toEqual([HOTKEY_INPUT, HOTKEY_MODE])
    expect(HOTKEY_ROWS.map((r) => `${r.keys} — ${r.action}`)).toEqual([
      '⌥ Space — ввод',
      '⌥ ⇧ Space — значок ⇄ окно'
    ])
  })
})

describe('providerLabel', () => {
  it('непроверенный адрес помечается', () => {
    expect(providerLabel(findProvider('openai')!)).toBe('OpenAI')
    expect(providerLabel(findProvider('groq')!)).toBe('Groq · не проверен')
  })
})

describe('needsAddressField', () => {
  it('свой сервер, свой адрес или явный запрос — поле видно', () => {
    expect(needsAddressField('custom', '', false)).toBe(true)
    expect(needsAddressField('openai', 'https://proxy/v1', false)).toBe(true)
    expect(needsAddressField('openai', '', true)).toBe(true)
    expect(needsAddressField('openai', '', false)).toBe(false)
  })
})

describe('isAllowlistRule', () => {
  it('формат «инструмент:приложение»', () => {
    expect(isAllowlistRule('open_app:Calculator')).toBe(true)
    expect(isAllowlistRule('Calculator')).toBe(false)
    expect(isAllowlistRule('open_app:')).toBe(false)
  })
})

describe('addListItem', () => {
  it('обрезает пробелы, не добавляет пустое и повтор', () => {
    expect(addListItem(['a'], '  b ')).toEqual(['a', 'b'])
    expect(addListItem(['a'], '   ')).toBeNull()
    expect(addListItem(['a'], 'a')).toBeNull()
  })
})
