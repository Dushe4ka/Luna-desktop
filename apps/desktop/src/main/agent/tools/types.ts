// Реестр инструментов: типы описания инструмента, результата и контекста выполнения.
import type { WebHit, WebPage } from '../web-results'
import type { MemoryLayer, Persona, SearchProviderId, TaskStatus } from '../../../shared/types'
import type { ToolSpec } from '../types'

/** Уровень риска: auto — выполняется сразу, read — чтение, act — меняет данные, send — уходит наружу. */
export type ToolRisk = 'auto' | 'read' | 'act' | 'send'

export interface ToolResult {
  ok: boolean
  /** Текст, который увидит модель. */
  text: string
  /** Короткая запись для журнала (без чувствительных данных). */
  journal: string
}

export type ParseResult = { ok: true; args: Record<string, unknown> } | { ok: false; error: string }

/** Доступ инструментов к памяти. Реализация живёт в главном процессе. */
export interface MemoryAccess {
  createTask(title: string, due: string | null): { id: string; title: string; due: string | null }
  updateTaskStatus(
    id: string,
    status: TaskStatus,
    summary?: string
  ): { id: string; title: string; status: TaskStatus } | null
  listTasks(limit?: number): { id: string; title: string; status: TaskStatus; due: string | null }[]
  search(query: string): {
    tasks: { id: string; title: string; status: TaskStatus }[]
    memories: { content: string; layer: MemoryLayer }[]
  }
  addMemory(layer: MemoryLayer, content: string, source: 'explicit' | 'proposed'): unknown
  onChanged(): void
}

export interface ToolContext {
  foreground: { app: string; windowId: string } | null
  memory: MemoryAccess
  explicitMemory: boolean
  persona: Persona
  search: {
    provider: SearchProviderId
    searxngURL: string
    model: string
    /** Ключ OpenAI получают по запросу, чтобы ядро агента не зависело от Electron. */
    getOpenAIKey: () => Promise<string | null>
    /** Встроенный браузер (скрытое окно Chromium); ядро агента о Electron не знает. */
    browser: {
      search(query: string): Promise<WebHit[]>
      read(url: string): Promise<WebPage>
    }
  }
}

export interface ToolDefinition {
  spec: ToolSpec
  risk: ToolRisk
  parse(raw: Record<string, unknown>): ParseResult
  describe(args: Record<string, unknown>, targetApp: string | null): string
  run(args: Record<string, unknown>, ctx: ToolContext): Promise<ToolResult>
}
