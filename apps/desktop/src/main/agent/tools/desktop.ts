import { execFile, spawn } from 'node:child_process'
import { MAX_TEXT_CHARS, findEditable, pressInWindow, typeIntoRef } from '../../context/input'
import { asData } from './files'
import { fail, invalid, num, ok, parsed, str } from './args'
import type { ParseResult, ToolDefinition, ToolResult } from './types'

/**
 * Инструменты интерфейса и приложений через agent-desktop (accessibility, без скриншотов).
 * Работа по ссылкам из снимка: сначала desktop_snapshot, потом click/type/scroll по ref.
 * Ссылки устаревают при изменении окна: тогда agent-desktop вернёт ошибку и нужен новый снимок.
 */

const TIMEOUT_MS = 20000
const ALLOWED_KEYS = ['return', 'escape', 'tab']
/**
 * Закрытие приложений и окон (cmd+q, cmd+w) не разрешаем. Проверяем нормализованную
 * комбинацию: модификаторы по алфавиту, клавиша последней (см. normalizeCombo).
 */
const BLOCKED_COMBOS =
  /^(.*\+)?cmd\+(.*\+)?(q|w)$|^alt\+ctrl\+(delete|del)$|^alt\+cmd\+(esc|escape)$/
const KEY_ALIASES: Record<string, string> = {
  command: 'cmd',
  option: 'alt',
  opt: 'alt',
  control: 'ctrl'
}
const SAFE_APP_NAME = /^[\p{L}\p{N} .-]{1,60}$/u
const MAX_SCRIPT_CHARS = 4000
const MAX_SCRIPT_OUTPUT = 1000
/** Ссылка из снимка: @<id снимка>:e<номер>. */
const REF = /^@\w+:e\d+$/
const DIRECTIONS = ['up', 'down', 'left', 'right']

interface AdRun {
  code: number | null
  out: string
  error?: string
}

interface AdResult {
  ok: boolean
  data?: unknown
  error?: string
}

/** Запуск agent-desktop. Текст для stdin передаётся через stdin, а не аргументом. */
function runAd(args: string[], stdin?: string): Promise<AdRun> {
  return new Promise((resolve) => {
    const child = spawn('agent-desktop', args)
    let out = ''
    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      child.kill('SIGKILL')
    }, TIMEOUT_MS)
    child.stdout.on('data', (c: Buffer) => (out += c.toString()))
    child.on('error', (error) => {
      clearTimeout(timer)
      resolve({ code: null, out, error: error.message.slice(0, 200) })
    })
    child.on('close', (code) => {
      clearTimeout(timer)
      resolve({ code, out, error: timedOut ? 'истекло время ожидания' : undefined })
    })
    child.stdin.on('error', () => undefined)
    if (stdin !== undefined) child.stdin.end(stdin, 'utf8')
    else child.stdin.end()
  })
}

/** Вызов agent-desktop с разбором JSON-ответа. */
async function ad(args: string[], stdin?: string): Promise<AdResult> {
  const run = await runAd(args, stdin)
  try {
    const parsedOut = JSON.parse(run.out) as {
      ok: boolean
      data?: unknown
      error?: { code?: string; message?: string }
    }
    return parsedOut.ok
      ? { ok: true, data: parsedOut.data }
      : {
          ok: false,
          error: `${parsedOut.error?.code ?? 'ОШИБКА'}: ${parsedOut.error?.message ?? 'не удалось'}`
        }
  } catch {
    return { ok: false, error: run.error ?? 'пустой или неверный ответ agent-desktop' }
  }
}

function result(
  res: AdResult,
  success: string,
  journal: string,
  failure = 'Не получилось'
): ToolResult {
  return res.ok ? ok(success, journal) : fail(`${failure}: ${res.error}`, journal)
}

const noArgs = { type: 'object', properties: {}, required: [], additionalProperties: false }

const needRef = (raw: Record<string, unknown>): ParseResult =>
  REF.test(str(raw, 'ref'))
    ? parsed(raw)
    : invalid('Нужна ссылка на элемент из снимка (вида @s1:e2).')

/** Текст как есть (без обрезки пробелов): его вводят в поле. */
const rawText = (args: Record<string, unknown>, key: string): string =>
  typeof args[key] === 'string' ? (args[key] as string) : ''

