import { useEffect, useRef, type ReactElement } from 'react'
import { splitTasks, STATUS_LABEL } from '../../../../shared/ui/tasks'
import { TASK_STATUSES } from '../../../../shared/types'
import type { TaskItem } from '../../../../shared/luna'
import { ConfirmDelete } from '../../components/ConfirmDelete'
import { Select } from '../../components/Select'
import { LoadError } from '../../components/LoadError'
import { reloadMemory, useMemoryState } from '../../state/useMemorySnapshot'

const STATUS_OPTIONS = TASK_STATUSES.map((value) => ({ value, label: STATUS_LABEL[value] }))

/** Сколько ждём, пока задача переедет в другую колонку; дальше просьба о фокусе снимается. */
const REFOCUS_MS = 2000

/**
 * Задача, которая переехала в другую колонку: её список статусов получит фокус снова.
 * Если смена статуса не удалась или переезда не было, просьба снимается по таймеру,
 * чтобы фокус не прыгнул позже, при случайном пересоздании карточки.
 */
let refocusTask: string | null = null
let refocusTimer: ReturnType<typeof setTimeout> | undefined

function requestRefocus(id: string): void {
  refocusTask = id
  clearTimeout(refocusTimer)
  refocusTimer = setTimeout(() => {
    refocusTask = null
  }, REFOCUS_MS)
}

function TaskCard({ task }: { task: TaskItem }): ReactElement {
  const labelId = `task-${task.id}`
  const selectRef = useRef<HTMLSelectElement>(null)

  useEffect(() => {
    if (refocusTask !== task.id) return
    refocusTask = null
    clearTimeout(refocusTimer)
    selectRef.current?.focus()
  }, [task.id])

  return (
    <li className="list-card">
      <div className="list-card-main">
        <p className="list-card-title" id={labelId}>
          {task.title}
        </p>
        {task.due && <p className="list-card-meta">Срок: {task.due}</p>}
        {task.summary && <p className="list-card-text">{task.summary}</p>}
      </div>
      <div className="list-card-tools">
        <Select
          ref={selectRef}
          aria-label="Статус задачи"
          aria-describedby={labelId}
          value={task.status}
          options={STATUS_OPTIONS}
          onChange={(status) => {
            if ((status === 'done') !== (task.status === 'done')) requestRefocus(task.id)
            window.luna.updateTaskStatus(task.id, status)
          }}
        />
        <ConfirmDelete label={task.title} onConfirm={() => window.luna.deleteTask(task.id)} />
      </div>
    </li>
  )
}

function Column({
  title,
  empty,
  tasks
}: {
  title: string
  empty: string
  tasks: TaskItem[]
}): ReactElement {
  return (
    <section className="list-column" aria-label={title}>
      <h2 className="list-heading">
        {title}
        <span className="list-count">{tasks.length}</span>
      </h2>
      {tasks.length === 0 ? (
        <p className="list-empty">{empty}</p>
      ) : (
        <ul className="list-cards">
          {tasks.map((t) => (
            <TaskCard key={t.id} task={t} />
          ))}
        </ul>
      )}
    </section>
  )
}

/** Раздел «Задачи»: активные и готовые в две колонки, общие для всех бесед. */
export function TasksView(): ReactElement {
  const { data, failed } = useMemoryState()
  const { active, done } = splitTasks(data?.tasks ?? [])
  return (
    <section className="mv-section" aria-labelledby="mv-section-title">
      <h1 id="mv-section-title" className="mv-section-title" tabIndex={-1}>
        Задачи
      </h1>
      {failed && <LoadError text="Не удалось загрузить задачи" onRetry={reloadMemory} />}
      {/* До первого ответа пустых состояний не показываем: «задач нет» мелькало бы зря. */}
      {data && (
        <div className="list-columns">
          <Column title="Активные" empty="Активных задач нет" tasks={active} />
          <Column title="Готовые" empty="Готовых пока нет" tasks={done} />
        </div>
      )}
    </section>
  )
}
