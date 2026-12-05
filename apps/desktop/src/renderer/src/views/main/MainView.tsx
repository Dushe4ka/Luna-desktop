import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type AnimationEvent,
  type ReactElement
} from 'react'
import type { Section } from '../../../../shared/ui/conversation-groups'
import { isOneOf } from '../../../../shared/types'
import { useSettings } from '../../state/useSettings'
import { useSnapshot } from '../../state/useSnapshot'
import { useTheme } from '../../state/useTheme'
import { ChatView } from './ChatView'
import { JournalView } from './JournalView'
import { MemoryView } from './MemoryView'
import { SettingsView } from './settings/SettingsView'
import { Sidebar } from './Sidebar'
import { TasksView } from './TasksView'

const SECTIONS = [
  'chat',
  'tasks',
  'memory',
  'journal',
  'settings'
] as const satisfies readonly Section[]

const NARROW_QUERY = '(max-width: 899px)'

function subscribeNarrow(callback: () => void): () => void {
  const media = window.matchMedia(NARROW_QUERY)
  media.addEventListener('change', callback)
  return () => media.removeEventListener('change', callback)
}

const isNarrow = (): boolean => window.matchMedia(NARROW_QUERY).matches

/** Длительность анимаций из токена --dur; при «уменьшить движение» она 0. */
function motionDuration(): number {
  const raw = getComputedStyle(document.documentElement).getPropertyValue('--dur').trim()
  const value = parseFloat(raw)
  if (Number.isNaN(value)) return 0
  return raw.endsWith('ms') ? value : value * 1000
}

type Phase = 'idle' | 'entering' | 'leaving'

/** Полное окно: боковая панель и выбранный раздел, анимации входа и ухода. */
export default function MainView(): ReactElement {
  const [section, setSection] = useState<Section>('chat')
  const [phase, setPhase] = useState<Phase>('idle')
  const leaveReported = useRef(false)
  const [settings, saveSettings, reloadSettings] = useSettings()
  const snapshot = useSnapshot()
  useTheme(settings)

  // Узкое окно сворачивает панель само; ручной выбор помнится, пока ширина не перейдёт порог.
  const narrow = useSyncExternalStore(subscribeNarrow, isNarrow)
  const [manual, setManual] = useState<{ narrow: boolean; collapsed: boolean } | null>(null)
  const collapsed = manual && manual.narrow === narrow ? manual.collapsed : narrow

  // ⌥Space в режиме окна: из другого раздела — в «Чат»; фокус ставит поле ввода чата.
  useEffect(() => window.luna.onFocusInput(() => setSection('chat')), [])

  useEffect(
    () =>
      window.luna.onOpenSection((next) => {
        if (isOneOf(SECTIONS, next)) setSection(next)
      }),
    []
  )

  useEffect(() => {
    const offLeave = window.luna.onLeave(() => {
      leaveReported.current = false
      setPhase('leaving')
      // Без анимации animationend может не прийти: сообщаем об уходе сразу.
      if (motionDuration() === 0) {
        leaveReported.current = true
        window.luna.leaveDone('window')
      }
    })
    const offMode = window.luna.onViewModeChanged((mode) => {
      if (mode === 'window') setPhase(motionDuration() === 0 ? 'idle' : 'entering')
    })
    return () => {
      offLeave()
      offMode()
    }
  }, [])

  const onAnimationEnd = (e: AnimationEvent<HTMLDivElement>): void => {
    if (e.target !== e.currentTarget) return
    if (phase === 'leaving' && !leaveReported.current) {
      leaveReported.current = true
      window.luna.leaveDone('window')
    } else if (phase === 'entering') {
      setPhase('idle')
    }
  }

  const classes = ['main-view', collapsed && 'collapsed', phase !== 'idle' && phase]
  return (
    <div className={classes.filter(Boolean).join(' ')} onAnimationEnd={onAnimationEnd}>
      <div className="mv-drag" aria-hidden="true" />
      <Sidebar
        section={section}
        onSection={setSection}
        collapsed={collapsed}
        onToggleCollapsed={() => setManual({ narrow, collapsed: !collapsed })}
        snapshot={snapshot}
      />
      <main className="mv-content">
        {section === 'chat' && <ChatView snapshot={snapshot} settings={settings} />}
        {section === 'tasks' && <TasksView />}
        {section === 'memory' && <MemoryView />}
        {section === 'journal' && <JournalView />}
        {section === 'settings' && (
          <SettingsView
            settings={settings}
            save={saveSettings}
            reload={reloadSettings}
            snapshot={snapshot}
          />
        )}
      </main>
    </div>
  )
}