function checkText(text: string): string | null {
  if (!text.trim()) return 'Текст пустой.'
  if (text.length > MAX_TEXT_CHARS) return `Текст длиннее ${MAX_TEXT_CHARS} символов.`
  return null
}

/** Комбинация в едином виде: нижний регистр, без пробелов, синонимы, модификаторы по алфавиту. */
export function normalizeCombo(combo: string): string {
  const parts = combo
    .toLowerCase()
    .replace(/\s+/g, '')
    .split('+')
    .map((p) => KEY_ALIASES[p] ?? p)
  const key = parts.pop() ?? ''
  return [...[...new Set(parts)].sort(), key].join('+')
}

function preview(text: string, limit: number): string {
  return text.length > limit ? text.slice(0, limit) + '…' : text
}

interface SnapNode {
  role?: string
  name?: string
  value?: string
  ref_id?: string
  available_actions?: string[]
  children?: SnapNode[]
}

const desktopSnapshot: ToolDefinition = {
  spec: {
    name: 'desktop_snapshot',
    description:
      'Снять список элементов приложения или окна с ссылками (ref). Вызывай перед нажатием или вводом, ссылки работают только в своём снимке.',
    parameters: {
      type: 'object',
      properties: { app: { type: 'string' }, window_id: { type: 'string' } },
      required: [],
      additionalProperties: false
    }
  },
  risk: 'read',
  parse: parsed,
  describe: () => 'Действие «desktop_snapshot»',
  run: async (args, ctx) => {
    const app = str(args, 'app')
    // Как раньше: окно по умолчанию — то, с которым работал пользователь.
    const windowId = str(args, 'window_id') || ctx.foreground?.windowId || ''
    const target = windowId ? `окно ${windowId}` : app
    const journal = `desktop_snapshot: ${target || '—'}`
    const cli = ['snapshot', '-i', '--compact', '--timeout-ms', '5000']
    if (windowId) cli.push('--window-id', windowId)
    else if (app) cli.push('--app', app)
    else return fail('Укажите приложение или окно для снимка.', journal)
    const res = await ad(cli)
    if (!res.ok) return fail(`Снимок не получен: ${res.error}`, journal)
    const data = res.data as { tree?: SnapNode; snapshot_id?: string }
    const lines: string[] = []
    const walk = (n: SnapNode): void => {
      if (lines.length >= 150) return
      if (n.ref_id) {
        const label = (n.name || n.value || '').replace(/\s+/g, ' ').trim().slice(0, 80)
        const actions = (n.available_actions ?? []).slice(0, 3).join(', ')
        if (label || (n.available_actions ?? []).length) {
          lines.push(`${n.ref_id} | ${n.role ?? '?'} | ${label || '—'} | ${actions}`)
        }
      }
      for (const c of n.children ?? []) walk(c)
    }
    if (data.tree) walk(data.tree)
    const head = `Снимок ${data.snapshot_id ?? ''}. Ссылки действительны только для этого снимка.`
    return ok(
      asData(
        'Элементы (ссылка | роль | название | действия)',
        `${head}\n${lines.join('\n') || '(элементов нет)'}`
      ),
      journal
    )
  }
}

const desktopListWindows: ToolDefinition = {
  spec: {
    name: 'desktop_list_windows',
    description: 'Показать открытые окна (id, приложение, заголовок).',
    parameters: {
      type: 'object',
      properties: { app: { type: 'string' } },
      required: [],
      additionalProperties: false
    }
  },
  risk: 'read',
  parse: parsed,
  describe: () => 'Действие «desktop_list_windows»',
  run: async (args) => {
    const app = str(args, 'app')
    const journal = `desktop_list_windows${app ? `: ${app}` : ''}`
    const cli = ['list-windows']
    if (app) cli.push('--app', app)
    const res = await ad(cli)
    if (!res.ok) return fail(`Не получилось: ${res.error}`, journal)
    const data = res.data as { app_name: string; id: string; title: string; visible: boolean }[]
    const lines = data
      .filter((w) => w.visible)
      .map((w) => `${w.id} | ${w.app_name} | ${w.title.slice(0, 80)}`)
    return ok(
      asData('Окна (id | приложение | заголовок)', lines.join('\n') || '(окон нет)'),
      journal
    )
  }
}

