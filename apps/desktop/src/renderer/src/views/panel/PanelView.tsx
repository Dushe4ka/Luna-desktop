import { useEffect, useState, type ReactElement } from 'react'
import type { PanelView as View } from '../../../../shared/luna'
import { useSettings } from '../../state/useSettings'
import { useSnapshot } from '../../state/useSnapshot'
import { useTheme } from '../../state/useTheme'
import { GlassMenu } from './GlassMenu'
import { InputPanel } from './InputPanel'
import { MemoryPanel } from './MemoryPanel'

/** Панель, которую открывают от значка: меню (правый клик), ввод (клик) или память. */
export default function PanelView(): ReactElement {
  const [view, setView] = useState<View>('input')
  const snapshot = useSnapshot()
  const [settings] = useSettings()
  useTheme(settings)

  useEffect(() => window.luna.onPanelView(setView), [])

  // Esc закрывает панель в любом виде.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') window.luna.hidePanel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="panel">
      {view === 'menu' && <GlassMenu mode={snapshot?.mode ?? 'assist'} />}
      {view === 'memory' && <MemoryPanel />}
      {view === 'input' && (
        <InputPanel
          reply={snapshot?.reply ?? null}
          state={snapshot?.state ?? 'idle'}
          screenNote={snapshot?.screenNote ?? null}
          approval={snapshot?.approval ?? null}
        />
      )}
    </div>
  )
}
