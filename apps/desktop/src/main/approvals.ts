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

  decide(id: string, allow: boolean): boolean {
    const index = this.entries.findIndex((e) => e.id === id)
    if (index === -1) return false
    const [entry] = this.entries.splice(index, 1)
    entry.resolve(allow)
    this.notify()
    return true
  }

  cancelAll(): number {
    const count = this.entries.length
    for (const entry of this.entries.splice(0)) entry.resolve(false)
    if (count) this.notify()
    return count
  }

  current(): PendingApproval | null {
    const first = this.entries[0]
    return first ? { id: first.id, description: first.description } : null
  }

  private notify(): void {
    this.onChange(this.current())
  }
}
