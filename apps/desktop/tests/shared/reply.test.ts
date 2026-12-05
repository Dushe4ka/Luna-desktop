import { describe, expect, it } from 'vitest'
import { parseInline, parseReply } from '../../src/shared/ui/reply'

describe('parseReply', () => {
  it('абзацы разделяются строками, пустые строки пропускаются', () => {
    expect(parseReply('Первый\n\nВторой')).toEqual([
      { type: 'p', text: 'Первый' },
      { type: 'p', text: 'Второй' }
    ])
  })
  it('строки «- », «• », «* » собираются в один список', () => {
    expect(parseReply('Итог:\n- раз\n• два\n* три\nконец')).toEqual([
      { type: 'p', text: 'Итог:' },
      { type: 'list', items: ['раз', 'два', 'три'] },
      { type: 'p', text: 'конец' }
    ])
  })
  it('блок кода между ``` сохраняет строки и отступы как есть', () => {
    expect(parseReply('Код:\n```ts\nconst a = 1\n\n  - не список\n```\nГотово')).toEqual([
      { type: 'p', text: 'Код:' },
      { type: 'code', text: 'const a = 1\n\n  - не список' },
      { type: 'p', text: 'Готово' }
    ])
  })
  it('незакрытый блок кода идёт до конца ответа', () => {
    expect(parseReply('```\nls -la')).toEqual([{ type: 'code', text: 'ls -la' }])
  })
  it('пустой ответ — пустой список блоков', () => {
    expect(parseReply('')).toEqual([])
  })
})

describe('parseInline', () => {
  it('выделяет **жирный** и `код`', () => {
    expect(parseInline('а **б** и `в`')).toEqual([
      { type: 'text', text: 'а ' },
      { type: 'bold', text: 'б' },
      { type: 'text', text: ' и ' },
      { type: 'code', text: 'в' }
    ])
  })
  it('обычный текст — один кусок', () => {
    expect(parseInline('просто текст')).toEqual([{ type: 'text', text: 'просто текст' }])
  })
})
