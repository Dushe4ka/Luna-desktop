import { app, BrowserWindow, globalShortcut } from 'electron'
import { electronApp, optimizer } from '@electron-toolkit/utils'
import { join } from 'node:path'
import { openMemoryStore } from './chat'
import { setExcludedApps } from './context/screen'
import { registerIpc } from './ipc'
import { toggleInput } from './menu-actions'
import { ModeController, setModes } from './modes'
import { keyAccount, migrateLegacySecrets } from './secrets'
import { getSettings, loadSettings, saveSettings } from './settings'
import { initState, update } from './state'
import {
  broadcast,
  createMainWindow,
  createOrbWindow,
  createPanelWindow,
  hideMain,
  hideOrb,
  hidePanel,
  sendTo,
  setQuitting,
  showMain,
  showOrb
} from './windows'
import { IPC } from '../shared/luna'
import { PROVIDERS } from '../shared/providers'

/** Горячая клавиша открытия ввода. В Electron это Option+Space на macOS. */
const HOTKEY_INPUT = 'Alt+Space'
/** Переключение режимов «значок / окно»: Option+Shift+Space. */
const HOTKEY_MODE = 'Alt+Shift+Space'

/** Создаёт все три окна: значок, панель и скрытое полное окно. */
function createWindows(): void {
  const settings = getSettings()
  createOrbWindow(settings.orbPosition, (orbPosition) => saveSettings({ orbPosition }))
  createPanelWindow()
  createMainWindow({
    bounds: settings.windowBounds,
    onCloseRequest: () => {
      // В режиме значка окно скрыто: красная кнопка просто прячет его (например, из свёрнутого).
      if (modes.current() === 'orb' && !modes.isTransitioning()) hideMain()
      else modes.set('orb')
    },
    onBoundsChanged: (windowBounds) => saveSettings({ windowBounds })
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
    persist: (viewMode) => saveSettings({ viewMode }),
    notify: (mode) => broadcast(IPC.modeChanged, mode),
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

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindows()
      if (modes.current() === 'orb') showOrb()
      else showMain()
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
