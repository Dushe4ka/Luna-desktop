# План B: полное окно и два режима — план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Два взаимоисключающих режима (значок / полное окно) с горячей клавишей, кнопками и анимацией; сохраняемые беседы; полное окно-панель управления (чат, задачи, память, журнал, настройки по категориям); токены тем, тёмная и светлая темы, фон «Созвездия», ровные формы.

**Architecture:** Главный процесс получает хранилище бесед (SQLite, та же база), сервис активной беседы, контроллер режимов с протоколом «уйти → спрятать → показать» и IPC по областям. Интерфейс переходит на токены `tokens.css` и разбивается на виды (`views/orb`, `views/panel`, `views/main/*`), общие компоненты и хуки состояния. Чистая логика (беседы, режимы, группировка бесед, геометрия звёзд, чтение журнала) живёт в модулях без Electron и покрыта Vitest.

**Tech Stack:** Electron 44, electron-vite 6, React 19, TypeScript 5.9, `node:sqlite`, Vitest, CSS-переменные (без CSS-фреймворков), canvas 2D.

**Spec:** `docs/superpowers/specs/2026-11-26-full-window-redesign-design.md` (читать целиком перед задачей). Этап 0 (`docs/superpowers/plans/2026-11-26-stage0-stabilization.md`) уже в `main`.

## Global Constraints

- Все команды из `apps/desktop`. Проверка каждой задачи: `npm test`, `npm run typecheck`, `npx eslint src tests --quiet`, `npx prettier --check src tests`, `npx electron-vite build` — без ошибок.
- Тексты интерфейса и комментарии — на русском.
- Режимы: поле `viewMode: 'orb' | 'window'` (имя `mode` уже занято режимом «наблюдать/помогать»). ⌥⇧Space = `Alt+Shift+Space` — переключить режим; ⌥Space = `Alt+Space` — ввод (в `orb` — панель, в `window` — фокус поля ввода).
- Анимация смены режима ~250 мс, ease-out; ожидание «ушёл» — не дольше 300 мс; при `prefers-reduced-motion: reduce` — без анимации.
- Полное окно: минимум 720×520, `titleBarStyle: 'hiddenInset'`, красная кнопка закрытия → режим `orb` (не выход). Выход — пункт «Выйти» или ⌘Q.
- В `messages` пишется только чистый текст вопроса и итоговый ответ. Содержимое экрана и снимки — никогда.
- Название беседы — первые 48 символов первого запроса, обрезка по слову.
- Все цвета, радиусы, тени и отступы — CSS-переменные в `src/renderer/src/styles/tokens.css`. В компонентах нет литералов цвета.
- Контраст текста не ниже 4.5:1 в обеих темах.
- Формы: высота полей и кнопок 40 px, радиус 12 px, подпись над полем, фокус — кольцо 2 px акцентом, disabled — `opacity: .45` без смены размера, текст переносится, а не обрезается.
- Шрифт Inter (запас — системный). Шкала: 12 / 13 / 14 / 16 / 20 / 28. Отступы кратны 4.
- Фон «Созвездия»: 40 / 64 / 90 звёзд для «мало / средне / много» (по умолчанию «средне»); линии между звёздами ближе 24% меньшей стороны; связь с курсором в радиусе ×1.4; только за лентой чата; пауза при скрытом окне; при reduced motion — один кадр.
- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true` у всех окон.
- UI-работа по правилам автора: перед выбором цветов/шрифтов — `ui-ux-pro-max` (скрипт `python3 ~/.claude/skills/ui-ux-pro-max/scripts/search.py`), перед показом готового — скилы `critique` и `polish` (задача 12).
- Каждый коммит заканчивается строками `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` и `Claude-Session: https://claude.ai/code/session_01W9XZHmUyMaj3EvoEhWYehU`.

## Review Focus

1. Первое сообщение после запуска, когда активной беседы нет (или её удалили): беседа создаётся сама, ответ сохраняется в неё — тест в задаче 2.
2. Двойное нажатие ⌥⇧Space во время анимации: режим не «застревает», на экране ровно одно окно — тест в задаче 3.
3. Окно не ответило «ушло» (свёрнуто, повисло): переключение всё равно происходит через 300 мс — тест в задаче 3.
4. Удаление активной беседы: активной становится «нет», следующая реплика создаёт новую; сообщения удалённой исчезают — тест в задаче 1 и 2.
5. Повреждённая строка в журнале действий: экран журнала показывает остальные записи — тест в задаче 4.

---

## Карта файлов

| Файл | Ответственность | Задача |
|---|---|---|
| `src/main/conversations/store.ts` | таблицы бесед и сообщений | 1 |
| `src/main/conversations/service.ts` | активная беседа, название, история для модели | 2 |
| `src/main/chat.ts` (правка) | ход пишет в беседу вместо ленты в памяти | 2 |
| `src/main/modes.ts` | контроллер режимов | 3 |
| `src/main/windows/{orb,panel,main-window,common}.ts` | окна (вместо `windows.ts`) | 3 |
| `src/main/journal.ts` (правка) | чтение последних записей | 4 |
| `src/main/ipc/{chat,conversations,memory,journal,settings,modes,index}.ts` | IPC по областям (вместо `ipc.ts`) | 4 |
| `src/shared/types.ts`, `src/shared/luna.ts`, `src/preload/index.ts` | типы, каналы, мост | 1–4 |
| `src/shared/ui/conversation-groups.ts` | «Сегодня/Вчера/Ранее» | 6 |
| `src/shared/ui/constellation.ts` | геометрия звёзд | 7 |
| `src/renderer/src/styles/*.css` | токены, база, области | 5 |
| `src/renderer/src/state/*.ts` | хуки состояния | 5 |
| `src/renderer/src/components/*` | кнопка, поле, выбор, иконки, карточка подтверждения, ответ, фон | 5, 7 |
| `src/renderer/src/views/orb/*`, `views/panel/*` | значок и панель на токенах | 11 |
| `src/renderer/src/views/main/*` | оболочка, чат, задачи, память, журнал, настройки | 6, 8, 9, 10 |

Удаляются после переноса: `src/main/windows.ts`, `src/main/ipc.ts`, `src/renderer/src/assets/main.css`, `src/renderer/src/components/{OrbView,PanelView,MainWindow}.tsx`, лента в памяти (`getTranscript`, `addToTranscript`, `TranscriptItem`, каналы `transcript*`).

---

### Task 1: Хранилище бесед

**Files:**
- Create: `apps/desktop/src/main/conversations/store.ts`
- Create: `apps/desktop/tests/main/conversations/store.test.ts`
- Modify: `apps/desktop/src/main/memory/store.ts` (открыть доступ к соединению: `get database(): DatabaseSync`)

**Interfaces:**
- Produces:
```ts
export interface Conversation { id: string; title: string; summary: string; createdAt: string; updatedAt: string }
export interface Message { id: number; conversationId: string; role: 'user' | 'assistant'; text: string; createdAt: string }
export class ConversationStore {
  constructor(db: DatabaseSync)
  create(title: string, now?: string): Conversation
  get(id: string): Conversation | null
  list(): Conversation[]                         // по updated_at убыв.
  rename(id: string, title: string): Conversation | null
  delete(id: string): void                      // каскадом сообщения
  addMessage(conversationId: string, role: 'user' | 'assistant', text: string, now?: string): Message
  messages(conversationId: string, limit?: number): Message[]   // последние limit, в хронологическом порядке
  setSummary(id: string, summary: string): void
  countMessages(conversationId: string): number
  deleteOldestMessages(conversationId: string, count: number): void
}
```

- [ ] **Step 1: Тест**

`tests/main/conversations/store.test.ts`:
```ts
import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it } from 'vitest'
import { ConversationStore } from '../../../src/main/conversations/store'

let store: ConversationStore
beforeEach(() => {
  store = new ConversationStore(new DatabaseSync(':memory:'))
})

describe('ConversationStore', () => {
  it('создаёт, находит и сортирует по последнему изменению', () => {
    const a = store.create('Первая', '2026-12-01T10:00:00.000Z')
    const b = store.create('Вторая', '2026-12-02T10:00:00.000Z')
    store.addMessage(a.id, 'user', 'привет', '2026-12-03T10:00:00.000Z')
    expect(store.list().map((c) => c.id)).toEqual([a.id, b.id])
    expect(store.get(b.id)?.title).toBe('Вторая')
  })
  it('переименовывает; несуществующую — null', () => {
    const a = store.create('Старое')
    expect(store.rename(a.id, 'Новое')?.title).toBe('Новое')
    expect(store.rename('нет', 'x')).toBeNull()
  })
  it('удаляет беседу вместе с сообщениями', () => {
    const a = store.create('x')
    store.addMessage(a.id, 'user', 'один')
    store.delete(a.id)
    expect(store.get(a.id)).toBeNull()
    expect(store.messages(a.id)).toEqual([])
  })
  it('возвращает последние limit сообщений в хронологическом порядке', () => {
    const a = store.create('x')
    for (let i = 1; i <= 5; i++) store.addMessage(a.id, i % 2 ? 'user' : 'assistant', `m${i}`)
    expect(store.messages(a.id, 3).map((m) => m.text)).toEqual(['m3', 'm4', 'm5'])
    expect(store.countMessages(a.id)).toBe(5)
  })
  it('удаляет самые старые сообщения при сжатии и хранит сводку', () => {
    const a = store.create('x')
    for (let i = 1; i <= 4; i++) store.addMessage(a.id, 'user', `m${i}`)
    store.deleteOldestMessages(a.id, 2)
    store.setSummary(a.id, 'сводка')
    expect(store.messages(a.id).map((m) => m.text)).toEqual(['m3', 'm4'])
    expect(store.get(a.id)?.summary).toBe('сводка')
  })
  it('отклоняет неверную роль на уровне базы', () => {
    const a = store.create('x')
    expect(() => store.addMessage(a.id, 'system' as 'user', 'x')).toThrow()
  })
})
```

- [ ] **Step 2: Запустить — падает**

Run: `npx vitest run tests/main/conversations/store.test.ts`
Expected: FAIL, модуль не найден.

- [ ] **Step 3: Реализация**

