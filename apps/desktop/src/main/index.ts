import { app, BrowserWindow, globalShortcut } from 'electron'
import { electronApp, optimizer } from '@electron-toolkit/utils'
import { join } from 'node:path'
import { openMemoryStore } from './chat'
import { setExcludedApps } from './context/screen'
import { registerIpc } from './ipc'
import { toggleInput } from './menu-actions'
import { keyAccount, migrateLegacySecrets } from './secrets'
import { loadSettings } from './settings'
import { initState } from './state'
import { createOrbWindow, createPanelWindow } from './windows'
import { PROVIDERS } from '../shared/providers'

/** Горячая клавиша открытия ввода. В Electron это Option+Space на macOS. */
const HOTKEY = 'Alt+Space'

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
  registerIpc()
  createOrbWindow()
  createPanelWindow()

  const registered = globalShortcut.register(HOTKEY, toggleInput)
  if (!registered) {
    console.warn(
      `Горячая клавиша ${HOTKEY} не зарегистрирована. Проверьте раскладку и занятость сочетания.`
    )
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createOrbWindow()
      createPanelWindow()
    }
  })
})

app.on('will-quit', () => {
  globalShortcut.unregisterAll()
})

// На macOS приложение живёт, пока его не выключат явно (Cmd+Q или пункт «Выйти»).
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
