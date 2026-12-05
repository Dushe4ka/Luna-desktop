// Разбор ответа Луны на блоки и куски строки. Без сторонних библиотек и без HTML:
// интерфейс сам строит элементы, поэтому текст модели не может внедрить разметку.

export type ReplyBlock =
  { type: 'p'; text: string } | { type: 'list'; items: string[] } | { type: 'code'; text: string }

export interface InlinePart {
  type: 'text' | 'bold' | 'code'
  text: string
}

const LIST_ITEM = /^\s*[-•*]\s+/
const FENCE = /^\s*```/

/** Абзацы, списки из строк «- », «• », «* » и блоки кода между ```. */
export function parseReply(text: string): ReplyBlock[] {
  const blocks: ReplyBlock[] = []
  let list: string[] = []
  let code: string[] | null = null

  const flushList = (): void => {
    if (list.length) blocks.push({ type: 'list', items: list })
    list = []
  }

  for (const raw of text.split('\n')) {
    if (code) {
      if (FENCE.test(raw)) {
        blocks.push({ type: 'code', text: code.join('\n') })
        code = null
      } else {
        code.push(raw)
      }
      continue
    }
    const line = raw.trimEnd()
    if (FENCE.test(line)) {
      flushList()
      code = []
      continue
    }
    if (LIST_ITEM.test(line)) {
      list.push(line.replace(LIST_ITEM, ''))
      continue
    }
    flushList()
    if (line.trim() !== '') blocks.push({ type: 'p', text: line })
  }
  flushList()
  if (code) blocks.push({ type: 'code', text: code.join('\n') })
  return blocks
}

/** **жирный** и `код` внутри строки. */
export function parseInline(text: string): InlinePart[] {
  return text
    .split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
    .filter((part) => part !== '')
    .map((part): InlinePart => {
      if (part.length > 4 && part.startsWith('**') && part.endsWith('**'))
        return { type: 'bold', text: part.slice(2, -2) }
      if (part.length > 2 && part.startsWith('`') && part.endsWith('`'))
        return { type: 'code', text: part.slice(1, -1) }
      return { type: 'text', text: part }
    })
}
