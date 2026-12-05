import type { ReactElement } from 'react'
import { parseInline, parseReply } from '../../../shared/ui/reply'

/** Ответ: абзацы, списки из строк «- », жирный текст, `код` и блоки кода. Без сторонних библиотек. */
export function Reply({ text }: { text: string }): ReactElement {
  return (
    <div className="reply-body">
      {parseReply(text).map((block, i) => {
        if (block.type === 'list')
          return (
            <ul className="reply-list" key={i}>
              {block.items.map((item, j) => (
                <li key={j}>
                  <Inline text={item} />
                </li>
              ))}
            </ul>
          )
        if (block.type === 'code')
          return (
            <pre className="reply-code" key={i}>
              <code>{block.text}</code>
            </pre>
          )
        return (
          <p key={i}>
            <Inline text={block.text} />
          </p>
        )
      })}
    </div>
  )
}

function Inline({ text }: { text: string }): ReactElement {
  return (
    <>
      {parseInline(text).map((part, i) => {
        if (part.type === 'bold') return <strong key={i}>{part.text}</strong>
        if (part.type === 'code') return <code key={i}>{part.text}</code>
        return <span key={i}>{part.text}</span>
      })}
    </>
  )
}
