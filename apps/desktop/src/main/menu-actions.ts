import { app } from 'electron'
import { findFocusedWindow } from './context/screen'
import { stopTurn } from './chat'
import { saveSettings } from './settings'
import { getSnapshot, isPaused, setForeground, setPaused, update } from './state'
import { hidePanel, isPanelVisible, openMainWindow, showPanel } from './windows'
import type { MenuActionId, PanelView } from '../shared/luna'
import { ASSISTANT_MODES } from '../shared/types'

/** Запоминаем активное окно до того, как панель заберёт фокус. */
export async function openPanelFor(view: PanelView): Promise<void> {
  if (!isPanelVisible()) {
    setForeground(await findFocusedWindow().catch(() => null))
  }
  showPanel(view)
}

/** Горячая клавиша: открывает ввод или прячет панель. */
export function toggleInput(): void {
  if (isPanelVisible()) {
    hidePanel()
  } else {
    void openPanelFor('input')
  }
}

export function runMenuAction(id: MenuActionId): void {
  switch (id) {
    case 'text':
      void openPanelFor('input')
      return
    case 'mode': {
      const mode = getSnapshot().mode
      const next = ASSISTANT_MODES[(ASSISTANT_MODES.indexOf(mode) + 1) % ASSISTANT_MODES.length]
      saveSettings({ mode: next })
      update({ mode: next })
      return
    }
    case 'pause': {
      // Пауза останавливает текущий ход; новые запросы не уходят в модель, пока пауза не снята.
      if (isPaused()) {
        setPaused(false)
        update({ state: 'idle' })
      } else {
        stopTurn()
        setPaused(true)
        update({ state: 'paused' })
      }
      hidePanel()
      return
    }
    case 'history':
      void openPanelFor('memory')
      return
    case 'window':
      openMainWindow()
      return
    case 'settings':
      void openPanelFor('settings')
      return
    case 'quit':
      app.quit()
      return
  }
}
