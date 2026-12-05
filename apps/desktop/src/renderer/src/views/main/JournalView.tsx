import { useCallback, useEffect, useState, type ReactElement } from 'react'
import { JOURNAL_GROUPS, type JournalItem } from '../../../../shared/luna'
import { journalKindLabel } from '../../../../shared/ui/tasks'
import { Button } from '../../components/Button'

type Filter = 'all' | keyof typeof JOURNAL_GROUPS

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Всё' },
  { id: 'read', label: 'Чтение' },
  { id: 'actions', label: 'Действия' },
  { id: 'approvals', label: 'Подтверждения' },
  { id: 'refusals', label: 'Отказы' },
  { id: 'stops', label: 'Остановки' }
]

const dayKey = (iso: string): string => new Date(iso).toDateString()

const formatTime = (iso: string): string =>
  new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })

const formatDay = (iso: string): string =>
  new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })

/** Записи с устойчивыми ключами: не зависят от фильтра; одинаковые записи нумеруются. */
function withKeys(items: JournalItem[]): (JournalItem & { key: string })[] {
  const seen = new Map<string, number>()
  return items.map((it) => {
    const base = `${it.ts}|${it.kind}|${it.detail}`
    const n = seen.get(base) ?? 0
    seen.set(base, n + 1)
    return { ...it, key: `${base}|${n}` }
  })
}

/** Раздел «Журнал»: последние записи, только чтение, с фильтром по виду. */
export function JournalView(): ReactElement {
  const [items, setItems] = useState<JournalItem[] | null>(null)
  const [filter, setFilter] = useState<Filter>('all')

  const load = useCallback((): void => {
    window.luna
      .listJournal()
      .then(setItems)
      .catch(() => {
        // Журнал недоступен — остаётся прежний список.
      })
  }, [])

  useEffect(load, [load])

  const shown = withKeys(items ?? []).filter(
    (it) => filter === 'all' || JOURNAL_GROUPS[filter].includes(it.kind)
  )

  return (
    <section className="mv-section" aria-labelledby="mv-section-title">
      <div className="list-titlebar">
        <h1 id="mv-section-title" className="mv-section-title">
          Журнал
        </h1>
        <Button variant="secondary" onClick={load}>
          Обновить
        </Button>
      </div>
      <div className="segments" role="group" aria-label="Фильтр по виду">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            className="segment"
            aria-pressed={filter === f.id}
            onClick={() => setFilter(f.id)}
          >
            {f.label}
          </button>
        ))}
      </div>
      {items !== null && shown.length === 0 ? (
        <p className="list-empty">Записей нет</p>
      ) : (
        <ol className="journal-list">
          {shown.map((it, i) => (
            <li key={it.key} className="journal-row">
              {(i === 0 || dayKey(shown[i - 1].ts) !== dayKey(it.ts)) && (
                <p className="journal-day">{formatDay(it.ts)}</p>
              )}
              <div className="journal-line">
                <time className="journal-time" dateTime={it.ts}>
                  {formatTime(it.ts)}
                </time>
                <span className="journal-kind">{journalKindLabel(it.kind)}</span>
                <span className="journal-detail">{it.detail}</span>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
