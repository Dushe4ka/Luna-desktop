import OpenAI from 'openai'
import { searxngSearch, wikipediaSearch, type SearchOutcome } from '../search'
import { formatHits, pageText } from '../web-results'
import { DEFAULT_OPENAI_MODEL } from '../../../shared/providers'
import type { SearchProviderId } from '../../../shared/types'
import { asData } from './files'
import { fail, invalid, ok, parsed, str } from './args'
import type { ToolContext, ToolDefinition } from './types'

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message.slice(0, 200) : String(error)

/** Встроенный веб-поиск OpenAI (Responses API). Запрос уходит в OpenAI. */
async function openaiSearch(
  query: string,
  model: string,
  getKey: ToolContext['search']['getOpenAIKey']
): Promise<SearchOutcome> {
  const key = await getKey()
  if (!key) return { ok: false, text: 'для поиска OpenAI нужен ключ OpenAI в настройках' }
  try {
    const client = new OpenAI({ apiKey: key })
    const response = await client.responses.create({
      model,
      input: query,
      tools: [{ type: 'web_search' }]
    })
    const sources = new Set<string>()
    for (const item of response.output) {
      if (item.type !== 'message') continue
      for (const part of item.content) {
        if (part.type !== 'output_text') continue
        for (const a of part.annotations)
          if (a.type === 'url_citation') sources.add(`${a.title} — ${a.url}`)
      }
    }
    const list = [...sources].slice(0, 8)
    if (!response.output_text.trim()) return { ok: false, text: 'OpenAI вернул пустой ответ' }
    return {
      ok: true,
      text: asData(
        'Результаты поиска',
        `${response.output_text}${list.length ? `\nИсточники:\n${list.join('\n')}` : ''}`
      )
    }
  } catch (error) {
    return { ok: false, text: `поиск OpenAI не выполнен: ${errorText(error)}` }
  }
}

async function browserSearch(query: string, ctx: ToolContext): Promise<SearchOutcome> {
  try {
    const hits = await ctx.search.browser.search(query)
    if (hits.length === 0) return { ok: false, text: 'браузерный поиск ничего не нашёл' }
    return { ok: true, text: asData('Результаты поиска (DuckDuckGo)', formatHits(hits)) }
  } catch (error) {
    return { ok: false, text: `браузерный поиск не выполнен: ${errorText(error)}` }
  }
}

export const PROVIDER_LABEL: Record<SearchProviderId, string> = {
  browser: 'Браузер',
  openai: 'OpenAI',
  searxng: 'SearXNG',
  wikipedia: 'Википедия'
}

function searchWith(
  provider: SearchProviderId,
  query: string,
  ctx: ToolContext
): Promise<SearchOutcome> {
  const s = ctx.search
  if (provider === 'openai')
    return openaiSearch(query, s.model || DEFAULT_OPENAI_MODEL, s.getOpenAIKey)
  if (provider === 'searxng') return searxngSearch(query, s.searxngURL)
  if (provider === 'wikipedia') return wikipediaSearch(query)
  return browserSearch(query, ctx)
}

/**
 * Поиск выбранным способом; если он не сработал (ошибка, нет ключа, пусто) — запасной
 * браузерный поиск. Если не сработал и он — честно сообщаем обе причины.
 */
export async function runSearch(
  query: string,
  ctx: ToolContext
): Promise<{ ok: boolean; text: string; used: SearchProviderId }> {
  const chosen = ctx.search.provider
  const first = await searchWith(chosen, query, ctx)
  if (first.ok) return { ...first, used: chosen }
  if (chosen === 'browser') {
    return { ok: false, text: `Поиск в интернете не удался: ${first.text}.`, used: chosen }
  }
  const backup = await searchWith('browser', query, ctx)
  if (backup.ok) {
    return {
      ok: true,
      text: `${PROVIDER_LABEL[chosen]}: ${first.text}. Нашла через встроенный браузер.\n${backup.text}`,
      used: 'browser'
    }
  }
  return {
    ok: false,
    text: `Поиск в интернете не удался. ${PROVIDER_LABEL[chosen]}: ${first.text}. Браузер: ${backup.text}.`,
    used: 'browser'
  }
}

const webSearch: ToolDefinition = {
  spec: {
    name: 'web_search',
    description:
      'Поиск в интернете: свежие сведения (погода, новости, цены, расписания, факты). Возвращает список ссылок с краткими описаниями; чтобы получить сами данные, открой лучшую ссылку инструментом read_page.',
    parameters: {
      type: 'object',
      properties: { query: { type: 'string' } },
      required: ['query'],
      additionalProperties: false
    }
  },
  risk: 'read',
  parse: (raw) => (str(raw, 'query') ? parsed(raw) : invalid('Пустой запрос.')),
  describe: (args) => `Искать в интернете: «${str(args, 'query')}»`,
  run: async (args, ctx) => {
    const query = str(args, 'query')
    const result = await runSearch(query, ctx)
    const journal = `web_search (${result.used}): ${query}`
    return result.ok ? ok(result.text, journal) : fail(result.text, journal)
  }
}

function httpUrl(raw: Record<string, unknown>): URL | null {
  try {
    const url = new URL(str(raw, 'url'))
    return url.protocol === 'http:' || url.protocol === 'https:' ? url : null
  } catch {
    return null
  }
}

const readPageTool: ToolDefinition = {
  spec: {
    name: 'read_page',
    description:
      'Открыть страницу во встроенном браузере и прочитать её видимый текст (работает и для сайтов, которые строятся скриптами: прогнозы погоды, новости, магазины). Только чтение.',
    parameters: {
      type: 'object',
      properties: { url: { type: 'string' } },
      required: ['url'],
      additionalProperties: false
    }
  },
  risk: 'read',
  parse: (raw) => (httpUrl(raw) ? parsed(raw) : invalid('Нужен адрес http или https.')),
  describe: (args) => `Прочитать страницу «${str(args, 'url')}»`,
  run: async (args, ctx) => {
    const url = httpUrl(args) as URL
    const journal = `read_page: ${url.host}`
    try {
      const page = await ctx.search.browser.read(url.toString())
      if (!page.text.trim()) return fail('Страница открылась, но текста на ней нет.', journal)
      return ok(asData(`Страница ${url.host}`, pageText(page), Infinity), journal)
    } catch (error) {
      return fail(`Не удалось открыть страницу: ${errorText(error)}`, journal)
    }
  }
}

export const WEB_TOOLS: ToolDefinition[] = [webSearch, readPageTool]
