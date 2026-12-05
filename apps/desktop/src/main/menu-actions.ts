import { app } from 'electron'
import { findFocusedWindow } from './context/screen'
import { stopTurn } from './chat'
import { saveSettings } from './settings'
import { getSnapshot, isPaused, setForeground, setPaused, update } from './state'
import { getModes } from './modes'
import { publishSettings } from './ipc/settings'
import { hidePanel, isPanelVisible, sendTo, showMain, showPanel } from './windows'
import { IPC, type MenuActionId, type PanelView } from '../shared/luna'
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
  if (getModes().current() === 'window') {
    showMain()
    sendTo('window', IPC.focusInput)
  } else if (isPanelVisible()) {
    hidePanel()
  } else {
    void openPanelFor('input')
  }
}

export function runMenuAction(id: MenuActionId): void {
  switch (id) {
    case 'text':
      if (getModes().current() === 'window') {
        showMain()
        sendTo('window', IPC.focusInput)
      } else {
        void openPanelFor('input')
      }
      return
    case 'mode': {
      const mode = getSnapshot().mode
      const next = ASSISTANT_MODES[(ASSISTANT_MODES.indexOf(mode) + 1) % ASSISTANT_MODES.length]
      saveSettings({ mode: next })
      update({ mode: next })
      publishSettings().catch(() => {
        // Окна перечитают настройки при следующем сохранении; режим уже в состоянии значка.
      })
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
      if (getModes().current() === 'window') {
        showMain()
        sendTo('window', IPC.openSection, 'memory')
      } else {
        void openPanelFor('memory')
      }
      return
    case 'window':
      hidePanel()
      getModes().set('window')
      return
    case 'settings':
      hidePanel()
      getModes().set('window')
      // Окно ещё может не быть показано: сообщение дойдёт до уже загруженного интерфейса.
      sendTo('window', IPC.openSection, 'settings')
      return
    case 'quit':
      app.quit()
      return
  }
}
