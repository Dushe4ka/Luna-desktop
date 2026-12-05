import { useEffect, useRef, useState, type ReactElement } from 'react'
import type { LunaSnapshot } from '../../../../shared/luna'
import { filterByTitle, type Section } from '../../../../shared/ui/conversation-groups'
import { Button, IconButton } from '../../components/Button'
import { Icon, type IconName } from '../../components/Icon'
import { LoadError } from '../../components/LoadError'
import { useConversations } from '../../state/useConversations'
import { reloadMemory, useMemoryState } from '../../state/useMemorySnapshot'
import { ConversationList } from './ConversationList'

const ACTIVE_STATUSES = new Set(['active', 'waiting', 'postponed'])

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
  const memory = useMemoryState()
  const activeTasks = (memory.data?.tasks ?? []).filter((t) => ACTIVE_STATUSES.has(t.status)).length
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

  const noDb = conversations.dbUnavailable
  const noDbHint = 'База недоступна: беседы не сохраняются'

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
          <IconButton
            icon="plus"
            label={noDb ? `Новая беседа. ${noDbHint}` : 'Новая беседа'}
            disabled={noDb}
            onClick={() => void newConversation()}
          />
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
          <Button
            variant="primary"
            icon="plus"
            disabled={noDb}
            title={noDb ? noDbHint : undefined}
            onClick={() => void newConversation()}
          >
            Новая беседа
          </Button>
          {noDb && (
            <p className="mv-db-note" role="status">
              {noDbHint}
            </p>
          )}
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
        {/* Внутри nav: у боковой панели фиксированная сетка строк. */}
        {memory.failed && (
          <LoadError
            text="Не удалось загрузить задачи"
            onRetry={reloadMemory}
            compact={collapsed}
          />
        )}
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
