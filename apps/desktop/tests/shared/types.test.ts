import { describe, expect, it } from 'vitest'
import { TASK_STATUSES, isOneOf } from '../../src/shared/types'

describe('isOneOf', () => {
  it('принимает значение из списка', () => {
    expect(isOneOf(TASK_STATUSES, 'done')).toBe(true)
  })
  it('отклоняет значение не из списка и не строки', () => {
    expect(isOneOf(TASK_STATUSES, 'finished')).toBe(false)
    expect(isOneOf(TASK_STATUSES, 3)).toBe(false)
    expect(isOneOf(TASK_STATUSES, undefined)).toBe(false)
  })
})
