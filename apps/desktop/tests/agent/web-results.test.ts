import { describe, expect, it } from 'vitest'
import {
  MAX_HITS,
  cleanResultUrl,
  formatHits,
  isBotCheck,
  normalizeHits,
  pageText
} from '../../src/main/agent/web-results'

describe('cleanResultUrl', () => {
  it('раскрывает переадресацию DuckDuckGo', () => {
    const href =
      'https://duckduckgo.com/l/?uddg=https%3A%2F%2Fyandex.ru%2Fpogoda%2Fru%2Fbali&rut=abc'
    expect(cleanResultUrl(href)).toBe('https://yandex.ru/pogoda/ru/bali')
  })

  it('отбрасывает рекламу, служебные ссылки и не-http', () => {
    expect(cleanResultUrl('https://duckduckgo.com/y.js?ad_domain=x')).toBeNull()
    expect(cleanResultUrl('javascript:alert(1)')).toBeNull()
    expect(cleanResultUrl('file:///etc/passwd')).toBeNull()
  })

  it('обычную ссылку оставляет', () => {
    expect(cleanResultUrl('https://www.meteoblue.com/ru/a')).toBe('https://www.meteoblue.com/ru/a')
  })
})

describe('normalizeHits', () => {
  it('чистит пробелы, убирает дубли и пустые заголовки', () => {
    const hits = normalizeHits([
      { title: ' Погода \n Бали ', url: 'https://a.ru/x', snippet: 'тепло  и  влажно' },
      { title: 'Дубль', url: 'https://a.ru/x', snippet: '' },
      { title: '', url: 'https://b.ru', snippet: '' },
      null,
      'мусор'
    ])
    expect(hits).toEqual([
      { title: 'Погода Бали', url: 'https://a.ru/x', snippet: 'тепло и влажно' }
    ])
  })

  it('не больше MAX_HITS результатов и не массив — пусто', () => {
    const many = Array.from({ length: 20 }, (_, i) => ({ title: `t${i}`, url: `https://s${i}.ru` }))
    expect(normalizeHits(many)).toHaveLength(MAX_HITS)
    expect(normalizeHits({})).toEqual([])
  })

  it('formatHits — строка на результат', () => {
    expect(formatHits([{ title: 'T', url: 'https://a.ru', snippet: 'S' }])).toBe(
      '- T: S (https://a.ru)'
    )
  })
})

describe('страница', () => {
  it('pageText убирает пустые строки и обрезает длинный текст', () => {
    const page = { url: 'https://a.ru', title: 'Погода', text: 'Сейчас\n\n\n  +29°  \nветер' }
    expect(pageText(page)).toBe('Погода\nhttps://a.ru\n\nСейчас\n+29°\nветер')
    expect(pageText({ ...page, text: 'x'.repeat(50) }, 10)).toContain('…(обрезано)')
  })

  it('isBotCheck узнаёт проверку «вы не робот»', () => {
    expect(isBotCheck('Unfortunately, bots use DuckDuckGo too. ... anomaly')).toBe(true)
    expect(isBotCheck('Погода на Бали')).toBe(false)
  })
})
