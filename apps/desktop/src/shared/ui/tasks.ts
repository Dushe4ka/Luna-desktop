import type { MemorySource, TaskStatus } from '../types'

export const STATUS_LABEL: Record<TaskStatus, string> = {
  active: 'В работе',
  waiting: 'Ждёт',
  postponed: 'Отложена',
  done: 'Готово'
}

export const SOURCE_LABEL: Record<MemorySource, string> = {
  explicit: 'вы попросили',
  proposed: 'предложено'
}

/** Человеческие подписи видов записей журнала (JournalKind главного процесса). */
export const JOURNAL_KIND_LABEL: Record<string, string> = {
  read: 'Чтение экрана',
  read_refused: 'Чтение отклонено',
  tool_proposed: 'Предложено действие',
  tool_invalid: 'Некорректное действие',
  tool_denied: 'Действие запрещено',
  approval_requested: 'Запрос подтверждения',
  approval_granted: 'Подтверждено',
  approval_denied: 'Отклонено',
  approval_auto: 'Подтверждено автоматически',
  settings_changed: 'Изменены настройки',
  action_done: 'Действие выполнено',
  action_failed: 'Действие не удалось',
  stop: 'Остановка',
  summary: 'Сводка'
}

/** Подпись вида журнала; неизвестный вид (из будущей версии) показываем как есть. */
export function journalKindLabel(kind: string): string {
  return JOURNAL_KIND_LABEL[kind] ?? kind
}

export function splitTasks<T extends { status: TaskStatus }>(
  tasks: T[]
): { active: T[]; done: T[] } {
  return {
    active: tasks.filter((t) => t.status !== 'done'),
    done: tasks.filter((t) => t.status === 'done')
  }
}
