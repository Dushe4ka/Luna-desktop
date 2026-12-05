import { useEffect, useRef, useState, type KeyboardEvent, type ReactElement } from 'react'
import type { ConversationItem } from '../../../../shared/luna'
import { groupByDay, renameTarget } from '../../../../shared/ui/conversation-groups'
import { Button, IconButton } from '../../components/Button'

const titleOf = (it: ConversationItem): string => it.title.trim() || 'Без названия'

/** После удаления строки фокус переходит на соседнюю беседу, а не теряется на body. */
function focusNeighbour(row: HTMLElement | null): void {
  const find = (step: (el: Element) => Element | null): HTMLElement | null => {
    for (let el = row ? step(row) : null; el; el = step(el)) {
      const open = el.querySelector<HTMLElement>('.mv-conv-open')
      if (open) return open
    }
    return null
  }
  ;(find((el) => el.nextElementSibling) ?? find((el) => el.previousElementSibling))?.focus()
}

interface RowProps {
  item: ConversationItem
  active: boolean
  onOpen(id: string): void
}

/**
 * Строка беседы. Двойной клик (или F2) — переименовать: Enter и потеря фокуса сохраняют,
 * Esc отменяет. Удаление подтверждается тут же, в строке; Esc там тоже отменяет.
 */
function ConversationRow({ item, active, onOpen }: RowProps): ReactElement {
  const [mode, setMode] = useState<'view' | 'rename' | 'confirm'>('view')
  const [draft, setDraft] = useState('')
  const [failed, setFailed] = useState(false)
  // Esc снимает поле, и потеря фокуса после него не должна сохранять.
  const cancelled = useRef(false)
  // Вернуть фокус на строку, когда поле или подтверждение закрылись с клавиатуры.
  const refocus = useRef(false)
  const rowRef = useRef<HTMLLIElement>(null)
  const openRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (mode === 'view' && refocus.current) {
      refocus.current = false
      openRef.current?.focus()
    }
  }, [mode])

  const startRename = (): void => {
    cancelled.current = false
    setFailed(false)
    setDraft(item.title)
    setMode('rename')
  }

  const backToRow = (focus: boolean): void => {
    refocus.current = focus
    setMode('view')
  }

  const commit = (focus: boolean): void => {
    if (cancelled.current) return
    cancelled.current = true
    const title = renameTarget(draft, item.title)
    backToRow(focus)
    if (!title) return
    // Не получилось — поле возвращается с введённым текстом и пояснением.
    const reopen = (): void => {
      cancelled.current = false
      setFailed(true)
      setMode('rename')
    }
    window.luna
      .renameConversation(item.id, title)
      .then((ok) => {
        if (!ok) reopen()
      })
      .catch(reopen)
  }

  const onRenameKey = (e: KeyboardEvent<HTMLInputElement>): void => {
    if (e.key === 'Enter') {
      e.preventDefault()
      commit(true)
    } else if (e.key === 'Escape') {
      e.preventDefault()
      cancelled.current = true
      setFailed(false)
      backToRow(true)
    }
  }

  if (mode === 'rename') {
    return (
      <li className="mv-conv mv-conv-renaming">
        <input
          className="mv-conv-rename"
          value={draft}
          autoFocus
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onRenameKey}
          onBlur={() => commit(false)}
          maxLength={120}
          aria-label="Новое название беседы"
          aria-invalid={failed || undefined}
          aria-describedby={failed ? `conv-rename-error-${item.id}` : undefined}
        />
        {failed && (
          <p className="field-error" id={`conv-rename-error-${item.id}`}>
            Не удалось переименовать. Попробуйте ещё раз.
          </p>
        )}
      </li>
    )
  }

  if (mode === 'confirm') {
    return (
      <li
        ref={rowRef}
        className="mv-conv mv-conv-confirm"
        role="group"
        aria-label="Удаление беседы"
        onKeyDown={(e) => {
          if (e.key !== 'Escape') return
          e.preventDefault()
          backToRow(true)
        }}
      >
        <span className="mv-conv-confirm-text">Удалить беседу «{titleOf(item)}»?</span>
        <div className="mv-conv-confirm-actions">
          <Button
            variant="danger"
            onClick={() => {
              focusNeighbour(rowRef.current)
              window.luna.deleteConversation(item.id)
            }}
          >
            Удалить
          </Button>
          <Button variant="ghost" autoFocus onClick={() => backToRow(true)}>
            Отмена
          </Button>
        </div>
      </li>
    )
  }

  return (
    <li ref={rowRef} className={`mv-conv${active ? ' active' : ''}`}>
      <button
        ref={openRef}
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

  // Один список с заголовками групп: строка, сменившая группу, не пересоздаётся
  // (иначе открытое поле переименования или подтверждение пропали бы).
  return (
    <ul className="mv-conv-list" aria-label="Беседы">
      {groups.flatMap((g) => [
        <li key={`group:${g.label}`} className="mv-conv-group-head" role="presentation">
          <h2 className="mv-conv-group-title">{g.label}</h2>
        </li>,
        ...g.list.map((it) => (
          <ConversationRow key={it.id} item={it} active={it.id === activeId} onOpen={onOpen} />
        ))
      ])}
    </ul>
  )
}