const desktopClick: ToolDefinition = {
  spec: {
    name: 'desktop_click',
    description: 'Нажать элемент по ссылке из снимка (кнопка, ссылка, пункт меню).',
    parameters: {
      type: 'object',
      properties: { ref: { type: 'string' } },
      required: ['ref'],
      additionalProperties: false
    }
  },
  risk: 'act',
  parse: needRef,
  describe: (args, targetApp) =>
    `Нажать элемент ${str(args, 'ref')}${targetApp ? ` в «${targetApp}»` : ''}`,
  run: async (args) => {
    const ref = str(args, 'ref')
    const res = await ad(['click', ref, '--timeout-ms', '5000'])
    return result(res, 'Нажато.', `desktop_click: ${ref}`, 'Не нажалось')
  }
}

const desktopType: ToolDefinition = {
  spec: {
    name: 'desktop_type',
    description:
      'Ввести текст в поле по ссылке из снимка. Текст не отправляется сам: для отправки нужно отдельное нажатие клавиши.',
    parameters: {
      type: 'object',
      properties: {
        ref: { type: 'string' },
        text: { type: 'string', description: 'Текст, который нужно ввести' }
      },
      required: ['ref', 'text'],
      additionalProperties: false
    }
  },
  risk: 'act',
  parse: (raw) => {
    const refCheck = needRef(raw)
    if (!refCheck.ok) return refCheck
    const error = checkText(rawText(raw, 'text'))
    return error ? invalid(error) : parsed(raw)
  },
  describe: (args, targetApp) =>
    `Ввести текст «${preview(rawText(args, 'text'), 80)}» в элемент ${str(args, 'ref')}${targetApp ? ` в «${targetApp}»` : ''}`,
  run: async (args) => {
    const ref = str(args, 'ref')
    const journal = `desktop_type: ${ref}`
    const typed = await typeIntoRef(ref, rawText(args, 'text'))
    return typed ? ok('Текст введён.', journal) : fail('Не удалось ввести текст.', journal)
  }
}

const desktopScroll: ToolDefinition = {
  spec: {
    name: 'desktop_scroll',
    description: 'Прокрутить элемент по ссылке из снимка.',
    parameters: {
      type: 'object',
      properties: {
        ref: { type: 'string' },
        direction: { type: 'string', enum: DIRECTIONS },
        amount: { type: 'integer' }
      },
      required: ['ref'],
      additionalProperties: false
    }
  },
  risk: 'act',
  parse: needRef,
  describe: (args) => `Прокрутить элемент ${str(args, 'ref')}`,
  run: async (args) => {
    const ref = str(args, 'ref')
    const direction = DIRECTIONS.includes(str(args, 'direction')) ? str(args, 'direction') : 'down'
    const amount = Math.min(Math.max(num(args, 'amount', 3) || 3, 1), 20)
    const res = await ad(['scroll', ref, '--direction', direction, '--amount', String(amount)])
    return result(res, `Прокручено: ${direction}.`, `desktop_scroll: ${ref}`, 'Не прокрутилось')
  }
}

const desktopFocusWindow: ToolDefinition = {
  spec: {
    name: 'desktop_focus_window',
    description: 'Вывести окно на передний план по id.',
    parameters: {
      type: 'object',
      properties: { window_id: { type: 'string' } },
      required: ['window_id'],
      additionalProperties: false
    }
  },
  risk: 'act',
  parse: (raw) => (str(raw, 'window_id') ? parsed(raw) : invalid('Не указан id окна.')),
  describe: (args) => `Вывести окно ${str(args, 'window_id')} на передний план`,
  run: async (args) => {
    const windowId = str(args, 'window_id')
    const res = await ad(['focus-window', '--window-id', windowId])
    return result(res, 'Окно на переднем плане.', `desktop_focus_window: ${windowId}`)
  }
}

const desktopPress: ToolDefinition = {
  spec: {
    name: 'desktop_press',
    description:
      'Нажать клавишу или комбинацию в окне, например return, escape, tab, space, cmd+a, cmd+c, cmd+v, cmd+n.',
    parameters: {
      type: 'object',
      properties: { combo: { type: 'string' }, window_id: { type: 'string' } },
      required: ['combo'],
      additionalProperties: false
    }
  },
  risk: 'send',
  parse: (raw) => {
    const combo = str(raw, 'combo')
    if (!combo) return invalid('Не указана клавиша.')
    if (BLOCKED_COMBOS.test(normalizeCombo(combo)))
      return invalid('Эту комбинацию не выполняю: она может закрыть приложение.')
    return parsed(raw)
  },
  describe: (args, targetApp) =>
    `Нажать «${str(args, 'combo')}»${targetApp ? ` в «${targetApp}»` : ''}`,
  run: async (args, ctx) => {
    const combo = str(args, 'combo')
    const windowId = str(args, 'window_id') || ctx.foreground?.windowId
    // У press нет --timeout-ms; --headed нужен для физического нажатия.
    const res = await ad([
      '--headed',
      'press',
      combo,
      ...(windowId ? ['--window-id', windowId] : [])
    ])
    return result(res, `Нажато: ${combo}.`, `desktop_press: ${combo}`, 'Не нажалось')
  }
}

