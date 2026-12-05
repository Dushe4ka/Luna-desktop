import OpenAI from 'openai'
import { searxngSearch, wikipediaSearch } from '../search'
import { asData } from './files'
import { fail, invalid, ok, parsed, str } from './args'
import type { ToolContext, ToolDefinition } from './types'

/** Встроенный веб-поиск OpenAI (Responses API). Запрос уходит в OpenAI. */
async function openaiSearch(
  query: string,
  model: string,
  getKey: ToolContext['search']['getOpenAIKey']
): Promise<string> {
  const key = await getKey()
  if (!key) return 'Для поиска OpenAI нужен ключ OpenAI в настройках.'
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
  return asData(
    'Результаты поиска',
    `${response.output_text}${list.length ? `\nИсточники:\n${list.join('\n')}` : ''}`
  )
}

const PROVIDER_NOTE: Record<ToolContext['search']['provider'], string> = {
  wikipedia: 'в Википедии',
  searxng: 'через ваш SearXNG',
  openai: 'через OpenAI (запрос уйдёт в OpenAI)'
}

const webSearch: ToolDefinition = {
  spec: {
    name: 'web_search',
    description:
      'Поиск в интернете: актуальные сведения с источниками. Используй для новостей, цен, фактов, которых может не быть в памяти модели.',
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
    const journal = `web_search (${ctx.search.provider}): ${query}`
    try {
      const text =
        ctx.search.provider === 'openai'
          ? await openaiSearch(query, ctx.search.model || 'gpt-4.1-mini', ctx.search.getOpenAIKey)
          : ctx.search.provider === 'searxng'
            ? await searxngSearch(query, ctx.search.searxngURL)
            : await wikipediaSearch(query)
      return ok(text, journal)
    } catch (error) {
      return fail(
        `Поиск ${PROVIDER_NOTE[ctx.search.provider]} не выполнен: ${error instanceof Error ? error.message.slice(0, 200) : String(error)}`,
        journal
      )
    }
  }
}

export const WEB_TOOLS: ToolDefinition[] = [webSearch]
