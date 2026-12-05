import type { AccessLevel } from '../../shared/types'
import type { ToolRisk } from './tools/types'

/**
 * Нужно ли спрашивать пользователя (спека §6, §17):
 * опасное — всегда спрашивает; auto (задачи, поиск в памяти) — никогда;
 * полный доступ — без вопросов; безопасный уровень — чтение и «запомни» без вопросов;
 * по списку — только записи списка; «спрашивать всегда» — всё спрашивает.
 */
export interface AccessInput {
  level: AccessLevel
  /** Записи вида "open_app:Calculator" или "run_command:git status". */
  allowlist: string[]
  toolName: string
  /** Класс риска инструмента; 'screenshot' — снимок окна (не инструмент реестра). */
  risk: ToolRisk | 'screenshot'
  args: Record<string, unknown>
  targetApp: string | null
  /** Память: «запомни» сказано прямо в этом запросе. */
  explicitMemory: boolean
  /** Опасно по risk.ts (команда, защищённый путь, опасный скрипт). */
  dangerous: boolean
}

/** true — выполнить без вопроса, false — спросить. */
export function autoApprove(input: AccessInput): boolean {
  if (input.dangerous) return false
  if (input.risk === 'auto') return true
  if (input.level === 'full') return true
  if (input.toolName === 'remember') return input.explicitMemory || input.level !== 'ask'
  if (input.risk === 'screenshot' || input.risk === 'send') return false
  if (input.level === 'safe') return input.risk === 'read'
  if (input.level === 'allowlist') return inAllowlist(input)
  return false
}

function inAllowlist(input: AccessInput): boolean {
  const app = String(input.args.app ?? input.targetApp ?? '')
  const command = String(input.args.command ?? '').trim()
  return (
    input.allowlist.includes(`${input.toolName}:${app}`) ||
    (command !== '' && input.allowlist.includes(`${input.toolName}:${command}`))
  )
}

/** Ключ записи в список разрешённых автоматических действий. */
export function allowKey(toolName: string, app: string): string {
  return `${toolName}:${app}`
}