const clipboardGet: ToolDefinition = {
  spec: {
    name: 'clipboard_get',
    description: 'Прочитать текст из буфера обмена.',
    parameters: noArgs
  },
  risk: 'act',
  parse: parsed,
  describe: () => 'Прочитать буфер обмена (он может содержать пароли или личное)',
  run: async () => {
    const res = await ad(['clipboard-get'])
    if (!res.ok) return fail(`Не получилось: ${res.error}`, 'clipboard_get')
    return ok(asData('Буфер обмена', JSON.stringify(res.data).slice(0, 2000)), 'clipboard_get')
  }
}

const clipboardSet: ToolDefinition = {
  spec: {
    name: 'clipboard_set',
    description: 'Записать текст в буфер обмена.',
    parameters: {
      type: 'object',
      properties: { text: { type: 'string' } },
      required: ['text'],
      additionalProperties: false
    }
  },
  risk: 'act',
  parse: (raw) => (typeof raw.text === 'string' ? parsed(raw) : invalid('Не указан текст.')),
  describe: (args) => `Записать в буфер обмена: «${rawText(args, 'text').slice(0, 80)}»`,
  run: async (args) => {
    // Текст через stdin: в аргументах командной строки его видно другим процессам.
    const res = await ad(['clipboard-set', '--stdin'], rawText(args, 'text'))
    return result(res, 'Буфер обмена записан.', 'clipboard_set')
  }
}

const openApp: ToolDefinition = {
  spec: {
    name: 'open_app',
    description:
      'Открыть приложение на компьютере пользователя по его имени, например "Safari", "Calculator", "Notes". Используй только если пользователь явно попросил открыть приложение.',
    parameters: {
      type: 'object',
      properties: {
        app: { type: 'string', description: 'Имя приложения, как оно называется в macOS' }
      },
      required: ['app'],
      additionalProperties: false
    }
  },
  risk: 'act',
  parse: (raw) =>
    SAFE_APP_NAME.test(str(raw, 'app')) ? parsed(raw) : invalid('Некорректное имя приложения.'),
  describe: (args) => `Открыть приложение «${str(args, 'app')}»`,
  run: async (args) => {
    const app = str(args, 'app')
    const journal = `open_app: ${app}`
    const run = await runAd(['launch', '--timeout', '15000', app])
    try {
      const out = JSON.parse(run.out) as { ok: boolean; error?: { message?: string } }
      if (!out.ok)
        return fail(`Не удалось открыть «${app}»: ${out.error?.message ?? 'ошибка'}`, journal)
    } catch {
      // Не JSON — как раньше: успех, если процесс завершился без ошибки.
      if (run.error || run.code !== 0)
        return fail(
          `Не удалось открыть «${app}»: ${(run.error ?? `код ${run.code}`).slice(0, 120)}`,
          journal
        )
    }
    return ok(`Приложение «${app}» открыто.`, journal)
  }
}

const typeText: ToolDefinition = {
  spec: {
    name: 'type_text',
    description:
      'Ввести текст в поле ввода приложения, с которым работает пользователь. Используй, только если пользователь явно попросил написать или вставить текст. Текст не отправляется сам: для отправки нужен отдельный инструмент press_key.',
    parameters: {
      type: 'object',
      properties: {
        text: { type: 'string', description: 'Текст, который нужно ввести' }
      },
      required: ['text'],
      additionalProperties: false
    }
  },
  risk: 'act',
  parse: (raw) => {
    const error = checkText(rawText(raw, 'text'))
    return error ? invalid(error) : parsed(raw)
  },
  describe: (args, targetApp) =>
    `Ввести текст «${preview(rawText(args, 'text'), 80)}» в «${targetApp ?? 'окно'}»`,
  run: async (args, ctx) => {
    const fg = ctx.foreground
    if (!fg)
      return fail(
        'Не знаю, в каком окне вводить текст. Откройте Луну из окна, куда нужно писать.',
        'type_text: окно не известно'
      )
    const journal = `type_text: ${fg.app}`
    const field = await findEditable(fg.windowId).catch(() => null)
    if (!field)
      return fail(
        `В окне «${fg.app}» не нашла поле для ввода. Щёлкните в поле и повторите.`,
        journal
      )
    const typed = await typeIntoRef(field.ref, rawText(args, 'text'))
    return typed
      ? ok(`Текст введён в «${fg.app}».`, journal)
      : fail(`Не удалось ввести текст в «${fg.app}».`, journal)
  }
}

