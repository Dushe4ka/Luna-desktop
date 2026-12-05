import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { FILE_TOOLS, killRunningCommands } from '../../../src/main/agent/tools/files'
import type { ToolContext, ToolDefinition } from '../../../src/main/agent/tools/types'

const tool = (name: string): ToolDefinition => FILE_TOOLS.find((t) => t.spec.name === name)!
const ctx = {} as ToolContext
let dir = ''

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'luna-files-'))
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

describe('файлы', () => {
  it('пишет, читает и правит ровно одно вхождение', async () => {
    const file = join(dir, 'a', 'note.txt')
    expect((await tool('write_file').run({ path: file, content: 'привет\nтекст\n' }, ctx)).ok).toBe(
      true
    )
    const read = await tool('read_file').run({ path: file }, ctx)
    expect(read.text).toContain('привет')
    expect(read.journal).toBe(`read_file: ${file}`)
    expect(
      (await tool('edit_file').run({ path: file, old_text: 'текст', new_text: 'правка' }, ctx)).ok
    ).toBe(true)
    expect(readFileSync(file, 'utf8')).toBe('привет\nправка\n')
    const twice = await tool('edit_file').run({ path: file, old_text: '\n', new_text: '' }, ctx)
    expect(twice.ok).toBe(false)
  })
  it('журнал не содержит содержимого файла', async () => {
    const file = join(dir, 'secret.txt')
    await tool('write_file').run({ path: file, content: 'очень личное' }, ctx)
    const read = await tool('read_file').run({ path: file }, ctx)
    expect(read.journal).not.toContain('очень личное')
  })
})

describe('run_command', () => {
  it('возвращает вывод и код, не передаёт секреты из окружения', async () => {
    process.env.LUNA_TEST_API_KEY = 'sk-should-not-leak'
    const r = await tool('run_command').run(
      { command: 'echo hi; printenv LUNA_TEST_API_KEY; exit 3' },
      ctx
    )
    delete process.env.LUNA_TEST_API_KEY
    expect(r.ok).toBe(false)
    expect(r.text).toContain('hi')
    expect(r.text).not.toContain('sk-should-not-leak')
    expect(r.journal).toBe('$ echo hi; printenv LUNA_TEST_API_KEY; exit 3 → код 3')
  })

  it('не читает профили оболочки: переменная из .zshenv команде не видна', async () => {
    writeFileSync(join(dir, '.zshenv'), 'export LUNA_TEST_LEAK=1\n')
    const saved = { HOME: process.env.HOME, ZDOTDIR: process.env.ZDOTDIR }
    process.env.HOME = dir
    process.env.ZDOTDIR = dir
    try {
      const r = await tool('run_command').run(
        { command: 'echo "leak=${LUNA_TEST_LEAK:-нет}"; command -v ls' },
        ctx
      )
      expect(r.ok).toBe(true)
      expect(r.text).toContain('leak=нет')
      // PATH всё равно рабочий: обычные команды находятся.
      expect(r.text).toContain('/ls')
    } finally {
      for (const [name, value] of Object.entries(saved)) {
        if (value === undefined) delete process.env[name]
        else process.env[name] = value
      }
    }
  })
})

describe('fetch_url', () => {
  it('отклоняет не http(s)', () => {
    expect(tool('fetch_url').parse({ url: 'file:///etc/passwd' })).toEqual({
      ok: false,
      error: 'Разрешены только http и https.'
    })
  })
})

describe('write_file.parse', () => {
  it('требует текст, иначе файл молча обнулился бы', () => {
    expect(tool('write_file').parse({ path: '/tmp/x' })).toEqual({
      ok: false,
      error: 'Не указан текст.'
    })
    expect(tool('write_file').parse({ path: '/tmp/x', content: '' }).ok).toBe(true)
  })
})

describe('killRunningCommands', () => {
  it('останавливает команду вместе с потомками', async () => {
    const started = Date.now()
    const pending = tool('run_command').run({ command: 'sleep 30 & sleep 30; echo x' }, ctx)
    await new Promise((r) => setTimeout(r, 300))
    expect(killRunningCommands()).toBe(1)
    const r = await pending
    expect(Date.now() - started).toBeLessThan(3000)
    expect(r.ok).toBe(false)
  })
})
