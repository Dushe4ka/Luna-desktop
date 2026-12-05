import type { ReactElement } from 'react'

/** Примеры запросов в пустой беседе. Клик отправляет текст как есть. */
// Экспорт списка задан планом (интерфейс задачи 8); горячая замена этого файла не важна.
// eslint-disable-next-line react-refresh/only-export-components
export const EXAMPLES: string[] = [
  'Что у меня на экране?',
  'Составь план на сегодня по моим задачам',
  'Найди в интернете свежие новости о …',
  'Запомни: я предпочитаю короткие ответы'
]

/** Пустая беседа: приветствие и примеры запросов кнопками. */
export function EmptyChat({ onPick }: { onPick(text: string): void }): ReactElement {
  return (
    <div className="chat-empty">
      <h2 className="chat-empty-title">Чем помочь?</h2>
      <ul className="chat-examples" aria-label="Примеры запросов">
        {EXAMPLES.map((text) => (
          <li key={text}>
            <button type="button" className="chat-example glass" onClick={() => onPick(text)}>
              {text}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
