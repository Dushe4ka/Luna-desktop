import type { ReactElement } from 'react'
import type { LunaSnapshot, MenuActionId } from '../../../../shared/luna'

const MENU_ITEMS: { id: MenuActionId; label: string; hint?: string; danger?: boolean }[] = [
  { id: 'history', label: 'Память и задачи', hint: '⌘H' },
  { id: 'text', label: 'Написать текстом', hint: '⌘T' },
  { id: 'mode', label: 'Режим' },
  { id: 'settings', label: 'Настройки', hint: '⌘,' },
  { id: 'pause', label: 'Пауза' },
  { id: 'window', label: 'Открыть окно ↗', hint: '⌘O' },
  { id: 'quit', label: 'Выйти из Луны', hint: '⌘Q', danger: true }
]

const MODE_LABELS: Record<LunaSnapshot['mode'], string> = {
  observe: 'Наблюдать',
  assist: 'Помогать'
}

/** Действие пункта: «Открыть окно» переключает режим, остальное решает главный процесс. */
function run(id: MenuActionId): void {
  if (id !== 'window') return window.luna.action(id)
  // Панель прячем сразу, чтобы она не висела, пока значок доигрывает уход.
  window.luna.hidePanel()
  window.luna.setViewMode('window')
}

/** Стеклянное меню значка (правый клик). «Настройки» открывают полное окно на настройках. */
export function GlassMenu({ mode }: { mode: LunaSnapshot['mode'] }): ReactElement {
  return (
    <div className="pn-card" role="menu" aria-label="Меню Луны">
      <div className="pn-head">
        <span>Луна</span>
        <b>{MODE_LABELS[mode]}</b>
      </div>
      {MENU_ITEMS.map((item, i) => (
        <div key={item.id} role="none">
          {item.id === 'pause' && <div className="pn-sep" role="separator" />}
          <button
            type="button"
            role="menuitem"
            className={item.danger ? 'pn-row danger' : 'pn-row'}
            style={{ animationDelay: `${i * 30}ms` }}
            onClick={() => run(item.id)}
          >
            <span className="pn-dot" aria-hidden="true" />
            <span className="pn-label">
              {item.id === 'mode' ? `Режим: ${MODE_LABELS[mode].toLowerCase()}` : item.label}
            </span>
            {item.hint && <kbd>{item.hint}</kbd>}
          </button>
        </div>
      ))}
    </div>
  )
}
