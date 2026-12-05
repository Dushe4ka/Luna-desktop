import { DESKTOP_TOOLS } from './desktop'
import { FILE_TOOLS } from './files'
import { MEMORY_TOOLS } from './memory'
import { WEB_TOOLS } from './web'
import type { ToolSpec } from '../types'
import type { ToolDefinition } from './types'

export const ALL_TOOLS: ToolDefinition[] = [
  ...DESKTOP_TOOLS,
  ...FILE_TOOLS,
  ...WEB_TOOLS,
  ...MEMORY_TOOLS
]

const BY_NAME = new Map(ALL_TOOLS.map((t) => [t.spec.name, t]))

export function findTool(name: string): ToolDefinition | undefined {
  return BY_NAME.get(name)
}

/** Режим «наблюдать»: только чтение и просмотр памяти. */
export const READ_ONLY = (t: ToolDefinition): boolean =>
  t.risk === 'read' || t.spec.name === 'list_tasks' || t.spec.name === 'search_memory'

export function toolSpecs(filter: (t: ToolDefinition) => boolean = () => true): ToolSpec[] {
  return ALL_TOOLS.filter(filter).map((t) => t.spec)
}
