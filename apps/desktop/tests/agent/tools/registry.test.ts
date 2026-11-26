import { describe, expect, it } from 'vitest'
import { ALL_TOOLS, READ_ONLY, findTool, toolSpecs } from '../../../src/main/agent/tools/registry'

describe('реестр', () => {
  it('имена уникальны', () => {
    const names = ALL_TOOLS.map((t) => t.spec.name)
    expect(new Set(names).size).toBe(names.length)
  })
  it('находит инструмент по имени', () => {
    expect(findTool('read_file')?.risk).toBe('read')
    expect(findTool('nope')).toBeUndefined()
  })
  it('режим «наблюдать» не содержит действий', () => {
    const names = toolSpecs(READ_ONLY).map((s) => s.name)
    expect(names).toContain('read_file')
    expect(names).not.toContain('run_command')
    expect(names).not.toContain('desktop_click')
  })
  it('у каждого инструмента описание для подтверждения', () => {
    for (const t of ALL_TOOLS) expect(t.describe({}, null).length).toBeGreaterThan(0)
  })
})
