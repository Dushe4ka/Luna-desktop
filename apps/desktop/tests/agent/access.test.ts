import { describe, expect, it } from 'vitest'
import { autoApprove, type AccessInput } from '../../src/main/agent/access'

const base = (over: Partial<AccessInput>): AccessInput => ({
  level: 'ask',
  allowlist: ['open_app:Calculator', 'run_command:git status'],
  toolName: 'open_app',
  risk: 'act',
  args: {},
  targetApp: null,
  explicitMemory: false,
  dangerous: false,
  ...over
})

describe('autoApprove', () => {
  it.each<[string, Partial<AccessInput>, boolean]>([
    ['auto всегда без вопроса', { risk: 'auto', toolName: 'create_task' }, true],
    ['ask: чтение спрашивает', { risk: 'read', toolName: 'read_file' }, false],
    ['safe: чтение без вопроса', { level: 'safe', risk: 'read', toolName: 'read_file' }, true],
    ['safe: действие спрашивает', { level: 'safe', risk: 'act' }, false],
    ['allowlist: приложение из списка', { level: 'allowlist', args: { app: 'Calculator' } }, true],
    ['allowlist: другое приложение', { level: 'allowlist', args: { app: 'Notes' } }, false],
    [
      'allowlist: команда из списка',
      { level: 'allowlist', toolName: 'run_command', args: { command: 'git status' } },
      true
    ],
    [
      'allowlist: отправка спрашивает',
      { level: 'allowlist', risk: 'send', toolName: 'press_key' },
      false
    ],
    ['full: действие без вопроса', { level: 'full' }, true],
    ['full: отправка без вопроса', { level: 'full', risk: 'send', toolName: 'press_key' }, true],
    [
      'full: снимок без вопроса',
      { level: 'full', risk: 'screenshot', toolName: 'read_screenshot' },
      true
    ],
    ['full: опасное спрашивает', { level: 'full', dangerous: true }, false],
    ['ask: снимок спрашивает', { risk: 'screenshot', toolName: 'read_screenshot' }, false],
    ['ask: явное «запомни» без вопроса', { toolName: 'remember', explicitMemory: true }, true],
    ['ask: «запомни» от модели спрашивает', { toolName: 'remember' }, false],
    ['safe: «запомни» от модели без вопроса', { level: 'safe', toolName: 'remember' }, true]
  ])('%s', (_name, over, expected) => {
    expect(autoApprove(base(over))).toBe(expected)
  })
})
