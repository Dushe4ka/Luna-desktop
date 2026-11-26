import { describe, expect, it } from 'vitest'
import { DESKTOP_TOOLS } from '../../../src/main/agent/tools/desktop'
import type { ToolDefinition } from '../../../src/main/agent/tools/types'

const tool = (name: string): ToolDefinition => DESKTOP_TOOLS.find((t) => t.spec.name === name)!

describe('разбор аргументов', () => {
  it('open_app: только безопасное имя', () => {
    expect(tool('open_app').parse({ app: 'Calculator' }).ok).toBe(true)
    expect(tool('open_app').parse({ app: 'Calc; rm -rf /' }).ok).toBe(false)
  })
  it('press_key: только return, escape, tab', () => {
    expect(tool('press_key').parse({ key: 'return' }).ok).toBe(true)
    expect(tool('press_key').parse({ key: 'f12' }).ok).toBe(false)
  })
  it('desktop_press: закрытие приложений запрещено', () => {
    expect(tool('desktop_press').parse({ combo: 'cmd+q' }).ok).toBe(false)
    expect(tool('desktop_press').parse({ combo: 'cmd+w' }).ok).toBe(false)
    expect(tool('desktop_press').parse({ combo: 'cmd+c' }).ok).toBe(true)
  })
  it('type_text: текст не пустой и не длиннее 500', () => {
    expect(tool('type_text').parse({ text: '' }).ok).toBe(false)
    expect(tool('type_text').parse({ text: 'x'.repeat(501) }).ok).toBe(false)
    expect(tool('type_text').parse({ text: 'привет' }).ok).toBe(true)
  })
  it('desktop_type: нужна ссылка из снимка', () => {
    expect(tool('desktop_type').parse({ ref: '', text: 'x' }).ok).toBe(false)
    expect(tool('desktop_type').parse({ ref: '@s1:e2', text: 'x' }).ok).toBe(true)
  })
})
