import { describe, expect, it } from 'vitest'
import { stripUiPatch } from '../../src/main/ipc/settings-patch'

describe('stripUiPatch', () => {
  it('убирает поля главного процесса и отделяет confirmFull', () => {
    const { patch, confirmFull } = stripUiPatch({
      model: 'm',
      activeConversationId: 'x',
      viewMode: 'orb',
      orbPosition: { x: 1, y: 2 },
      windowBounds: { x: 0, y: 0, width: 1, height: 1 },
      confirmFull: true
    })
    expect(patch).toEqual({ model: 'm' })
    expect(confirmFull).toBe(true)
  })
})
