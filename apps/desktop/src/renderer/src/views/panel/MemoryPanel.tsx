import type { ReactElement } from 'react'
import { LAYER_LABEL, SOURCE_LABEL, STATUS_LABEL } from '../../../../shared/ui/tasks'
import { IconButton } from '../../components/Button'
import { useMemorySnapshot } from '../../state/useMemorySnapshot'

/** «Память и задачи» в панели значка: задачи со статусами и записи памяти, с удалением. */
export function MemoryPanel(): ReactElement {
  const data = useMemorySnapshot() ?? { tasks: [], memories: [] }

  return (
    <div className="pn-card pn-memory" role="region" aria-label="Память и задачи">
      <div className="pn-head">
        <span>Задачи</span>
      </div>
      <ul className="pn-list">
        {data.tasks.length === 0 && <li className="pn-empty">Задач пока нет.</li>}
        {data.tasks.map((t) => (
          <li className="pn-item" key={t.id}>
            <div className="pn-item-main">
              <div>{t.title}</div>
              <div className="pn-meta">
                {STATUS_LABEL[t.status]}
                {t.due ? `, срок ${t.due}` : ''}
                {t.summary ? ` · ${t.summary}` : ''}
              </div>
            </div>
            <IconButton
              icon="close"
              size={32}
              label={`Удалить задачу ${t.title}`}
              className="pn-forget"
              onClick={() => window.luna.deleteMemory('task', t.id)}
            />
          </li>
        ))}
      </ul>
      <div className="pn-head">
        <span>Память</span>
      </div>
      <ul className="pn-list">
        {data.memories.length === 0 && <li className="pn-empty">Пока пусто.</li>}
        {data.memories.map((m) => (
          <li className="pn-item" key={m.id}>
            <div className="pn-item-main">
              <div>{m.content}</div>
              <div className="pn-meta">
                {LAYER_LABEL[m.layer]} · {SOURCE_LABEL[m.source]}
              </div>
            </div>
            <IconButton
              icon="close"
              size={32}
              label={`Забыть: ${m.content}`}
              className="pn-forget"
              onClick={() => window.luna.deleteMemory('memory', String(m.id))}
            />
          </li>
        ))}
      </ul>
    </div>
  )
}
