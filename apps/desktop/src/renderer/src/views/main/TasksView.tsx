import type { ReactElement } from 'react'

/** Раздел «Задачи». Заглушка: наполняется в задаче 9. */
export function TasksView(): ReactElement {
  return (
    <section className="mv-section" aria-labelledby="mv-section-title">
      <h1 id="mv-section-title" className="mv-section-title">
        Задачи
      </h1>
    </section>
  )
}
