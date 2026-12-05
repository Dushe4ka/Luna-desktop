import { useEffect, useRef, useState, type ReactElement } from 'react'
import type { LunaSnapshot } from '../../../../shared/luna'
import { filterByTitle, type Section } from '../../../../shared/ui/conversation-groups'
import { Button, IconButton } from '../../components/Button'
import { Icon, type IconName } from '../../components/Icon'
import { useConversations } from '../../state/useConversations'
import { ConversationList } from './ConversationList'

const ACTIVE_STATUSES = new Set(['active', 'waiting', 'postponed'])

/** Число активных задач; пересчитывается, когда меняется память. */
function useActiveTaskCount(): number {
  const [count, setCount] = useState(0)

  useEffect(() => {
    let alive = true
    // Номер запроса: ответ на старый запрос не перезаписывает более свежий.
    let latest = 0
    const load = (): void => {
      const request = ++latest
      window.luna
        .listMemory()
        .then((m) => {
          if (alive && request === latest)
            setCount(m.tasks.filter((t) => ACTIVE_STATUSES.has(t.status)).length)
        })
        .catch(() => {
          // Память недоступна — счётчик не показываем.
        })
    }
    load()
    const off = window.luna.onMemoryChanged(load)
    return () => {
      alive = false
      off()
    }
  }, [])

  return count
}

interface NavItemProps {
  icon: IconName
  label: string
  current: boolean
  onClick(): void
  count?: number
}

/** Пункт раздела. В свёрнутой панели видна только иконка, подпись остаётся для чтения с экрана. */
function NavItem({ icon, label, current, onClick, count }: NavItemProps): ReactElement {
  const full = count ? `${label}, активных: ${count}` : label
  return (
    <button
      type="button"
      className="mv-nav-item"
      aria-current={current ? 'page' : undefined}
      aria-label={full}
      title={full}
      onClick={onClick}
    >
      <Icon name={icon} size={18} />
      <span className="mv-nav-label">{label}</span>
      {count ? (
        <span className="mv-nav-count" aria-hidden="true">
          {count}
        </span>
      ) : null}
    </button>
  )
}

export interface SidebarProps {
  section: Section
  onSection(section: Section): void
  collapsed: boolean
  onToggleCollapsed(): void
  snapshot: LunaSnapshot | null
}

/** Боковая панель полного окна (спека §5). */
export function Sidebar({
  section,
  onSection,
  collapsed,
  onToggleCollapsed,
  snapshot
}: SidebarProps): ReactElement {
  const conversations = useConversations()
  const activeTasks = useActiveTaskCount()
  const [query, setQuery] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)
  const focusSearch = useRef(false)

  // Поиск из свёрнутой панели: разворачиваем, затем ставим фокус в поле.
  useEffect(() => {
    if (!collapsed && focusSearch.current) {
      focusSearch.current = false
      searchRef.current?.focus()
    }
  }, [collapsed])

  const newConversation = async (): Promise<void> => {
    const created = await window.luna.createConversation().catch(() => null)
    if (!created) return
    window.luna.selectConversation(created.id)
    onSection('chat')
  }

  const openConversation = (id: string): void => {
    window.luna.selectConversation(id)
    onSection('chat')
  }

  const status = snapshot?.fullAccess
    ? 'Полный доступ'
    : `Режим: ${snapshot?.mode === 'observe' ? 'наблюдать' : 'помогать'}`

  return (
    <aside className="mv-sidebar" aria-label="Боковая панель">
      <div className="mv-sidebar-head">
        <span className="mv-brand">Луна</span>
        <IconButton
          icon="sidebar"
          size={32}
          label={collapsed ? 'Развернуть панель' : 'Свернуть панель'}
          aria-expanded={!collapsed}
          onClick={onToggleCollapsed}
        />
      </div>

      {collapsed ? (
        <div className="mv-sidebar-tools">
          <IconButton icon="plus" label="Новая беседа" onClick={() => void newConversation()} />
          <IconButton
            icon="search"
            label="Поиск по беседам"
            onClick={() => {
              focusSearch.current = true
              onToggleCollapsed()
            }}
          />
        </div>
      ) : (
        <div className="mv-sidebar-tools">
          <Button variant="primary" icon="plus" onClick={() => void newConversation()}>
            Новая беседа
          </Button>
          <input
            ref={searchRef}
            type="search"
            className="mv-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск по названию"
            aria-label="Поиск по беседам"
          />
        </div>
      )}

      <nav className="mv-nav" aria-label="Разделы">
        <NavItem
          icon="chat"
          label="Чат"
          current={section === 'chat'}
          onClick={() => onSection('chat')}
        />
        <NavItem
          icon="tasks"
          label="Задачи"
          count={activeTasks}
          current={section === 'tasks'}
          onClick={() => onSection('tasks')}
        />
        <NavItem
          icon="memory"
          label="Память"
          current={section === 'memory'}
          onClick={() => onSection('memory')}
        />
        <NavItem
          icon="journal"
          label="Журнал"
          current={section === 'journal'}
          onClick={() => onSection('journal')}
        />
      </nav>

      <div className="mv-conversations">
        {!collapsed && (
          <ConversationList
            items={filterByTitle(conversations.items, query)}
            activeId={conversations.activeId}
            searching={query.trim() !== ''}
            onOpen={openConversation}
          />
        )}
      </div>

      <div className="mv-sidebar-foot">
        <div
          className={`mv-status${snapshot?.fullAccess ? ' full' : ''}`}
          role="status"
          aria-label={status}
          title={status}
        >
          <span className="mv-status-dot" aria-hidden="true" />
          <span className="mv-nav-label">{status}</span>
        </div>
        <NavItem
          icon="settings"
          label="Настройки"
          current={section === 'settings'}
          onClick={() => onSection('settings')}
        />
        <NavItem
          icon="collapse"
          label="Свернуть в значок"
          current={false}
          onClick={() => window.luna.setViewMode('orb')}
        />
      </div>
    </aside>
  )
}
