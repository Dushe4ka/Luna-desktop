import { describe, expect, it } from 'vitest'
import { ApprovalQueue } from '../../src/main/approvals'

describe('ApprovalQueue', () => {
  it('решение разрешает ожидание и снимает карточку', async () => {
    const shown: (string | null)[] = []
    const q = new ApprovalQueue((c) => shown.push(c?.id ?? null))
    const wait = q.request('a', 'Открыть Калькулятор')
    expect(q.current()?.id).toBe('a')
    expect(q.decide('a', true)).toEqual({ id: 'a', description: 'Открыть Калькулятор' })
    await expect(wait).resolves.toBe(true)
    expect(shown).toEqual(['a', null])
  })
  it('cancelAll отклоняет всё ожидающее, повторное решение игнорируется', async () => {
    const q = new ApprovalQueue(() => undefined)
    const a = q.request('a', 'x')
    const b = q.request('b', 'y')
    expect(q.cancelAll()).toEqual([
      { id: 'a', description: 'x' },
      { id: 'b', description: 'y' }
    ])
    await expect(a).resolves.toBe(false)
    await expect(b).resolves.toBe(false)
    expect(q.decide('a', true)).toBeNull()
    expect(q.current()).toBeNull()
  })
  it('после отмены показывается следующая карточка, если она есть', async () => {
    const q = new ApprovalQueue(() => undefined)
    void q.request('a', 'x')
    void q.request('b', 'y')
    q.decide('a', false)
    expect(q.current()?.id).toBe('b')
  })
  it('решение по второй карточке возвращает её, а не первую', () => {
    const q = new ApprovalQueue(() => undefined)
    void q.request('a', 'x')
    void q.request('b', 'y')
    expect(q.decide('b', true)).toEqual({ id: 'b', description: 'y' })
    expect(q.current()?.id).toBe('a')
  })
})
