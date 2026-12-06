import { BrowserWindow, session, type Session } from 'electron'
import { webWindowIds } from '../windows/common'
import { isBotCheck, normalizeHits, type WebHit, type WebPage } from '../agent/web-results'

/**
 * Встроенный браузер для поиска и чтения страниц: скрытое окно Chromium.
 * Отдельный сеанс в памяти (без куки пользователя и без записи на диск), без preload и Node,
 * разрешения и загрузки запрещены, новые окна не открываются.
 */
const PARTITION = 'luna-web'
const LOAD_TIMEOUT_MS = 20000
const EXTRACT_TIMEOUT_MS = 5000
/** Пауза после загрузки: страницам со скриптами нужно время дорисовать содержимое. */
const SETTLE_MS = 800
const SEARCH_URL = 'https://html.duckduckgo.com/html/?q='

const EXTRACT_HITS = `[...document.querySelectorAll('.result')].map((r) => {
  const a = r.querySelector('.result__a')
  return { title: a?.innerText, url: a?.href, snippet: r.querySelector('.result__snippet')?.innerText }
})`
const EXTRACT_PAGE = `({ url: location.href, title: document.title, text: document.body ? document.body.innerText : '' })`
const EXTRACT_BODY = `document.body ? document.body.innerText.slice(0, 2000) : ''`

let webSession: Session | null = null

function getSession(): Session {
  if (webSession) return webSession
  const ses = session.fromPartition(PARTITION)
  ses.setPermissionRequestHandler((_wc, _permission, callback) => callback(false))
  ses.setPermissionCheckHandler(() => false)
  ses.on('will-download', (event) => event.preventDefault())
  webSession = ses
  return ses
}

function timeout(ms: number): Promise<'timeout'> {
  return new Promise((resolve) => setTimeout(() => resolve('timeout'), ms))
}

const delay = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

/** Открывает адрес в скрытом окне, ждёт загрузки (или тайм-аута) и выполняет extract. */
async function withPage<T>(url: string, extract: (win: BrowserWindow) => Promise<T>): Promise<T> {
  const win = new BrowserWindow({
    show: false,
    width: 1280,
    height: 900,
    webPreferences: {
      session: getSession(),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false
    }
  })
  webWindowIds.add(win.id)
  win.webContents.setAudioMuted(true)
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  try {
    const loaded = win.loadURL(url).then(
      () => 'loaded' as const,
      (error: Error) => {
        // ERR_ABORTED: страница сама перешла дальше (редирект скриптом) — читаем то, что есть.
        if (/ERR_ABORTED/.test(error.message)) return 'loaded' as const
        throw error
      }
    )
    const outcome = await Promise.race([loaded, timeout(LOAD_TIMEOUT_MS)])
    if (outcome === 'timeout') win.webContents.stop()
    await delay(SETTLE_MS)
    const result = await Promise.race([extract(win), timeout(EXTRACT_TIMEOUT_MS)])
    if (result === 'timeout') throw new Error('страница не ответила вовремя')
    return result
  } finally {
    webWindowIds.delete(win.id)
    if (!win.isDestroyed()) win.destroy()
  }
}

/** Бесплатный поиск в интернете: DuckDuckGo в скрытом окне браузера. */
export async function browserSearch(query: string): Promise<WebHit[]> {
  return withPage(SEARCH_URL + encodeURIComponent(query), async (win) => {
    const hits = normalizeHits(await win.webContents.executeJavaScript(EXTRACT_HITS))
    if (hits.length === 0) {
      const body = String(await win.webContents.executeJavaScript(EXTRACT_BODY))
      if (isBotCheck(body)) throw new Error('DuckDuckGo попросил пройти проверку «вы не робот»')
    }
    return hits
  })
}

/** Видимый текст страницы после отрисовки скриптами. */
export async function readPage(url: string): Promise<WebPage> {
  return withPage(url, async (win) => {
    const raw = (await win.webContents.executeJavaScript(EXTRACT_PAGE)) as Partial<WebPage>
    return {
      url: String(raw.url ?? url),
      title: String(raw.title ?? ''),
      text: String(raw.text ?? '')
    }
  })
}
