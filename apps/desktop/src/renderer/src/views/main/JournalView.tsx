import type { ReactElement } from 'react'

/** Раздел «Журнал». Заглушка: наполняется в задаче 9. */
export function JournalView(): ReactElement {
  return (
    <section className="mv-section" aria-labelledby="mv-section-title">
      <h1 id="mv-section-title" className="mv-section-title">
        Журнал
      </h1>
    </section>
  )
}
