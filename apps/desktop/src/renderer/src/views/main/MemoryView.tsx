import type { ReactElement } from 'react'

/** Раздел «Память». Заглушка: наполняется в задаче 9. */
export function MemoryView(): ReactElement {
  return (
    <section className="mv-section" aria-labelledby="mv-section-title">
      <h1 id="mv-section-title" className="mv-section-title">
        Память
      </h1>
    </section>
  )
}
