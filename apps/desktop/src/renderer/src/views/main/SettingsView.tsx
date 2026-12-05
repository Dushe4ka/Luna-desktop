import type { ReactElement } from 'react'

/** Раздел «Настройки». Заглушка: наполняется в задаче 10. */
export function SettingsView(): ReactElement {
  return (
    <section className="mv-section" aria-labelledby="mv-section-title">
      <h1 id="mv-section-title" className="mv-section-title">
        Настройки
      </h1>
    </section>
  )
}
