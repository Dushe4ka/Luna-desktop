/**
 * Разбор результатов веб-поиска и текста страниц из встроенного браузера.
 * Чистые функции без Electron: их проверяют тесты, а окно браузера только добывает сырые данные.
 */

export interface WebHit {
  title: string
  url: string
  snippet: string
}

export interface WebPage {
  url: string
  title: string
  text: string
}

/** Сколько результатов поиска отдаём модели. */
export const MAX_HITS = 6
/** Сколько символов текста страницы отдаём модели. */
export const PAGE_TEXT_LIMIT = 8000

/** Ссылка DuckDuckGo вида /l/?uddg=<адрес> → сам адрес; прочие http(s)-ссылки как есть. */
export function cleanResultUrl(href: string): string | null {
  let url: URL
  try {
    url = new URL(href, 'https://duckduckgo.com')
  } catch {
    return null
  }
  const target = url.hostname.endsWith('duckduckgo.com') ? url.searchParams.get('uddg') : null
  if (target) return cleanResultUrl(target)
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
  if (url.hostname.endsWith('duckduckgo.com')) return null
  return url.toString()
}

const oneLine = (v: unknown, limit: number): string =>
  String(v ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, limit)

/** Сырые объекты со страницы результатов → проверенный список без рекламы и дублей. */
export function normalizeHits(raw: unknown): WebHit[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const hits: WebHit[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const r = item as Record<string, unknown>
    const url = cleanResultUrl(String(r.url ?? ''))
    const title = oneLine(r.title, 200)
    // Рекламные ссылки DuckDuckGo ведут через y.js — их отбрасывает cleanResultUrl.
    if (!url || !title || seen.has(url)) continue
    seen.add(url)
    hits.push({ title, url, snippet: oneLine(r.snippet, 300) })
    if (hits.length >= MAX_HITS) break
  }
  return hits
}

export function formatHits(hits: WebHit[]): string {
  return hits.map((h) => `- ${h.title}: ${h.snippet} (${h.url})`).join('\n')
}

/** Страница проверки «вы не робот» вместо результатов. */
export function isBotCheck(bodyText: string): boolean {
  return /anomaly|unusual traffic|are you a robot|not a robot|captcha|подозрительн/i.test(bodyText)
}

/** Видимый текст страницы: без пустых строк и лишних пробелов, с ограничением длины. */
export function pageText(page: WebPage, limit = PAGE_TEXT_LIMIT): string {
  const text = page.text
    .split('\n')
    .map((line) => line.replace(/[ \t\u00a0]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n')
  const clipped = text.length > limit ? `${text.slice(0, limit)}\n…(обрезано)` : text
  return `${page.title ? `${page.title}\n` : ''}${page.url}\n\n${clipped}`
}
