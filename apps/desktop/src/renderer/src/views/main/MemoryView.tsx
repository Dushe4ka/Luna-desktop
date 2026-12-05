import type { ReactElement } from 'react'
import { MEMORY_LAYERS, type MemoryLayer } from '../../../../shared/types'
import type { MemoryItem } from '../../../../shared/luna'
import { SOURCE_LABEL } from '../../../../shared/ui/tasks'
import { ConfirmDelete } from '../../components/ConfirmDelete'
import { LoadError } from '../../components/LoadError'
import { reloadMemory, useMemoryState } from '../../state/useMemorySnapshot'

const LAYERS: Record<MemoryLayer, { title: string; empty: string }> = {
  profile: { title: 'Профиль', empty: 'Луна пока ничего не знает о вас' },
  pattern: { title: 'Паттерны', empty: 'Повторяющихся привычек пока нет' },
  fact: { title: 'Факты', empty: 'Фактов пока нет' }
}

function MemoryRow({ item }: { item: MemoryItem }): ReactElement {
  return (
    <li className="memory-row">
      <div className="list-card-main">
        <p className="list-card-text">{item.content}</p>
        <p className="list-card-meta">
          {SOURCE_LABEL[item.source]} · {new Date(item.createdAt).toLocaleDateString('ru-RU')}
        </p>
      </div>
      <ConfirmDelete
        label={item.content}
        onConfirm={() => window.luna.deleteMemory('memory', String(item.id))}
      />
    </li>
  )
}

/** Раздел «Память»: три слоя отдельными карточками. */
export function MemoryView(): ReactElement {
  const { data, failed } = useMemoryState()
  const memories = data?.memories ?? []
  return (
    <section className="mv-section" aria-labelledby="mv-section-title">
      <h1 id="mv-section-title" className="mv-section-title" tabIndex={-1}>
        Память
      </h1>
      {failed && <LoadError text="Не удалось загрузить память" onRetry={reloadMemory} />}
      {/* До первого ответа пустых состояний не показываем: «пока пусто» мелькало бы зря. */}
      {data && (
        <div className="memory-grid">
          {MEMORY_LAYERS.map((layer) => {
            const items = memories.filter((m) => m.layer === layer)
            return (
              <section key={layer} className="list-panel" aria-label={LAYERS[layer].title}>
                <h2 className="list-heading">
                  {LAYERS[layer].title}
                  <span className="list-count">{items.length}</span>
                </h2>
                {items.length === 0 ? (
                  <p className="list-empty">{LAYERS[layer].empty}</p>
                ) : (
                  <ul className="memory-list">
                    {items.map((m) => (
                      <MemoryRow key={m.id} item={m} />
                    ))}
                  </ul>
                )}
              </section>
            )
          })}
        </div>
      )}
    </section>
  )
}