const pressKey: ToolDefinition = {
  spec: {
    name: 'press_key',
    description:
      'Нажать одну клавишу в приложении, с которым работает пользователь: return (отправить/подтвердить), escape, tab. Используй только если пользователь явно попросил нажать или отправить.',
    parameters: {
      type: 'object',
      properties: {
        key: { type: 'string', enum: ALLOWED_KEYS }
      },
      required: ['key'],
      additionalProperties: false
    }
  },
  risk: 'send',
  parse: (raw) =>
    ALLOWED_KEYS.includes(str(raw, 'key')) ? parsed(raw) : invalid('Эта клавиша не разрешена.'),
  describe: (args, targetApp) => {
    const key = str(args, 'key')
    return `Нажать «${key}» в «${targetApp ?? 'окне'}»${key === 'return' ? ' (может отправить сообщение)' : ''}`
  },
  run: async (args, ctx) => {
    const key = str(args, 'key')
    const fg = ctx.foreground
    if (!fg) return fail('Не знаю, в каком окне нажать клавишу.', `press_key: ${key}`)
    const journal = `press_key: ${key} в ${fg.app}`
    const pressed = await pressInWindow(key, fg.windowId)
    return pressed
      ? ok(`Клавиша «${key}» нажата в «${fg.app}».`, journal)
      : fail(`Не удалось нажать «${key}» в «${fg.app}».`, journal)
  }
}

/** AppleScript: управление приложениями macOS. Вывод обрезаем. */
function runAppleScript(script: string): Promise<ToolResult> {
  return new Promise((resolve) => {
    execFile(
      'osascript',
      ['-e', script],
      { timeout: 20000, maxBuffer: 1024 * 1024 },
      (error, stdout, stderr) => {
        if (error) {
          const reason = (stderr || error.message).trim().slice(0, 300)
          return resolve(fail(`Скрипт не выполнен: ${reason}`, 'run_applescript'))
        }
        const out = stdout.trim().slice(0, MAX_SCRIPT_OUTPUT)
        resolve(ok(out ? `Выполнено. Результат: ${out}` : 'Выполнено.', 'run_applescript'))
      }
    )
  })
}

const runAppleScriptTool: ToolDefinition = {
  spec: {
    name: 'run_applescript',
    description:
      'Выполнить AppleScript, чтобы управлять приложениями macOS: создать заметку, событие календаря, напоминание и т.п. Пример заметки: tell application "Notes" to make new note with properties {name:"Привет", body:"привет"}. Используй, когда пользователь просит что-то создать или изменить в приложении.',
    parameters: {
      type: 'object',
      properties: {
        script: { type: 'string', description: 'Текст AppleScript целиком' }
      },
      required: ['script'],
      additionalProperties: false
    }
  },
  risk: 'act',
  parse: (raw) => {
    const script = rawText(raw, 'script')
    return script.trim() && script.length <= MAX_SCRIPT_CHARS
      ? parsed(raw)
      : invalid(`Скрипт пустой или длиннее ${MAX_SCRIPT_CHARS} символов.`)
  },
  describe: (args) =>
    `Выполнить скрипт для приложений: «${preview(rawText(args, 'script'), 300).replace(/\s+/g, ' ')}»`,
  run: (args) => runAppleScript(rawText(args, 'script'))
}

export const DESKTOP_TOOLS: ToolDefinition[] = [
  desktopSnapshot,
  desktopListWindows,
  desktopClick,
  desktopType,
  desktopScroll,
  desktopFocusWindow,
  desktopPress,
  clipboardGet,
  clipboardSet,
  openApp,
  typeText,
  pressKey,
  runAppleScriptTool
]