`src/main/conversations/store.ts`:
```ts
import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'

/** Беседы и их сообщения (спека §4). Та же база memory.sqlite. Содержимое экрана сюда не пишется. */
export interface Conversation {
  id: string
  title: string
  summary: string
  createdAt: string
  updatedAt: string
}

export interface Message {
  id: number
  conversationId: string
  role: 'user' | 'assistant'
  text: string
  createdAt: string
}

interface ConversationRow {
  id: string
  title: string
  summary: string
  created_at: string
  updated_at: string
}

interface MessageRow {
  id: number
  conversation_id: string
  role: 'user' | 'assistant'
  text: string
  created_at: string
}

const toConversation = (r: ConversationRow): Conversation => ({
  id: r.id,
  title: r.title,
  summary: r.summary,
  createdAt: r.created_at,
  updatedAt: r.updated_at
})

const toMessage = (r: MessageRow): Message => ({
  id: r.id,
  conversationId: r.conversation_id,
  role: r.role,
  text: r.text,
  createdAt: r.created_at
})

export class ConversationStore {
  constructor(private readonly db: DatabaseSync) {
    db.exec(`
      PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS conversations (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        summary TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
        role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
        text TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS messages_by_conversation ON messages(conversation_id, id);
    `)
  }

  create(title: string, now = new Date().toISOString()): Conversation {
    const c: Conversation = { id: randomUUID(), title, summary: '', createdAt: now, updatedAt: now }
    this.db
      .prepare('INSERT INTO conversations (id, title, summary, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
      .run(c.id, c.title, c.summary, c.createdAt, c.updatedAt)
    return c
  }

  get(id: string): Conversation | null {
    const row = this.db.prepare('SELECT * FROM conversations WHERE id = ?').get(id) as
      | ConversationRow
      | undefined
    return row ? toConversation(row) : null
  }

  list(): Conversation[] {
    const rows = this.db
      .prepare('SELECT * FROM conversations ORDER BY updated_at DESC, created_at DESC')
      .all() as unknown as ConversationRow[]
    return rows.map(toConversation)
  }

  rename(id: string, title: string): Conversation | null {
    this.db.prepare('UPDATE conversations SET title = ? WHERE id = ?').run(title, id)
    return this.get(id)
  }

  delete(id: string): void {
    this.db.prepare('DELETE FROM messages WHERE conversation_id = ?').run(id)
    this.db.prepare('DELETE FROM conversations WHERE id = ?').run(id)
  }

  addMessage(
    conversationId: string,
    role: 'user' | 'assistant',
    text: string,
    now = new Date().toISOString()
  ): Message {
    const info = this.db
      .prepare('INSERT INTO messages (conversation_id, role, text, created_at) VALUES (?, ?, ?, ?)')
      .run(conversationId, role, text, now)
    this.db.prepare('UPDATE conversations SET updated_at = ? WHERE id = ?').run(now, conversationId)
    return { id: Number(info.lastInsertRowid), conversationId, role, text, createdAt: now }
  }

  messages(conversationId: string, limit = 500): Message[] {
    const rows = this.db
      .prepare('SELECT * FROM messages WHERE conversation_id = ? ORDER BY id DESC LIMIT ?')
      .all(conversationId, limit) as unknown as MessageRow[]
    return rows.reverse().map(toMessage)
  }

  setSummary(id: string, summary: string): void {
    this.db.prepare('UPDATE conversations SET summary = ? WHERE id = ?').run(summary, id)
  }

  countMessages(conversationId: string): number {
    const row = this.db
      .prepare('SELECT COUNT(*) AS n FROM messages WHERE conversation_id = ?')
      .get(conversationId) as { n: number }
    return row.n
  }

  deleteOldestMessages(conversationId: string, count: number): void {
    this.db
      .prepare(
        'DELETE FROM messages WHERE id IN (SELECT id FROM messages WHERE conversation_id = ? ORDER BY id ASC LIMIT ?)'
      )
      .run(conversationId, count)
  }
}
```
В `MemoryStore` добавить геттер `get database(): DatabaseSync { return this.db }`.

- [ ] **Step 4: Тесты проходят**

Run: `npx vitest run tests/main/conversations/store.test.ts`
Expected: PASS, 6 тестов.

- [ ] **Step 5: Коммит**
```bash
git add -A apps/desktop && git commit -m "Хранилище бесед и сообщений в SQLite"
```

---

### Task 2: Сервис бесед и подключение к ходу

**Files:**
- Create: `apps/desktop/src/main/conversations/service.ts`
- Create: `apps/desktop/tests/main/conversations/service.test.ts`
- Modify: `apps/desktop/src/main/settings.ts` (поле `activeConversationId: string | null`, по умолчанию `null`)
- Modify: `apps/desktop/src/main/chat.ts` (история и сводка — из активной беседы; лента в памяти удаляется)
- Modify: `apps/desktop/src/main/state.ts` (удалить `transcript`, `getTranscript`, `addToTranscript`)
- Modify: `apps/desktop/src/shared/luna.ts` (удалить `TranscriptItem`, `transcriptGet`, `transcript`; добавить типы бесед)
- Modify: `apps/desktop/tests/main/chat.test.ts`, `tests/main/pause.test.ts` (под новые зависимости)

**Interfaces:**
- Consumes: `ConversationStore`, `Conversation`, `Message` (задача 1); `HISTORY_LIMIT` из `agent/turn.ts`; `ChatMessage` из `agent/types.ts`.
- Produces (`service.ts`):
```ts
export const TITLE_LIMIT = 48
export function makeTitle(text: string): string
export interface ConversationServiceDeps {
  store: ConversationStore
  getActiveId(): string | null
  setActiveId(id: string | null): void
  onChanged(): void            // разослать conv:changed
}
export class ConversationService {
  constructor(deps: ConversationServiceDeps)
  activeId(): string | null      // null, если сохранённый id не найден в базе
  create(): Conversation         // пустая «Новая беседа», становится активной
  select(id: string): boolean
  rename(id: string, title: string): boolean    // пустое название — false
  remove(id: string): void       // если активная — активной становится null
  list(): Conversation[]
  messages(id: string): Message[]
  /** Активная беседа для нового запроса; создаёт её с названием из текста, если нет. Пустую «Новую беседу» переименовывает по первому запросу. */
  ensureForRequest(userText: string): Conversation
  /** История для модели: последние limit сообщений активной беседы. */
  history(id: string, limit: number): ChatMessage[]
  summary(id: string): string
  appendExchange(id: string, userText: string, reply: string): void
  /** Сжатие: если сообщений больше 2×keep — отдать старые для сводки и удалить их. */
  takeForCompression(id: string, keep: number): ChatMessage[]
  setSummary(id: string, summary: string): void
}
```
- Produces (`shared/luna.ts`): `ConversationItem { id: string; title: string; updatedAt: string }`, `MessageItem { id: number; role: 'user' | 'assistant'; text: string; createdAt: string }`, `ConversationsState { activeId: string | null; items: ConversationItem[] }`.

- [ ] **Step 1: Тест**

`tests/main/conversations/service.test.ts`:
```ts
import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it } from 'vitest'
import { ConversationService, makeTitle } from '../../../src/main/conversations/service'
import { ConversationStore } from '../../../src/main/conversations/store'

let active: string | null
let changed: number
let svc: ConversationService
beforeEach(() => {
  active = null
  changed = 0
  svc = new ConversationService({
    store: new ConversationStore(new DatabaseSync(':memory:')),
    getActiveId: () => active,
    setActiveId: (id) => (active = id),
    onChanged: () => changed++
  })
})

describe('makeTitle', () => {
  it('короткий текст — целиком, без лишних пробелов', () => {
    expect(makeTitle('  Привет,   Луна  ')).toBe('Привет, Луна')
  })
  it('длинный — до 48 символов по границе слова с многоточием', () => {
    const t = makeTitle('Найди в почте письмо от бухгалтерии про отчёт за ноябрь и ответь им')
    expect(t.length).toBeLessThanOrEqual(49)
    expect(t.endsWith('…')).toBe(true)
    expect(t).toBe('Найди в почте письмо от бухгалтерии про отчёт…')
  })
  it('пустой текст — «Новая беседа»', () => {
    expect(makeTitle('   ')).toBe('Новая беседа')
  })
})

describe('ConversationService', () => {
  it('первый запрос без активной беседы создаёт её с названием из текста', () => {
    const c = svc.ensureForRequest('Составь план на неделю')
    expect(active).toBe(c.id)
    expect(c.title).toBe('Составь план на неделю')
    expect(changed).toBeGreaterThan(0)
  })
  it('«Новая беседа» получает название по первому запросу', () => {
    const c = svc.create()
    expect(c.title).toBe('Новая беседа')
    const same = svc.ensureForRequest('Переведи письмо')
    expect(same.id).toBe(c.id)
    expect(same.title).toBe('Переведи письмо')
  })
  it('пишет обмен и отдаёт историю для модели', () => {
    const c = svc.ensureForRequest('вопрос')
    svc.appendExchange(c.id, 'вопрос', 'ответ')
    expect(svc.history(c.id, 24)).toEqual([
      { role: 'user', content: 'вопрос' },
      { role: 'assistant', content: 'ответ' }
    ])
  })
  it('удаление активной беседы сбрасывает активную', () => {
    const c = svc.ensureForRequest('x')
    svc.remove(c.id)
    expect(active).toBeNull()
    expect(svc.activeId()).toBeNull()
    expect(svc.list()).toEqual([])
  })
  it('неизвестный сохранённый id считается отсутствием активной', () => {
    active = 'удалённая-раньше'
    expect(svc.activeId()).toBeNull()
    const c = svc.ensureForRequest('новый')
    expect(active).toBe(c.id)
  })
  it('сжатие отдаёт старые сообщения и оставляет keep последних', () => {
    const c = svc.ensureForRequest('x')
    for (let i = 0; i < 6; i++) svc.appendExchange(c.id, `q${i}`, `a${i}`)
    const old = svc.takeForCompression(c.id, 4)
    expect(old.map((m) => m.content)).toEqual(['q0', 'a0', 'q1', 'a1', 'q2', 'a2', 'q3', 'a3'])
    expect(svc.history(c.id, 24).map((m) => m.content)).toEqual(['q4', 'a4', 'q5', 'a5'])
    expect(svc.takeForCompression(c.id, 4)).toEqual([])
  })
  it('переименование: пустое название не принимается', () => {
    const c = svc.create()
    expect(svc.rename(c.id, '   ')).toBe(false)
    expect(svc.rename(c.id, 'Отчёт')).toBe(true)
  })
})
```

- [ ] **Step 2: Запустить — падает**

Run: `npx vitest run tests/main/conversations/service.test.ts`
Expected: FAIL.

- [ ] **Step 3: Реализация `service.ts`**

```ts
import type { ChatMessage } from '../agent/types'
import type { Conversation, ConversationStore, Message } from './store'

export const TITLE_LIMIT = 48
const NEW_TITLE = 'Новая беседа'

/** Название беседы: первые 48 символов запроса, обрезка по слову. */
export function makeTitle(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (!clean) return NEW_TITLE
  if (clean.length <= TITLE_LIMIT) return clean
  const cut = clean.slice(0, TITLE_LIMIT)
  const space = cut.lastIndexOf(' ')
  return `${(space > 20 ? cut.slice(0, space) : cut).replace(/[\s,.;:—-]+$/, '')}…`
}

export interface ConversationServiceDeps {
  store: ConversationStore
  getActiveId(): string | null
  setActiveId(id: string | null): void
  onChanged(): void
}

/** Активная беседа, названия и история для модели (спека §4). */
export class ConversationService {
  constructor(private readonly deps: ConversationServiceDeps) {}

  activeId(): string | null {
    const id = this.deps.getActiveId()
    return id && this.deps.store.get(id) ? id : null
  }

  create(): Conversation {
    const c = this.deps.store.create(NEW_TITLE)
    this.deps.setActiveId(c.id)
    this.deps.onChanged()
    return c
  }

  select(id: string): boolean {
    if (!this.deps.store.get(id)) return false
    this.deps.setActiveId(id)
    this.deps.onChanged()
    return true
  }

  rename(id: string, title: string): boolean {
    const clean = title.replace(/\s+/g, ' ').trim().slice(0, 120)
    if (!clean || !this.deps.store.rename(id, clean)) return false
    this.deps.onChanged()
    return true
  }

  remove(id: string): void {
    this.deps.store.delete(id)
    if (this.deps.getActiveId() === id) this.deps.setActiveId(null)
    this.deps.onChanged()
  }

  list(): Conversation[] {
    return this.deps.store.list()
  }

  messages(id: string): Message[] {
    return this.deps.store.messages(id)
  }

  ensureForRequest(userText: string): Conversation {
    const id = this.activeId()
    const current = id ? this.deps.store.get(id) : null
    if (current) {
      if (current.title === NEW_TITLE && this.deps.store.countMessages(current.id) === 0) {
        const renamed = this.deps.store.rename(current.id, makeTitle(userText)) ?? current
        this.deps.onChanged()
        return renamed
      }
      return current
    }
    const created = this.deps.store.create(makeTitle(userText))
    this.deps.setActiveId(created.id)
    this.deps.onChanged()
    return created
  }

  history(id: string, limit: number): ChatMessage[] {
    return this.deps.store.messages(id, limit).map((m) => ({ role: m.role, content: m.text }))
  }

  summary(id: string): string {
    return this.deps.store.get(id)?.summary ?? ''
  }

  appendExchange(id: string, userText: string, reply: string): void {
    this.deps.store.addMessage(id, 'user', userText)
    this.deps.store.addMessage(id, 'assistant', reply)
    this.deps.onChanged()
  }

  takeForCompression(id: string, keep: number): ChatMessage[] {
    const total = this.deps.store.countMessages(id)
    if (total <= keep * 2) return []
    const old = this.deps.store.messages(id, total).slice(0, total - keep)
    this.deps.store.deleteOldestMessages(id, old.length)
    return old.map((m) => ({ role: m.role, content: m.text }))
  }

  setSummary(id: string, summary: string): void {
    this.deps.store.setSummary(id, summary)
  }
}
```
Ошибка в тесте сжатия: при `keep=4` и 12 сообщениях условие `total <= keep*2` (12 ≤ 8) ложно → отдаёт 8 старых, остаётся 4. Повторный вызов: 4 ≤ 8 → `[]`. Совпадает с тестом.

- [ ] **Step 4: Подключение к ходу (`chat.ts`)**

- Удалить модульные `history` и `conversationSummary`.
- Создать сервис в `openMemoryStore`: `conversations = new ConversationService({ store: new ConversationStore(db.database), getActiveId: () => getSettings().activeConversationId, setActiveId: (id) => saveSettings({ activeConversationId: id }), onChanged: broadcastConversations })`. Экспорт `getConversations(): ConversationService | null`.
- `broadcastConversations()` рассылает во все окна `IPC.convChanged` с `ConversationsState` (`activeId`, `items: list().map(c => ({ id, title, updatedAt }))`) и `IPC.convMessages` с сообщениями активной беседы (`MessageItem[]`).
- В `submit` после проверки провайдера: `const conv = conversations?.ensureForRequest(trimmed)`. Если база недоступна (`conversations === null`) — работать как раньше с локальным массивом истории на один процесс (спека §9) и показать один раз `screenNote: 'Беседы не сохраняются: база недоступна.'`.
- В `runTurn` передать `history: conv ? conversations.history(conv.id, HISTORY_LIMIT) : fallbackHistory`. Ход дописывает в переданный массив сам; в базу пишем явно после успешного хода: `conversations.appendExchange(conv.id, trimmed, reply)`.
- Сводка: в `memoryContext` брать `conversations.summary(conv.id)`. `compressIfLong(current, convId)`: `const old = conversations.takeForCompression(convId, HISTORY_LIMIT)`; если не пусто — `setSummary(convId, await summarizeHistory(current, summary, old))`. Флаг `compressing` сохраняется.
- Ошибка провайдера и ошибка модели: в беседу пишется обмен `appendExchange(conv.id, trimmed, message)` (вопрос и текст ошибки), как было в ленте.
- Удалить `addToTranscript`/`getTranscript` из `state.ts` и всех вызовов; удалить `TranscriptItem`, `IPC.transcriptGet`, `IPC.transcript` из `shared/luna.ts`; в `preload` и `ipc.ts` убрать `getTranscript`/`onTranscript` и обработчик. В `MainWindow.tsx` чтение ленты заменить на `useState<MessageItem[]>([])` (полное окно переписывается в задачах 6–8, каналы бесед появляются в задаче 4), чтобы сборка проходила.
- Поправить `tests/main/chat.test.ts` и `tests/main/pause.test.ts`: моки `state` без транскрипта; тест «ошибка провайдера попадает в беседу» проверяет `appendExchange`.

- [ ] **Step 5: Проверка и коммит**

Run: `npm test && npm run typecheck && npx eslint src tests --quiet && npx electron-vite build`
Expected: PASS.
```bash
git add -A apps/desktop && git commit -m "Беседы: активная беседа, история и сводка для модели из базы"
```

---

### Task 3: Режимы «значок / окно» и окна по модулям

**Files:**
- Create: `apps/desktop/src/main/modes.ts`
- Create: `apps/desktop/tests/main/modes.test.ts`
- Create: `apps/desktop/src/main/windows/common.ts`, `windows/orb.ts`, `windows/panel.ts`, `windows/main-window.ts`, `windows/index.ts`
- Delete: `apps/desktop/src/main/windows.ts`
- Modify: `apps/desktop/src/shared/types.ts` (`VIEW_MODES`, `ViewMode`)
- Modify: `apps/desktop/src/main/settings.ts` (`viewMode: ViewMode` = `'orb'`, `orbPosition: { x: number; y: number } | null` = `null`, `windowBounds: { x: number; y: number; width: number; height: number } | null` = `null`; `sanitize` проверяет числа через `Number.isFinite`)
- Modify: `apps/desktop/src/main/index.ts` (горячие клавиши, запуск в последнем режиме)
- Modify: `apps/desktop/src/main/menu-actions.ts` (`window` → `modes.set('window')`; `toggleInput` с учётом режима)

**Interfaces:**
- Produces (`modes.ts`):
```ts
export const LEAVE_TIMEOUT_MS = 300
export interface ModeWindows {
  show(mode: ViewMode): void           // показать окно режима (с анимацией входа в нём самом)
  hide(mode: ViewMode): void           // спрятать окно режима
  askLeave(mode: ViewMode): void       // послать окну режима «уйти» (IPC mode:leave)
}
export interface ModeDeps {
  windows: ModeWindows
  persist(mode: ViewMode): void
  notify(mode: ViewMode): void         // разослать mode:changed
  setTimer(fn: () => void, ms: number): unknown
  clearTimer(handle: unknown): void
}
export class ModeController {
  constructor(initial: ViewMode, deps: ModeDeps)
  current(): ViewMode
  set(target: ViewMode): void
  toggle(): void
  leaveDone(from: ViewMode): void      // окно сообщило, что анимация ухода закончена
}
```
- Produces (`windows/index.ts`): `createOrbWindow()`, `createPanelWindow()`, `showPanel(view)`, `hidePanel()`, `isPanelVisible()`, `dragBy(dx, dy)`, `getMainWindow(): BrowserWindow | null`, `createMainWindow(onCloseRequest: () => void): BrowserWindow`, `showMain()`, `hideMain()`, `showOrb()`, `hideOrb()`, `sendTo(mode: ViewMode, channel: string, ...args: unknown[])`, `allWindows()`.
- IPC каналы (добавить в `IPC`): `modeGet: 'luna:mode-get'`, `modeToggle: 'luna:mode-toggle'`, `modeSet: 'luna:mode-set'`, `modeChanged: 'luna:mode-changed'`, `modeLeave: 'luna:mode-leave'`, `modeLeaveDone: 'luna:mode-leave-done'`, `focusInput: 'luna:focus-input'`, `openSection: 'luna:open-section'`.

- [ ] **Step 1: Тест контроллера**

`tests/main/modes.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import { LEAVE_TIMEOUT_MS, ModeController, type ModeDeps } from '../../src/main/modes'
import type { ViewMode } from '../../src/shared/types'

function setup(initial: ViewMode = 'orb'): {
  c: ModeController
  log: string[]
  fire: () => void
  persisted: ViewMode[]
} {
  const log: string[] = []
  const persisted: ViewMode[] = []
  let pending: (() => void) | null = null
  const deps: ModeDeps = {
    windows: {
      show: (m) => log.push(`show:${m}`),
      hide: (m) => log.push(`hide:${m}`),
      askLeave: (m) => log.push(`leave:${m}`)
    },
    persist: (m) => persisted.push(m),
    notify: (m) => log.push(`notify:${m}`),
    setTimer: (fn, ms) => {
      expect(ms).toBe(LEAVE_TIMEOUT_MS)
      pending = fn
      return 1
    },
    clearTimer: () => (pending = null)
  }
  return {
    c: new ModeController(initial, deps),
    log,
    persisted,
    fire: () => {
      const fn = pending
      pending = null
      fn?.()
    }
  }
}

describe('ModeController', () => {
  it('orb → window: просит значок уйти, после ответа прячет его и показывает окно', () => {
    const { c, log, persisted } = setup('orb')
    c.toggle()
    expect(log).toEqual(['leave:orb'])
    c.leaveDone('orb')
    expect(log).toEqual(['leave:orb', 'hide:orb', 'show:window', 'notify:window'])
    expect(c.current()).toBe('window')
    expect(persisted).toEqual(['window'])
  })
  it('если окно не ответило за 300 мс — переключает по таймеру', () => {
    const { c, log, fire } = setup('window')
    c.set('orb')
    fire()
    expect(log).toEqual(['leave:window', 'hide:window', 'show:orb', 'notify:orb'])
  })
  it('повторное нажатие во время анимации игнорируется, режим не застревает', () => {
    const { c, log } = setup('orb')
    c.toggle()
    c.toggle()
    c.leaveDone('orb')
    expect(c.current()).toBe('window')
    expect(log.filter((l) => l.startsWith('show:'))).toEqual(['show:window'])
    c.toggle()
    c.leaveDone('window')
    expect(c.current()).toBe('orb')
  })
  it('запоздалый leaveDone от прошлого перехода не меняет режим', () => {
    const { c, log, fire } = setup('orb')
    c.toggle()
    fire()
    c.leaveDone('orb')
    expect(log.filter((l) => l.startsWith('show:'))).toEqual(['show:window'])
  })
  it('set в текущий режим ничего не делает', () => {
    const { c, log } = setup('orb')
    c.set('orb')
    expect(log).toEqual([])
  })
})
```

- [ ] **Step 2: Запустить — падает**

Run: `npx vitest run tests/main/modes.test.ts`
Expected: FAIL.

- [ ] **Step 3: `modes.ts`**

```ts
import type { ViewMode } from '../shared/types'

/** Сколько ждём, пока окно доиграет анимацию ухода (спека §3, §9). */
export const LEAVE_TIMEOUT_MS = 300

export interface ModeWindows {
  show(mode: ViewMode): void
  hide(mode: ViewMode): void
  askLeave(mode: ViewMode): void
}

export interface ModeDeps {
  windows: ModeWindows
  persist(mode: ViewMode): void
  notify(mode: ViewMode): void
  setTimer(fn: () => void, ms: number): unknown
  clearTimer(handle: unknown): void
}

/**
 * Один режим на экране: значок или полное окно. Переход: окно-источник играет «уход»,
 * сообщает о завершении (или истекает таймаут), затем прячем его и показываем другое.
 */
export class ModeController {
  private mode: ViewMode
  private transition: { from: ViewMode; to: ViewMode; timer: unknown } | null = null

  constructor(
    initial: ViewMode,
    private readonly deps: ModeDeps
  ) {
    this.mode = initial
  }

  current(): ViewMode {
    return this.mode
  }

  toggle(): void {
    this.set(this.mode === 'orb' ? 'window' : 'orb')
  }

  set(target: ViewMode): void {
    if (this.transition || target === this.mode) return
    const from = this.mode
    const timer = this.deps.setTimer(() => this.finish(from), LEAVE_TIMEOUT_MS)
    this.transition = { from, to: target, timer }
    this.deps.windows.askLeave(from)
  }

  leaveDone(from: ViewMode): void {
    if (this.transition?.from === from) this.finish(from)
  }

  private finish(from: ViewMode): void {
    const t = this.transition
    if (!t || t.from !== from) return
    this.deps.clearTimer(t.timer)
    this.transition = null
    this.deps.windows.hide(t.from)
    this.deps.windows.show(t.to)
    this.mode = t.to
    this.deps.persist(t.to)
    this.deps.notify(t.to)
  }
}
```

- [ ] **Step 4: Окна по модулям**

Перенести код из `windows.ts` без изменения поведения:
- `windows/common.ts`: `loadView`, `basePreferences`, `makeOverlayWindow`, `allWindows`.
- `windows/orb.ts`: `ORB_VISUAL`, `ORB_WINDOW`, `createOrbWindow(position: {x,y} | null)` (позиция из настроек, иначе правый верхний угол), `showOrb()` (`showInactive`), `hideOrb()`, `dragBy` (после перемещения сохраняет `orbPosition` через колбэк `onMoved(pos)`, переданный при создании), `getOrbBounds()`.
- `windows/panel.ts`: `PANEL_WIDTH`, `PANEL_HEIGHT`, `createPanelWindow`, `placePanel`, `showPanel`, `hidePanel`, `isPanelVisible`.
- `windows/main-window.ts`: `createMainWindow({ bounds, onCloseRequest, onBoundsChanged })` — `minWidth: 720, minHeight: 520, titleBarStyle: 'hiddenInset', backgroundColor` = тёмный фон из токенов `#0b0d14`, `show: false`, `fullscreenable: true`. Событие `close`: если приложение не завершается (`app.isQuitting` флаг из `before-quit`), то `event.preventDefault()` и `onCloseRequest()` (→ `modes.set('orb')`). `resize`/`move` с задержкой 500 мс → `onBoundsChanged(win.getBounds())`. `showMain()` показывает и фокусирует, `hideMain()` прячет; окно не уничтожается.
- `windows/index.ts` реэкспортирует всё; `sendTo('orb', …)` шлёт в окно значка, `sendTo('window', …)` — в полное окно.

- [ ] **Step 5: Подключение**

`index.ts`:
```ts
const HOTKEY_INPUT = 'Alt+Space'
const HOTKEY_MODE = 'Alt+Shift+Space'
```
- Создать `ModeController(settings.viewMode, deps)`: `show('orb')` → `showOrb()`; `show('window')` → `showMain()`; `hide('orb')` → `hidePanel(); hideOrb()`; `hide('window')` → `hideMain()`; `askLeave(m)` → `sendTo(m, IPC.modeLeave)`; `persist` → `saveSettings({ viewMode })`; `notify` → во все окна `IPC.modeChanged`; таймеры — `setTimeout`/`clearTimeout`.
- Запуск: создать все три окна; показать окно последнего режима (значок — `showInactive`, полное окно — `show`).
- `globalShortcut.register(HOTKEY_MODE, () => modes.toggle())`; при неудаче — запись в состояние `hotkeyErrors: string[]` (поле снимка `LunaSnapshot.hotkeyErrors`), показывается в настройках «Горячие клавиши».
- ⌥Space (`toggleInput`): в режиме `orb` — как раньше; в `window` — `showMain()` и `sendTo('window', IPC.focusInput)`.
- `app.on('before-quit', () => setQuitting(true))`; ⌘Q в полном окне — стандартное меню приложения Electron (роль `quit`) остаётся.
- `menu-actions.ts`: `window` → `modes.set('window')`; `settings` → `modes.set('window')` и `sendTo('window', IPC.openSection, 'settings')` (после показа окна).
- IPC: `modeGet` → текущий режим; `modeToggle` → `toggle()`; `modeSet(mode)` с проверкой `isOneOf(VIEW_MODES, mode)`; `modeLeaveDone(mode)` → `leaveDone(mode)`.
- Мост `preload`: `getViewMode(): Promise<ViewMode>`, `toggleViewMode()`, `setViewMode(mode)`, `onViewModeChanged(cb)`, `onLeave(cb)`, `leaveDone(mode)`, `onFocusInput(cb)`, `onOpenSection(cb)`.

- [ ] **Step 6: Проверка и коммит**

Run: `npm test && npm run typecheck && npx eslint src tests --quiet && npx electron-vite build`
Expected: PASS.
```bash
git add -A apps/desktop && git commit -m "Режимы «значок/окно»: контроллер с анимацией ухода, ⌥⇧Space, окна по модулям"
```

---

### Task 4: IPC по областям, журнал, задачи

**Files:**
- Create: `apps/desktop/src/main/ipc/{index,chat,conversations,memory,journal,settings,modes}.ts`
- Delete: `apps/desktop/src/main/ipc.ts`
- Modify: `apps/desktop/src/main/journal.ts` (`parseJournal`, `readJournal`)
- Create: `apps/desktop/tests/main/journal.test.ts`
- Modify: `apps/desktop/src/shared/luna.ts`, `src/preload/index.ts`

**Interfaces:**
- Produces (`journal.ts`):
```ts
export interface JournalRecord { ts: string; kind: JournalKind; detail?: string; chars?: number }
export function parseJournal(text: string, limit: number): JournalRecord[]   // последние limit, новые первыми, битые строки пропускаются
export function readJournal(limit?: number): JournalRecord[]                  // limit по умолчанию 200
```
- Каналы (добавить в `IPC`): `convList: 'luna:conv-list'`, `convCreate: 'luna:conv-create'`, `convSelect: 'luna:conv-select'`, `convRename: 'luna:conv-rename'`, `convDelete: 'luna:conv-delete'`, `convMessages: 'luna:conv-messages'`, `convChanged: 'luna:conv-changed'`, `tasksUpdateStatus: 'luna:tasks-update-status'`, `tasksDelete: 'luna:tasks-delete'`, `journalList: 'luna:journal-list'`.
- `LunaAPI` добавляет: `listConversations(): Promise<ConversationsState>`, `createConversation(): Promise<ConversationItem>`, `selectConversation(id: string): void`, `renameConversation(id: string, title: string): Promise<boolean>`, `deleteConversation(id: string): void`, `getMessages(): Promise<MessageItem[]>` (активной беседы), `onConversations(cb: (s: ConversationsState) => void): () => void`, `onMessages(cb: (m: MessageItem[]) => void): () => void`, `updateTaskStatus(id: string, status: TaskStatus): void`, `deleteTask(id: string): void`, `listJournal(): Promise<JournalItem[]>`.
- `shared/luna.ts`: `JournalItem { ts: string; kind: string; detail: string }`; `JOURNAL_GROUPS: Record<'read'|'actions'|'approvals'|'refusals'|'stops', string[]>` — `read: ['read']`, `actions: ['action_done','action_failed','tool_proposed','tool_invalid']`, `approvals: ['approval_requested','approval_granted','approval_auto']`, `refusals: ['approval_denied','tool_denied','read_refused']`, `stops: ['stop']`.

- [ ] **Step 1: Тест журнала**

`tests/main/journal.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import { parseJournal } from '../../src/main/journal'

describe('parseJournal', () => {
  it('новые первыми, не больше limit, битые строки пропускаются', () => {
    const text = [
      '{"ts":"2026-12-01T10:00:00Z","kind":"read","detail":"Safari","chars":120}',
      'не json',
      '{"ts":"2026-12-01T10:01:00Z","kind":"stop"}',
      '{"kind":"stop"}',
      '{"ts":"2026-12-01T10:02:00Z","kind":"action_done","detail":"open_app: Notes"}',
      ''
    ].join('\n')
    expect(parseJournal(text, 2)).toEqual([
      { ts: '2026-12-01T10:02:00Z', kind: 'action_done', detail: 'open_app: Notes' },
      { ts: '2026-12-01T10:01:00Z', kind: 'stop' }
    ])
  })
  it('пустой файл — пустой список', () => {
    expect(parseJournal('', 200)).toEqual([])
  })
})
```

- [ ] **Step 2: Запустить — падает**

Run: `npx vitest run tests/main/journal.test.ts`
Expected: FAIL.

- [ ] **Step 3: Реализация журнала**

Добавить в `journal.ts`:
```ts
export interface JournalRecord {
  ts: string
  kind: JournalKind
  detail?: string
  chars?: number
}

/** Разбор файла журнала: последние limit записей, новые первыми. Битые строки пропускаются. */
export function parseJournal(text: string, limit: number): JournalRecord[] {
  const out: JournalRecord[] = []
  const lines = text.split('\n')
  for (let i = lines.length - 1; i >= 0 && out.length < limit; i--) {
    const line = lines[i].trim()
    if (!line) continue
    try {
      const rec = JSON.parse(line) as Partial<JournalRecord>
      if (typeof rec.ts !== 'string' || typeof rec.kind !== 'string') continue
      const item: JournalRecord = { ts: rec.ts, kind: rec.kind }
      if (typeof rec.detail === 'string') item.detail = rec.detail
      if (typeof rec.chars === 'number') item.chars = rec.chars
      out.push(item)
    } catch {
      continue
    }
  }
  return out
}

/** Последние записи журнала для экрана «Журнал». Читает хвост файла (до 512 КБ). */
export function readJournal(limit = 200): JournalRecord[] {
  const path = file()
  if (!existsSync(path)) return []
  const size = statSync(path).size
  const start = Math.max(0, size - 512 * 1024)
  const fd = openSync(path, 'r')
  try {
    const buf = Buffer.alloc(size - start)
    readSync(fd, buf, 0, buf.length, start)
    return parseJournal(buf.toString('utf8'), limit)
  } finally {
    closeSync(fd)
  }
}
```
(импорты `closeSync, existsSync, openSync, readSync, statSync` из `node:fs`). В IPC запись превращается в `JournalItem` с `detail: rec.detail ?? (rec.chars ? \`${rec.chars} симв.\` : '')`.

- [ ] **Step 4: IPC по областям**

Разнести `ipc.ts` по файлам, каждый экспортирует `register<Area>Ipc(): void`, `ipc/index.ts` — `registerIpc()` вызывает все. Поведение существующих каналов не меняется; входы проверяются (`typeof id === 'string'`, `isOneOf(TASK_STATUSES, status)`, `title` — строка до 120 символов). Новые обработчики:
- `conversations.ts`: `convList` → `{ activeId, items }`; `convCreate` → `create()`; `convSelect(id)`; `convRename(id, title)` → `boolean`; `convDelete(id)`; `convMessages` → сообщения активной беседы или `[]`.
- `memory.ts`: `tasksUpdateStatus(id, status)` → `store.updateTaskStatus` + `syncVault()` + рассылка `IPC.memoryChanged` (новый канал `'luna:memory-changed'`, мост `onMemoryChanged(cb)`); `tasksDelete(id)` → `deleteTask` + то же.
- `journal.ts`: `journalList` → `readJournal(200)` в виде `JournalItem[]`.
- `modes.ts`: каналы задачи 3.
- Мост `preload/index.ts` — методы из Interfaces.

- [ ] **Step 5: Проверка и коммит**

Run: `npm test && npm run typecheck && npx eslint src tests --quiet && npx electron-vite build`
Expected: PASS.
```bash
git add -A apps/desktop && git commit -m "IPC по областям; беседы, задачи и журнал для полного окна"
```

---

### Task 5: Основа интерфейса — токены, темы, компоненты, хуки

**Files:**
- Create: `apps/desktop/src/renderer/src/styles/tokens.css`, `styles/base.css`, `styles/forms.css`
- Create: `apps/desktop/src/renderer/src/components/{Button,Field,Select,Icon,ApprovalCard,Reply}.tsx`
- Create: `apps/desktop/src/renderer/src/state/{useSnapshot,useSettings,useConversations,useMessages,useViewMode,useTheme}.ts`
- Modify: `apps/desktop/src/shared/types.ts` (`THEMES = ['system','dark','light']`, `DENSITIES = ['low','medium','high']`)
- Modify: `apps/desktop/src/main/settings.ts` и `SettingsData` (`theme: Theme` = `'system'`, `background: boolean` = `true`, `density: Density` = `'medium'`)
- Modify: `apps/desktop/src/renderer/index.html` (Inter через Google Fonts с `display=swap`; CSP разрешает `fonts.googleapis.com` и `fonts.gstatic.com`)
- Modify: `apps/desktop/src/renderer/src/main.tsx` (импорт `styles/tokens.css`, `styles/base.css`, `styles/forms.css`)

**Interfaces:**
- Produces: CSS-переменные (имена обязательны, значения — по шагу 1):
  `--bg, --bg-2, --surface, --surface-strong, --border, --text, --text-2, --text-3, --accent, --accent-ink, --ai, --danger, --success, --warning, --focus, --bubble-user, --bubble-luna, --star, --star-line, --shadow-1, --shadow-2, --radius-s (8px), --radius (12px), --radius-l (18px), --space-1 (4px) … --space-8 (32px), --fs-12, --fs-13, --fs-14, --fs-16, --fs-20, --fs-28, --font, --ease (cubic-bezier(.2,.8,.2,1)), --dur (250ms), --control-h (40px)`.
- Produces (компоненты):
  - `Button({ variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; icon?: IconName; children?; ...ButtonHTMLAttributes })`
  - `IconButton({ icon: IconName; label: string; size?: 32 | 40; ...ButtonHTMLAttributes })` — `aria-label` и `title` = `label`
  - `Field({ label: string; hint?: string; children: ReactElement })` — подпись над полем
  - `Select<T extends string>({ value: T; options: { value: T; label: string }[]; onChange(v: T): void; label?: string })`
  - `Icon({ name: IconName; size?: number })`, `type IconName = 'send' | 'stop' | 'plus' | 'search' | 'chat' | 'tasks' | 'memory' | 'journal' | 'settings' | 'collapse' | 'expand' | 'trash' | 'edit' | 'close' | 'sidebar' | 'moon' | 'sun' | 'check'`
  - `ApprovalCard({ approval: { id: string; description: string }; onDecide(id: string, allow: boolean): void })` — «Отклонить» с автофокусом, затем «Разрешить»
  - `Reply({ text: string })` — разметка абзацев, списков, `inline code` и блоков кода (перенос из `PanelView.tsx`)
- Produces (хуки): `useSnapshot(): LunaSnapshot | null`, `useSettings(): [SettingsData | null, (patch) => Promise<void>]`, `useConversations(): ConversationsState`, `useMessages(): MessageItem[]`, `useViewMode(): ViewMode`, `useTheme(settings: SettingsData | null): 'dark' | 'light'` — ставит `document.documentElement.dataset.theme` и следит за `prefers-color-scheme` при `theme === 'system'`.

- [ ] **Step 1: Палитра через ui-ux-pro-max**

Run:
```bash
python3 ~/.claude/skills/ui-ux-pro-max/scripts/search.py "dark night sky ai assistant glassmorphism" --domain color
python3 ~/.claude/skills/ui-ux-pro-max/scripts/search.py "Inter UI desktop app" --domain typography
python3 ~/.claude/skills/ui-ux-pro-max/scripts/search.py "form input height focus ring disabled" --domain ux
```
Выбрать значения в направлении спеки §7 (тёмная: глубокий сине-чёрный фон, лунный голубой акцент, фиолетовый ИИ; светлая: «рассветное» небо бледно-сиреневый → почти белый, акцент затемнён). Записать в отчёт задачи, что дал скрипт и почему выбраны значения. Для каждой пары текст/фон посчитать контраст (формула WCAG) — `--text`, `--text-2` на `--bg`, `--surface`, `--bubble-*`; `--accent-ink` на `--accent` — все ≥ 4.5:1. Таблицу контрастов записать в отчёт.

- [ ] **Step 2: Тест контраста**

`tests/shared/contrast.test.ts` проверяет пары из `src/shared/ui/palette.ts` — файл, в котором те же значения цветов, что и в `tokens.css`, экспортированы для проверки:
```ts
import { describe, expect, it } from 'vitest'
import { PALETTE, contrast } from '../../src/shared/ui/palette'

describe('контраст палитры', () => {
  for (const theme of ['dark', 'light'] as const) {
    const p = PALETTE[theme]
    it.each([
      ['text/bg', p.text, p.bg],
      ['text/surface', p.text, p.surfaceSolid],
      ['text-2/bg', p.text2, p.bg],
      ['text/bubble-user', p.text, p.bubbleUserSolid],
      ['text/bubble-luna', p.text, p.bubbleLunaSolid],
      ['accent-ink/accent', p.accentInk, p.accent]
    ])(`${theme}: %s ≥ 4.5`, (_n, fg, bg) => {
      expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5)
    })
  }
})
```
`src/shared/ui/palette.ts`:
```ts
/** Цвета тем — те же значения, что в tokens.css. Нужны для проверки контраста в тестах. */
export interface Palette {
  bg: string
  text: string
  text2: string
  surfaceSolid: string
  bubbleUserSolid: string
  bubbleLunaSolid: string
  accent: string
  accentInk: string
}

export const PALETTE: Record<'dark' | 'light', Palette> = {
  dark: {
    bg: '#0b0d14',
    text: '#e9ecf5',
    text2: '#a9b0c3',
    surfaceSolid: '#161a26',
    bubbleUserSolid: '#1d2740',
    bubbleLunaSolid: '#171b29',
    accent: '#8fc8ff',
    accentInk: '#08121f'
  },
  light: {
    bg: '#f6f3fb',
    text: '#1b1d2a',
    text2: '#4d5166',
    surfaceSolid: '#ffffff',
    bubbleUserSolid: '#e3ecfb',
    bubbleLunaSolid: '#f2eefa',
    accent: '#1f5fae',
    accentInk: '#ffffff'
  }
}

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16)
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2]
}

/** Контраст WCAG 2.x двух цветов #rrggbb. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
```
Значения выше — стартовые; если шаг 1 дал лучшие, заменить их в обоих файлах одновременно. Полупрозрачные подложки (`--bubble-*` с `rgba`) в `tokens.css` должны давать на фоне не светлее/темнее, чем `*Solid` для проверки.

- [ ] **Step 3: Запустить — падает, затем реализовать**

Run: `npx vitest run tests/shared/contrast.test.ts` → FAIL (нет модуля) → создать `palette.ts` → PASS.

- [ ] **Step 4: Токены и база**

`styles/tokens.css`: `:root` — общие (радиусы, отступы, шрифт, шкала, `--ease`, `--dur`, `--control-h`); `[data-theme='dark']` и `[data-theme='light']` — цвета из `PALETTE` плюс полупрозрачные поверхности (`--surface: rgb(22 26 38 / .72)` и т. п.), `--star`/`--star-line` (ночь: светлые точки, серебристые линии; день: искры цвета акцента, сине-фиолетовые линии); `@media (prefers-reduced-motion: reduce) { :root { --dur: 0ms } }`.
`styles/base.css`: сброс, `body { font: var(--fs-14)/1.5 var(--font); color: var(--text); background: var(--bg) }` (для окон значка и панели — `background: transparent` по классу `body.overlay`), `:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px }`, скроллбары.
`styles/forms.css`: `.btn`, `.btn-primary|secondary|ghost|danger`, `.icon-btn` (32/40, круг), `.field` (подпись над полем, `var(--fs-13)`), `input, textarea, select` — высота `var(--control-h)` (textarea — `min-height`), радиус `var(--radius)`, `:disabled { opacity: .45 }`, `white-space: normal; overflow-wrap: anywhere` у подписей.

- [ ] **Step 5: Компоненты и хуки**

Компоненты из Interfaces; `Reply` переносится из `PanelView.tsx` без изменения разметки; `Icon` — встроенные SVG (stroke 1.75, `currentColor`, viewBox 24). Хуки подписываются через `window.luna.on*` и отписываются при размонтировании.

- [ ] **Step 6: Проверка и коммит**

Run: `npm test && npm run typecheck && npx eslint src tests --quiet && npx prettier --check src tests && npx electron-vite build`
Expected: PASS.
```bash
git add -A apps/desktop && git commit -m "Токены тем, формы, общие компоненты и хуки состояния"
```

---

### Task 6: Оболочка полного окна — боковая панель и разделы

**Files:**
- Create: `apps/desktop/src/shared/ui/conversation-groups.ts`
- Create: `apps/desktop/tests/shared/conversation-groups.test.ts`
- Create: `apps/desktop/src/renderer/src/views/main/MainView.tsx`, `views/main/Sidebar.tsx`, `views/main/ConversationList.tsx`, `styles/main.css`
- Modify: `apps/desktop/src/renderer/src/App.tsx` (вид `main` → `MainView`)

**Interfaces:**
- Produces:
```ts
export interface Grouped<T> { today: T[]; yesterday: T[]; earlier: T[] }
export function groupByDay<T extends { updatedAt: string }>(items: T[], now: Date): Grouped<T>
export function filterByTitle<T extends { title: string }>(items: T[], query: string): T[]
export type Section = 'chat' | 'tasks' | 'memory' | 'journal' | 'settings'
```
- `MainView` хранит `section: Section`; подписка `onOpenSection` переключает раздел; `onLeave` → класс `leaving` (анимация `opacity 1→0, scale 1→.96` за `var(--dur)`) и по `animationend` (или сразу при `--dur: 0ms`) → `window.luna.leaveDone('window')`; при `onViewModeChanged('window')` — класс `entering` (`opacity 0→1, scale .96→1`).

- [ ] **Step 1: Тест группировки**

`tests/shared/conversation-groups.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import { filterByTitle, groupByDay } from '../../src/shared/ui/conversation-groups'

const now = new Date('2026-12-05T12:00:00')
const item = (id: string, updatedAt: string, title = id): { id: string; title: string; updatedAt: string } => ({
  id,
  title,
  updatedAt
})

describe('groupByDay', () => {
  it('раскладывает по местным суткам', () => {
    const g = groupByDay(
      [
        item('a', new Date('2026-12-05T00:10:00').toISOString()),
        item('b', new Date('2026-12-04T23:50:00').toISOString()),
        item('c', new Date('2026-12-01T10:00:00').toISOString())
      ],
      now
    )
    expect(g.today.map((x) => x.id)).toEqual(['a'])
    expect(g.yesterday.map((x) => x.id)).toEqual(['b'])
    expect(g.earlier.map((x) => x.id)).toEqual(['c'])
  })
  it('битая дата уходит в «Ранее»', () => {
    expect(groupByDay([item('x', 'не дата')], now).earlier).toHaveLength(1)
  })
})

describe('filterByTitle', () => {
  it('ищет без учёта регистра, в том числе кириллицу', () => {
    const list = [item('1', '', 'Отчёт за ноябрь'), item('2', '', 'Письмо')]
    expect(filterByTitle(list, 'ОТЧ').map((x) => x.id)).toEqual(['1'])
    expect(filterByTitle(list, '  ')).toHaveLength(2)
  })
})
```

- [ ] **Step 2: Падает → реализация → проходит**

`src/shared/ui/conversation-groups.ts`:
```ts
export interface Grouped<T> {
  today: T[]
  yesterday: T[]
  earlier: T[]
}

export type Section = 'chat' | 'tasks' | 'memory' | 'journal' | 'settings'

const startOfDay = (d: Date): number => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()

/** «Сегодня / Вчера / Ранее» по местному времени. */
export function groupByDay<T extends { updatedAt: string }>(items: T[], now: Date): Grouped<T> {
  const today = startOfDay(now)
  const yesterday = today - 24 * 60 * 60 * 1000
  const out: Grouped<T> = { today: [], yesterday: [], earlier: [] }
  for (const it of items) {
    const t = new Date(it.updatedAt).getTime()
    if (Number.isNaN(t)) out.earlier.push(it)
    else if (t >= today) out.today.push(it)
    else if (t >= yesterday) out.yesterday.push(it)
    else out.earlier.push(it)
  }
  return out
}

/** Поиск бесед по названию (спека §5: только по названию). */
export function filterByTitle<T extends { title: string }>(items: T[], query: string): T[] {
  const q = query.trim().toLocaleLowerCase('ru')
  return q ? items.filter((it) => it.title.toLocaleLowerCase('ru').includes(q)) : items
}
```
Run: `npx vitest run tests/shared/conversation-groups.test.ts` → PASS.

- [ ] **Step 3: Оболочка**

- Сетка: `grid-template-columns: var(--sidebar-w, 260px) 1fr`; отступ сверху 28 px под кнопки окна (`-webkit-app-region: drag` у полосы заголовка, у кнопок — `no-drag`).
- `Sidebar`: «Луна» + `IconButton sidebar` (свернуть); «Новая беседа» (`Button primary`, иконка `plus`) → `createConversation()` и раздел `chat`; поиск (`input type=search`, `filterByTitle`); пункты разделов «Чат», «Задачи» (счётчик активных из `listMemory()`), «Память», «Журнал» (`aria-current` у текущего); `ConversationList` с группами `groupByDay` («Сегодня», «Вчера», «Ранее», пустые группы не показываются); снизу строка статуса (`наблюдать`/`помогать`; при `fullAccess` — «полный доступ» цветом `--danger`), «Настройки», «Свернуть в значок» (`setViewMode('orb')`).
- `ConversationList`: клик — `selectConversation(id)` и раздел `chat`; двойной клик — поле переименования (Enter сохраняет, Esc отменяет, потеря фокуса сохраняет); при наведении/фокусе — `IconButton trash`; удаление — подтверждение внутри строки («Удалить беседу? Удалить / Отмена»).
- Свёрнутая панель: ширина 64 px, только иконки с `aria-label`; при ширине окна < 900 — свёрнута автоматически (`matchMedia('(max-width: 899px)')`), ручной выбор помнится до смены ширины.
- Разделы `tasks`, `memory`, `journal`, `settings` — заглушки-компоненты `views/main/{Tasks,Memory,Journal,Settings}View.tsx` с заголовком; наполняются в задачах 9–10. Раздел `chat` — заглушка до задачи 8.

- [ ] **Step 4: Проверка и коммит**

Run: `npm test && npm run typecheck && npx eslint src tests --quiet && npx prettier --check src tests && npx electron-vite build`
Expected: PASS.
```bash
git add -A apps/desktop && git commit -m "Полное окно: боковая панель, беседы по дням, разделы"
```

---

### Task 7: Фон «Созвездия»

**Files:**
- Create: `apps/desktop/src/shared/ui/constellation.ts`
- Create: `apps/desktop/tests/shared/constellation.test.ts`
- Create: `apps/desktop/src/renderer/src/components/ConstellationBackground.tsx`

**Interfaces:**
- Produces:
```ts
export const STAR_COUNT: Record<Density, number>   // low 40, medium 64, high 90
export const LINK_RATIO = 0.24
export const CURSOR_RATIO = 1.4
export interface Star { x: number; y: number; vx: number; vy: number; r: number }
export function makeStars(count: number, w: number, h: number, rand: () => number): Star[]
export function stepStars(stars: Star[], w: number, h: number, dt: number): void   // дрейф с отражением от краёв
export function links(stars: Star[], w: number, h: number): { a: number; b: number; alpha: number }[]
export function cursorLinks(stars: Star[], w: number, h: number, cx: number, cy: number): { i: number; alpha: number }[]
```
- `ConstellationBackground({ density: Density; enabled: boolean })` — `canvas` на весь контейнер, `position: absolute; inset: 0; pointer-events: none`.

- [ ] **Step 1: Тест**

`tests/shared/constellation.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import {
  LINK_RATIO,
  STAR_COUNT,
  cursorLinks,
  links,
  makeStars,
  stepStars
} from '../../src/shared/ui/constellation'

const seq = (values: number[]): (() => number) => {
  let i = 0
  return () => values[i++ % values.length]
}

describe('созвездия', () => {
  it('число звёзд по плотности', () => {
    expect(STAR_COUNT).toEqual({ low: 40, medium: 64, high: 90 })
    expect(makeStars(STAR_COUNT.high, 800, 600, Math.random)).toHaveLength(90)
  })
  it('звёзды внутри области', () => {
    for (const s of makeStars(64, 800, 600, Math.random)) {
      expect(s.x).toBeGreaterThanOrEqual(0)
      expect(s.x).toBeLessThanOrEqual(800)
      expect(s.y).toBeGreaterThanOrEqual(0)
      expect(s.y).toBeLessThanOrEqual(600)
    }
  })
  it('линия только ближе 24% меньшей стороны, прозрачность убывает с расстоянием', () => {
    const stars = [
      { x: 0, y: 0, vx: 0, vy: 0, r: 1 },
      { x: 100, y: 0, vx: 0, vy: 0, r: 1 },
      { x: 0, y: 140, vx: 0, vy: 0, r: 1 },
      { x: 500, y: 500, vx: 0, vy: 0, r: 1 }
    ]
    const l = links(stars, 1000, 600)
    const max = 600 * LINK_RATIO
    expect(l.map((p) => `${p.a}-${p.b}`)).toEqual(['0-1', '0-2'])
    expect(l[0].alpha).toBeCloseTo(1 - 100 / max)
    expect(l[0].alpha).toBeGreaterThan(l[1].alpha)
  })
  it('связи с курсором в радиусе ×1.4', () => {
    const stars = [
      { x: 0, y: 0, vx: 0, vy: 0, r: 1 },
      { x: 190, y: 0, vx: 0, vy: 0, r: 1 },
      { x: 300, y: 0, vx: 0, vy: 0, r: 1 }
    ]
    expect(cursorLinks(stars, 1000, 600, 0, 0).map((c) => c.i)).toEqual([0, 1])
  })
  it('дрейф отражается от краёв', () => {
    const s = [{ x: 799, y: 10, vx: 10, vy: 0, r: 1 }]
    stepStars(s, 800, 600, 1)
    expect(s[0].x).toBeLessThanOrEqual(800)
    expect(s[0].vx).toBeLessThan(0)
  })
  it('makeStars детерминирован при одной функции случайности', () => {
    const a = makeStars(3, 100, 100, seq([0.1, 0.5, 0.9]))
    const b = makeStars(3, 100, 100, seq([0.1, 0.5, 0.9]))
    expect(a).toEqual(b)
  })
})
```

- [ ] **Step 2: Падает → реализация → проходит**

`src/shared/ui/constellation.ts`:
```ts
import type { Density } from '../types'

export const STAR_COUNT: Record<Density, number> = { low: 40, medium: 64, high: 90 }
export const LINK_RATIO = 0.24
export const CURSOR_RATIO = 1.4
const SPEED = 6 // пикселей в секунду

export interface Star {
  x: number
  y: number
  vx: number
  vy: number
  r: number
}

export function makeStars(count: number, w: number, h: number, rand: () => number): Star[] {
  return Array.from({ length: count }, () => {
    const angle = rand() * Math.PI * 2
    return {
      x: rand() * w,
      y: rand() * h,
      vx: Math.cos(angle) * SPEED,
      vy: Math.sin(angle) * SPEED,
      r: 0.6 + rand() * 1.2
    }
  })
}

export function stepStars(stars: Star[], w: number, h: number, dt: number): void {
  for (const s of stars) {
    s.x += s.vx * dt
    s.y += s.vy * dt
    if (s.x < 0 || s.x > w) {
      s.vx = -s.vx
      s.x = Math.min(w, Math.max(0, s.x))
    }
    if (s.y < 0 || s.y > h) {
      s.vy = -s.vy
      s.y = Math.min(h, Math.max(0, s.y))
    }
  }
}

/** Пары звёзд ближе LINK_RATIO меньшей стороны. O(n²), n ≤ 90. */
export function links(stars: Star[], w: number, h: number): { a: number; b: number; alpha: number }[] {
  const max = Math.min(w, h) * LINK_RATIO
  const out: { a: number; b: number; alpha: number }[] = []
  for (let a = 0; a < stars.length; a++) {
    for (let b = a + 1; b < stars.length; b++) {
      const d = Math.hypot(stars[a].x - stars[b].x, stars[a].y - stars[b].y)
      if (d < max) out.push({ a, b, alpha: 1 - d / max })
    }
  }
  return out
}

export function cursorLinks(
  stars: Star[],
  w: number,
  h: number,
  cx: number,
  cy: number
): { i: number; alpha: number }[] {
  const max = Math.min(w, h) * LINK_RATIO * CURSOR_RATIO
  const out: { i: number; alpha: number }[] = []
  stars.forEach((s, i) => {
    const d = Math.hypot(s.x - cx, s.y - cy)
    if (d < max) out.push({ i, alpha: 1 - d / max })
  })
  return out
}
```
Run: `npx vitest run tests/shared/constellation.test.ts` → PASS.

- [ ] **Step 3: Компонент**

`ConstellationBackground`:
- `ResizeObserver` на контейнер; canvas с `devicePixelRatio`; при изменении размера — новые звёзды.
- Цвета берутся из `getComputedStyle(document.documentElement)` — `--star`, `--star-line`; перечитываются при смене `data-theme` (`MutationObserver` на атрибут).
- Цикл `requestAnimationFrame` с `dt` (ограничить 0.05 с); останавливается, когда `document.hidden` (`visibilitychange`) или `enabled === false`; при `prefers-reduced-motion: reduce` — один кадр без цикла.
- Курсор: `pointermove` на контейнере ленты (передаётся через `ref` родителя или слушается на `window` с пересчётом координат), `pointerleave` — убрать.
- Звёзды — круги `r`, линии — `globalAlpha = alpha * 0.5`.

- [ ] **Step 4: Проверка и коммит**

Run: `npm test && npm run typecheck && npx eslint src tests --quiet && npx prettier --check src tests && npx electron-vite build`
Expected: PASS.
```bash
git add -A apps/desktop && git commit -m "Фон «Созвездия»: геометрия с тестами и canvas-компонент"
```

---

### Task 8: Чат полного окна

**Files:**
- Create: `apps/desktop/src/renderer/src/views/main/ChatView.tsx`, `views/main/MessageList.tsx`, `views/main/Composer.tsx`, `views/main/EmptyChat.tsx`, `styles/chat.css`
- Modify: `apps/desktop/src/renderer/src/views/main/MainView.tsx` (раздел `chat`)
- Delete: `apps/desktop/src/renderer/src/components/MainWindow.tsx`

**Interfaces:**
- Consumes: `useMessages`, `useSnapshot`, `useSettings`, `ApprovalCard`, `Reply`, `IconButton`, `ConstellationBackground` (задачи 5, 7); `window.luna.submit/stop/decide/onFocusInput`.
- Produces: `Composer({ busy: boolean; onSubmit(text: string): void; onStop(): void; autoFocus?: boolean })`; экспорт `EXAMPLES: string[]` (4 примера) из `EmptyChat.tsx`.

- [ ] **Step 1: Лента**

- `ChatView`: контейнер `position: relative` на всю рабочую область; `ConstellationBackground` (`density` и `background` из настроек) — первым слоем; поверх — колонка `max-width: 760px; margin: 0 auto` без собственной подложки.
- `MessageList`: сообщения активной беседы; пользователь — справа (`--bubble-user`), Луна — слева (`--bubble-luna`), у каждого пузыря `backdrop-filter: blur(14px) saturate(1.2)`, рамка `--border`, радиус `--radius-l`, тень `--shadow-1`; ответ Луны — через `Reply`.
- Текущий ход: пока `snapshot.state` ∈ {thinking, acting, approval} и в беседе нет нового ответа — пузырь Луны с `snapshot.reply` (если есть) или три точки (`.typing` с анимацией по `--dur`, без анимации при reduced motion).
- `snapshot.screenNote` — строка под текущим ответом «Прочитано: …» (`--text-3`, `--fs-12`).
- `snapshot.approval` — `ApprovalCard` в конце ленты; решение `window.luna.decide`.
- Автопрокрутка вниз при новых сообщениях, если пользователь был внизу (порог 80 px).
- Пустая беседа (`messages.length === 0` и нет хода) — `EmptyChat`: «Чем помочь?» и 4 кнопки-примера: «Что у меня на экране?», «Составь план на сегодня по моим задачам», «Найди в интернете свежие новости о …», «Запомни: я предпочитаю короткие ответы». Клик отправляет текст.

- [ ] **Step 2: Поле ввода**

- `Composer`: `textarea` с автоувеличением до 8 строк (`rows` по `scrollHeight`, потом прокрутка); Enter — отправить (не при IME-композиции: `e.nativeEvent.isComposing`), Shift+Enter — перенос; пустой текст не отправляется.
- Справа — круглая `IconButton` 40×40: `send` с подписью «Отправить (Enter)» или, когда `busy`, `stop` с подписью «Остановить».
- Над полем: бейдж уровня доступа (`ask` «Спрашивать», `safe` «Безопасные», `allowlist` «По списку», `full` «Полный доступ» цветом `--danger`) и название модели из настроек.
- Подложка у поля ввода — та же стеклянная, что у пузырей; у ленты общей подложки нет.
- `onFocusInput` (⌥Space в режиме окна) ставит фокус в `textarea`.

- [ ] **Step 3: Проверка и коммит**

Run: `npm test && npm run typecheck && npx eslint src tests --quiet && npx prettier --check src tests && npx electron-vite build`
Expected: PASS.
```bash
git add -A apps/desktop && git commit -m "Чат полного окна: стеклянные сообщения, поле ввода, подтверждения в ленте"
```

---

### Task 9: Задачи, память, журнал

**Files:**
- Create: `apps/desktop/src/renderer/src/views/main/TasksView.tsx`, `MemoryView.tsx`, `JournalView.tsx`, `styles/lists.css`
- Create: `apps/desktop/src/shared/ui/tasks.ts`, `tests/shared/tasks.test.ts`

**Interfaces:**
- Produces:
```ts
export function splitTasks<T extends { status: TaskStatus }>(tasks: T[]): { active: T[]; done: T[] }  // active: active, waiting, postponed
export const STATUS_LABEL: Record<TaskStatus, string>  // active «В работе», waiting «Ждёт», postponed «Отложена», done «Готово»
export const SOURCE_LABEL: Record<MemorySource, string> // explicit «вы попросили», proposed «предложено»
```

- [ ] **Step 1: Тест**

`tests/shared/tasks.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import { STATUS_LABEL, splitTasks } from '../../src/shared/ui/tasks'

describe('splitTasks', () => {
  it('готовые отдельно, остальные — активные', () => {
    const r = splitTasks([
      { id: '1', status: 'active' as const },
      { id: '2', status: 'done' as const },
      { id: '3', status: 'waiting' as const },
      { id: '4', status: 'postponed' as const }
    ])
    expect(r.active.map((t) => t.id)).toEqual(['1', '3', '4'])
    expect(r.done.map((t) => t.id)).toEqual(['2'])
  })
  it('у каждого статуса есть подпись', () => {
    expect(Object.keys(STATUS_LABEL).sort()).toEqual(['active', 'done', 'postponed', 'waiting'])
  })
})
```

- [ ] **Step 2: Падает → реализация → проходит**

`src/shared/ui/tasks.ts`:
```ts
import type { MemorySource, TaskStatus } from '../types'

export const STATUS_LABEL: Record<TaskStatus, string> = {
  active: 'В работе',
  waiting: 'Ждёт',
  postponed: 'Отложена',
  done: 'Готово'
}

export const SOURCE_LABEL: Record<MemorySource, string> = {
  explicit: 'вы попросили',
  proposed: 'предложено'
}

export function splitTasks<T extends { status: TaskStatus }>(tasks: T[]): { active: T[]; done: T[] } {
  return {
    active: tasks.filter((t) => t.status !== 'done'),
    done: tasks.filter((t) => t.status === 'done')
  }
}
```

- [ ] **Step 3: Экраны**

- `TasksView`: две колонки «Активные» и «Готовые» (`splitTasks`); карточка: название, `Select` статуса (`STATUS_LABEL`) → `updateTaskStatus`, срок, итог (если есть); удаление — `IconButton trash` с подтверждением в карточке; пустые колонки — «Активных задач нет» / «Готовых пока нет». Обновление по `onMemoryChanged`. При ширине < 900 колонки встают друг под друга.
- `MemoryView`: три карточки «Профиль», «Паттерны», «Факты»; запись — текст, `SOURCE_LABEL`, дата (`toLocaleDateString('ru-RU')`), удаление; пустое состояние у каждой своё («Луна пока ничего не знает о вас» / «Повторяющихся привычек пока нет» / «Фактов пока нет»).
- `JournalView`: `listJournal()` при открытии и кнопка «Обновить»; фильтр — сегменты «Всё», «Чтение», «Действия», «Подтверждения», «Отказы», «Остановки» (`JOURNAL_GROUPS`); строка: время (`HH:MM`, дата при смене дня), вид (человеческой подписью), описание; только чтение.

- [ ] **Step 4: Проверка и коммит**

Run: `npm test && npm run typecheck && npx eslint src tests --quiet && npx prettier --check src tests && npx electron-vite build`
Expected: PASS.
```bash
git add -A apps/desktop && git commit -m "Полное окно: задачи в две колонки, память по слоям, журнал с фильтром"
```

---

### Task 10: Настройки по категориям

**Files:**
- Create: `apps/desktop/src/renderer/src/views/main/settings/{SettingsView,ModelSection,SearchSection,AccessSection,VoiceSection,MemorySection,AppearanceSection,HotkeysSection}.tsx`, `styles/settings.css`

**Interfaces:**
- Consumes: `useSettings`, `Field`, `Select`, `Button`, `PROVIDERS` из `shared/providers`, `window.luna.saveProviderKey/testProvider`, `snapshot.hotkeyErrors` (задача 3).

- [ ] **Step 1: Каркас**

`SettingsView`: слева список категорий (кнопки, `aria-current`), справа — заголовок категории, одно предложение пояснения и содержимое. Категории и пояснения:
| Категория | Пояснение |
|---|---|
| Модель и сервер | Какая модель отвечает и где она работает. |
| Поиск | Где Луна ищет сведения в интернете. |
| Доступ | Что Луна делает сама, а что — после вашего разрешения. |
| Голос | Как Луна говорит о себе. |
| Память и Obsidian | Куда Луна записывает копию памяти. |
| Внешний вид | Тема, фон и плотность звёзд. |
| Горячие клавиши | Сочетания для вызова Луны. |

- [ ] **Step 2: Содержимое категорий**

Перенести логику из `PanelView.tsx` (`SettingsView` старой панели) без изменения поведения, раскладывая по категориям:
- Модель и сервер: провайдер (`Select` по каталогу, пометка «не проверен» для `verified: false`), адрес (для `custom` и при своём адресе), модель, ключ (`type=password`, «Сохранить ключ», статус «Ключ сохранён (зашифрован)»), «Проверить подключение» с результатом под кнопкой.
- Поиск: радио «Википедия» / «Свой SearXNG» (поле адреса) / «Поиск OpenAI (запрос уйдёт в OpenAI)».
- Доступ: режим (наблюдать / помогать), уровень доступа (4 варианта с пояснением каждого), полный доступ — через согласие (`confirmFull: true`, текст согласия как в панели), список разрешённых (по строке), исключённые приложения (по строке).
- Голос: пол Луны (женский / мужской); пометка «Выбор голоса появится в следующей версии».
- Память и Obsidian: папка зеркала (поле пути).
- Внешний вид: тема (системная / тёмная / светлая), фон (переключатель), плотность звёзд (мало / средне / много, неактивна при выключенном фоне).
- Горячие клавиши: «⌥ Space — ввод», «⌥ ⇧ Space — значок ⇄ окно» (только просмотр); если в `snapshot.hotkeyErrors` есть сочетание — предупреждение «Сочетание занято другой программой. Освободите его и перезапустите Луну».
Каждое поле сохраняется сразу (`saveSettings`) — без общей кнопки «Сохранить»; ошибки показываются под полем.

- [ ] **Step 3: Проверка и коммит**

Run: `npm test && npm run typecheck && npx eslint src tests --quiet && npx prettier --check src tests && npx electron-vite build`
Expected: PASS.
```bash
git add -A apps/desktop && git commit -m "Настройки по категориям в полном окне"
```

---

### Task 11: Значок и панель на токенах, анимации режимов

**Files:**
- Create: `apps/desktop/src/renderer/src/views/orb/OrbView.tsx`, `views/panel/{PanelView,GlassMenu,InputPanel,MemoryPanel}.tsx`, `styles/orb.css`, `styles/panel.css`
- Delete: `apps/desktop/src/renderer/src/components/{OrbView,PanelView}.tsx`, `src/renderer/src/assets/main.css`
- Modify: `apps/desktop/src/renderer/src/App.tsx`, `src/shared/luna.ts` (`PanelView` без `'settings'`)

- [ ] **Step 1: Перенос на токены**

Перенести `OrbView` и `PanelView` в `views/` без изменения поведения; все цвета — из токенов; тема — `useTheme`. Перенести из `main.css` только нужные стили в `orb.css`/`panel.css`, литералы цвета заменить переменными. Окна значка и панели — `body.overlay` (прозрачный фон).

- [ ] **Step 2: Панель**

- В шапке панели ответа и в меню — кнопка «Открыть окно ↗» → `setViewMode('window')`.
- Пункт меню «Настройки» → `action('settings')` (главный процесс открывает полное окно на настройках, задача 3); старый вид панели `settings` удаляется.
- Кнопка «Отправить» в панели — та же круглая 40×40 (`IconButton send`), «Стоп» на её месте во время ответа.
- Подтверждение — `ApprovalCard`; решение в одном окне снимает карточку в обоих (оба читают `snapshot.approval`).

- [ ] **Step 3: Анимации режимов**

- Значок: на `onLeave` — класс `leaving` (`transform: scale(.6); opacity: 0` за `var(--dur) var(--ease)`), по `transitionend` → `leaveDone('orb')`; при `--dur: 0ms` — сразу. На `onViewModeChanged('orb')` — вход `scale(.6)→1`.
- Полное окно (задача 6 добавила): точка роста — `transform-origin` к стороне экрана, где был значок: в `index.ts` функция `notify` из задачи 3 дополняется: рассылает `IPC.modeChanged` с аргументами `(mode, origin)`, где `origin: 'left' | 'right'` — сторона центра значка относительно центра его экрана; мост `onViewModeChanged(cb: (mode, origin) => void)`. `ModeController` не меняется.

- [ ] **Step 4: Проверка и коммит**

Run: `npm test && npm run typecheck && npx eslint src tests --quiet && npx prettier --check src tests && npx electron-vite build`
Expected: PASS.
```bash
git add -A apps/desktop && git commit -m "Значок и панель на токенах; «Открыть окно»; анимации смены режима"
```

---

### Task 12: Критика, полировка, документация

**Files:**
- Modify: файлы интерфейса по итогам `critique`/`polish`
- Modify: `README.md`, `apps/desktop/README.md`, `docs/SPEC.md` (раздел «Актуальные решения»), `docs/PLAN.md`
- Create: `docs/superpowers/checklists/2026-12-05-full-window-manual.md`

- [ ] **Step 1: Скриншоты для критики**

Запуск разрешён только в режиме разработки без реальных запросов к модели: `npm run dev`; снять скриншоты (`screencapture -l <windowid>` или `-R`) полного окна в обеих темах (чат пустой, чат с сообщениями, задачи, память, журнал, каждая категория настроек), ширина 720 и 1280, панель и значок. Сохранить в `/private/tmp/claude-501/-Users-pavelgolubinec-Desktop-MyProjects----------Luna-desktop/e4b968a2-aecb-4cbb-8999-2bd42f771106/scratchpad/shots/`. Не отправлять сообщения модели (не тратить ключ).

- [ ] **Step 2: critique и polish**

Вызвать скилы `critique`, затем `polish` по скриншотам и коду. Исправить всё уровня «важно»: обрезанные тексты, контраст, тач-таргеты ≥ 32 px для иконок и 40 px для основных кнопок, состояния (hover, focus, disabled, пустые, ошибки), reduced motion. Записать в отчёт, что скилы нашли и что исправлено.

- [ ] **Step 3: Чек-лист ручной проверки**

`docs/superpowers/checklists/2026-12-05-full-window-manual.md` — пункты из спеки §10: переключение ⌥⇧Space и кнопками в обе стороны; значок скрыт в режиме окна; красная кнопка → значок; беседы переживают перезапуск; подтверждение снимается в обоих окнах; формы не обрезаются при ширине 720; обе темы; фон на паузе при скрытом окне; «уменьшить движение»; ⌥Space в обоих режимах; «Настройки» из панели открывают окно на настройках.

- [ ] **Step 4: Документация**

README корня: статус (полное окно и режимы), горячие клавиши, беседы. README приложения: новые модули (`conversations/`, `modes.ts`, `windows/`, `ipc/`, `styles/`, `views/`, `state/`, `shared/ui/`), где лежат беседы (`memory.sqlite`, таблицы `conversations`, `messages`). SPEC: «Актуальные решения» — режимы, беседы, темы. PLAN: ссылка на этот план.

- [ ] **Step 5: Проверка и коммит**

Run: `npm test && npm run typecheck && npx eslint src tests --quiet && npx prettier --check src tests && npx electron-vite build`
Expected: PASS.
```bash
git add -A README.md docs apps/desktop && git commit -m "Полировка интерфейса по critique/polish, чек-лист и документация"
```

---

## После плана

1. Полный прогон проверок.
2. Ревью всей ветки свежим ревьюером.
3. Исправления, отчёт автору со скриншотами.
4. Слияние — по решению автора.
