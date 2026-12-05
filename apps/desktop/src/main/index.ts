import { app, BrowserWindow, globalShortcut } from 'electron'
import { electronApp, optimizer } from '@electron-toolkit/utils'
import { join } from 'node:path'
import { openMemoryStore } from './chat'
import { setExcludedApps } from './context/screen'
import { registerIpc } from './ipc'
import { toggleInput } from './menu-actions'
import { ModeController, setModes, shouldCollapseOnResign } from './modes'
import { keyAccount, migrateLegacySecrets } from './secrets'
import { getSettings, loadSettings, saveSettings } from './settings'
import { initState, update } from './state'
import {
  broadcast,
  createMainWindow,
  createOrbWindow,
  createPanelWindow,
  getMainWindow,
  hideMain,
  hideOrb,
  hidePanel,
  orbSide,
  sendTo,
  setQuitting,
  showMain,
  showOrb
} from './windows'
import { HOTKEY_INPUT, HOTKEY_MODE } from '../shared/hotkeys'
import { IPC } from '../shared/luna'
import { PROVIDERS } from '../shared/providers'

/** Сохраняет настройки; сбой записи (диск, права) не должен стать необработанной ошибкой. */
function trySaveSettings(patch: Parameters<typeof saveSettings>[0]): void {
  try {
    saveSettings(patch)
  } catch (error) {
    console.warn('Настройки не сохранены:', error instanceof Error ? error.message : error)
  }
}

/** Создаёт все три окна: значок, панель и скрытое полное окно. */
function createWindows(): void {
  const settings = getSettings()
  createOrbWindow(settings.orbPosition, (orbPosition) => trySaveSettings({ orbPosition }))
  createPanelWindow()
  createMainWindow({
    bounds: settings.windowBounds,
    onCloseRequest: () => {
      // В режиме значка окно скрыто: красная кнопка просто прячет его (например, из свёрнутого).
      if (modes.current() === 'orb' && !modes.isTransitioning()) hideMain()
      else modes.set('orb')
    },
    onBoundsChanged: (windowBounds) => trySaveSettings({ windowBounds })
  })
}

let modes: ModeController

app.whenReady().then(async () => {
  electronApp.setAppUserModelId('com.luna.desktop')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  try {
    await migrateLegacySecrets(PROVIDERS.filter((p) => p.needsKey).map((p) => keyAccount(p.id)))
  } catch {
    // Запуск не блокируем; текст ошибки не логируем, чтобы не вывести ключ.
  }

  const settings = loadSettings()
  setExcludedApps(settings.excludedApps)
  initState(settings)
  openMemoryStore(join(app.getPath('userData'), 'memory.sqlite'))

  modes = new ModeController(settings.viewMode, {
    windows: {
      show: (mode) => (mode === 'orb' ? showOrb() : showMain()),
      hide: (mode) => {
        if (mode === 'orb') {
          hidePanel()
          hideOrb()
        } else {
          hideMain()
        }
      },
      askLeave: (mode) => sendTo(mode, IPC.modeLeave)
    },
    persist: (viewMode) => trySaveSettings({ viewMode }),
    // Вместе с режимом — сторона экрана, где был значок: оттуда растёт полное окно.
    notify: (mode) => broadcast(IPC.modeChanged, mode, orbSide()),
    setTimer: (fn, ms) => setTimeout(fn, ms),
    clearTimer: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>)
  })
  setModes(modes)
  registerIpc()
  createWindows()
  if (modes.current() === 'orb') showOrb()
  else showMain()

  const hotkeyErrors: string[] = []
  const bind = (accelerator: string, handler: () => void): void => {
    if (!globalShortcut.register(accelerator, handler)) {
      hotkeyErrors.push(accelerator)
      console.warn(
        `Горячая клавиша ${accelerator} не зарегистрирована. Проверьте раскладку и занятость сочетания.`
      )
    }
  }
  bind(HOTKEY_INPUT, toggleInput)
  bind(HOTKEY_MODE, () => modes.toggle())
  if (hotkeyErrors.length > 0) update({ hotkeyErrors })

  // Ушли в другую программу — полное окно сворачивается в значок; «поверх всех» только значок.
  app.on('did-resign-active', () => {
    const main = getMainWindow()
    const collapse = shouldCollapseOnResign({
      mode: modes.current(),
      transitioning: modes.isTransitioning(),
      mainVisible: main?.isVisible() ?? false,
      mainFullScreen: main?.isFullScreen() ?? false
    })
    if (collapse) modes.set('orb')
  })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindows()
      if (modes.current() === 'orb') showOrb()
      else showMain()
    } else if (modes.current() === 'orb') {
      // Клик по значку в Dock в режиме значка открывает полное окно.
      modes.set('window')
    }
  })
})

app.on('before-quit', () => setQuitting(true))

app.on('will-quit', () => {
  globalShortcut.unregisterAll()
})

// На macOS приложение живёт, пока его не выключат явно (Cmd+Q или пункт «Выйти»).
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
