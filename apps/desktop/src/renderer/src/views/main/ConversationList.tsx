import { useRef, useState, type KeyboardEvent, type ReactElement } from 'react'
import type { ConversationItem } from '../../../../shared/luna'
import { groupByDay } from '../../../../shared/ui/conversation-groups'
import { Button, IconButton } from '../../components/Button'

const titleOf = (it: ConversationItem): string => it.title.trim() || 'Без названия'

interface RowProps {
  item: ConversationItem
  active: boolean
  onOpen(id: string): void
}

/**
 * Строка беседы. Двойной клик (или F2) — переименовать: Enter и потеря фокуса сохраняют,
 * Esc отменяет. Удаление подтверждается тут же, в строке.
 */
function ConversationRow({ item, active, onOpen }: RowProps): ReactElement {
  const [mode, setMode] = useState<'view' | 'rename' | 'confirm'>('view')
  const [draft, setDraft] = useState('')
  // Esc снимает поле, и потеря фокуса после него не должна сохранять.
  const cancelled = useRef(false)

  const startRename = (): void => {
    cancelled.current = false
    setDraft(item.title)
    setMode('rename')
  }

  const commit = (): void => {
    if (cancelled.current) return
    cancelled.current = true
    const title = draft.trim()
    if (title && title !== item.title) {
      void window.luna.renameConversation(item.id, title).catch(() => false)
    }
    setMode('view')
  }

  const onRenameKey = (e: KeyboardEvent<HTMLInputElement>): void => {
    if (e.key === 'Enter') {
      e.preventDefault()
      commit()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      cancelled.current = true
      setMode('view')
    }
  }

  if (mode === 'rename') {
    return (
      <li className="mv-conv">
        <input
          className="mv-conv-rename"
          value={draft}
          autoFocus
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onRenameKey}
          onBlur={commit}
          maxLength={120}
          aria-label="Новое название беседы"
        />
      </li>
    )
  }

  if (mode === 'confirm') {
    return (
      <li className="mv-conv mv-conv-confirm" role="group" aria-label="Удаление беседы">
        <span className="mv-conv-confirm-text">Удалить беседу «{titleOf(item)}»?</span>
        <div className="mv-conv-confirm-actions">
          <Button variant="danger" onClick={() => window.luna.deleteConversation(item.id)}>
            Удалить
          </Button>
          <Button
            variant="ghost"
            autoFocus
            onClick={() => setMode('view')}
            onKeyDown={(e) => e.key === 'Escape' && setMode('view')}
          >
            Отмена
          </Button>
        </div>
      </li>
    )
  }

  return (
    <li className={`mv-conv${active ? ' active' : ''}`}>
      <button
        type="button"
        className="mv-conv-open"
        aria-current={active ? 'true' : undefined}
        title={`${titleOf(item)} — двойной клик, чтобы переименовать`}
        onClick={() => onOpen(item.id)}
        onDoubleClick={startRename}
        onKeyDown={(e) => e.key === 'F2' && startRename()}
      >
        {titleOf(item)}
      </button>
      <IconButton
        icon="trash"
        size={32}
        className="mv-conv-delete"
        label={`Удалить беседу «${titleOf(item)}»`}
        onClick={() => setMode('confirm')}
      />
    </li>
  )
}

export interface ConversationListProps {
  items: ConversationItem[]
  activeId: string | null
  /** Идёт поиск: пустой список значит «ничего не найдено», а не «бесед нет». */
  searching: boolean
  onOpen(id: string): void
}

/** Беседы по группам «Сегодня», «Вчера», «Ранее»; пустые группы не показываются. */
export function ConversationList({
  items,
  activeId,
  searching,
  onOpen
}: ConversationListProps): ReactElement {
  if (items.length === 0) {
    return (
      <p className="mv-conv-empty">
        {searching ? 'Ничего не найдено' : 'Бесед пока нет — начните новую'}
      </p>
    )
  }

  const grouped = groupByDay(items, new Date())
  const groups = [
    { label: 'Сегодня', list: grouped.today },
    { label: 'Вчера', list: grouped.yesterday },
    { label: 'Ранее', list: grouped.earlier }
  ].filter((g) => g.list.length > 0)

  return (
    <div className="mv-conv-groups">
      {groups.map((g) => (
        <section key={g.label} className="mv-conv-group" aria-label={g.label}>
          <h2 className="mv-conv-group-title">{g.label}</h2>
          <ul className="mv-conv-list">
            {g.list.map((it) => (
              <ConversationRow key={it.id} item={it} active={it.id === activeId} onOpen={onOpen} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
