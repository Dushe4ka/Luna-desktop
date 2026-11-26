/** Ожидающие подтверждения действий. Показывается первое в очереди; решение снимает его. */
export interface PendingApproval {
  id: string
  description: string
}

interface Entry extends PendingApproval {
  resolve: (allow: boolean) => void
}

export class ApprovalQueue {
  private readonly entries: Entry[] = []

  constructor(private readonly onChange: (current: PendingApproval | null) => void) {}

  request(id: string, description: string): Promise<boolean> {
    return new Promise((resolve) => {
      this.entries.push({ id, description, resolve })
      if (this.entries.length === 1) this.notify()
    })
  }

  /** Решение по карточке. Возвращает решённую карточку или null, если её уже нет. */
  decide(id: string, allow: boolean): PendingApproval | null {
    const index = this.entries.findIndex((e) => e.id === id)
    if (index === -1) return null
    const [entry] = this.entries.splice(index, 1)
    entry.resolve(allow)
    this.notify()
    return { id: entry.id, description: entry.description }
  }

  /** Отклоняет всё ожидающее. Возвращает отменённые карточки. */
  cancelAll(): PendingApproval[] {
    const cancelled = this.entries.splice(0)
    for (const entry of cancelled) entry.resolve(false)
    if (cancelled.length) this.notify()
    return cancelled.map(({ id, description }) => ({ id, description }))
  }

  current(): PendingApproval | null {
    const first = this.entries[0]
    return first ? { id: first.id, description: first.description } : null
  }

  private notify(): void {
    this.onChange(this.current())
  }
}
