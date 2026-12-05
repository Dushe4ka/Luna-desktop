import { describe, expect, it } from 'vitest'
import { ApprovalQueue } from '../../src/main/approvals'

describe('ApprovalQueue', () => {
  it('решение разрешает ожидание и снимает карточку', async () => {
    const shown: (string | null)[] = []
    const q = new ApprovalQueue((c) => shown.push(c?.id ?? null))
    const wait = q.request('call_a', 'Открыть Калькулятор')
    const card = q.current()!
    expect(card.description).toBe('Открыть Калькулятор')
    expect(q.decide(card.id, true)).toEqual({
      id: card.id,
      callId: 'call_a',
      description: 'Открыть Калькулятор'
    })
    await expect(wait).resolves.toBe(true)
    expect(shown).toEqual([card.id, null])
  })

  it('id карточки внутренний: не совпадает с id вызова модели', () => {
    const q = new ApprovalQueue(() => undefined)
    void q.request('call_a', 'x')
    expect(q.current()?.id).not.toBe('call_a')
    expect(q.decide('call_a', true)).toBeNull()
    expect(q.current()).not.toBeNull()
  })

  it('запоздалый клик по старой карточке не решает новую с тем же id вызова', async () => {
    const q = new ApprovalQueue(() => undefined)
    const first = q.request('a', 'старое')
    const staleId = q.current()!.id
    q.cancelAll()
    await expect(first).resolves.toBe(false)
    // Модель в новом ходе снова прислала вызов с id «a».
    void q.request('a', 'новое')
    expect(q.decide(staleId, true)).toBeNull()
    expect(q.current()?.description).toBe('новое')
  })

  it('cancelAll отклоняет всё ожидающее, повторное решение игнорируется', async () => {
    const q = new ApprovalQueue(() => undefined)
    const a = q.request('a', 'x')
    const aId = q.current()!.id
    const b = q.request('b', 'y')
    const cancelled = q.cancelAll()
    expect(cancelled.map(({ callId, description }) => ({ callId, description }))).toEqual([
      { callId: 'a', description: 'x' },
      { callId: 'b', description: 'y' }
    ])
    await expect(a).resolves.toBe(false)
    await expect(b).resolves.toBe(false)
    expect(q.decide(aId, true)).toBeNull()
    expect(q.current()).toBeNull()
  })

  it('после отмены показывается следующая карточка, если она есть', () => {
    const q = new ApprovalQueue(() => undefined)
    void q.request('a', 'x')
    void q.request('b', 'y')
    q.decide(q.current()!.id, false)
    expect(q.current()?.description).toBe('y')
  })
})
