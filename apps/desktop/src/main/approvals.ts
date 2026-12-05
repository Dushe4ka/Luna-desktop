import { randomUUID } from 'node:crypto'

/** Ожидающие подтверждения действий. Показывается первое в очереди; решение снимает его. */
export interface PendingApproval {
  /** Внутренний id карточки: новый на каждый запрос, поэтому старый клик не решит новую карточку. */
  id: string
  description: string
}

/** Снятая карточка вместе с id вызова модели, по которому её просили. */
export interface SettledApproval extends PendingApproval {
  callId: string
}

interface Entry extends SettledApproval {
  resolve: (allow: boolean) => void
}

export class ApprovalQueue {
  private readonly entries: Entry[] = []

  constructor(private readonly onChange: (current: PendingApproval | null) => void) {}

  /** Ставит карточку в очередь. callId — id вызова модели, у карточки свой id. */
  request(callId: string, description: string): Promise<boolean> {
    return new Promise((resolve) => {
      this.entries.push({ id: randomUUID(), callId, description, resolve })
      if (this.entries.length === 1) this.notify()
    })
  }

  /** Решение по карточке (её внутренний id). Возвращает решённую карточку или null, если её уже нет. */
  decide(id: string, allow: boolean): SettledApproval | null {
    const index = this.entries.findIndex((e) => e.id === id)
    if (index === -1) return null
    const [entry] = this.entries.splice(index, 1)
    entry.resolve(allow)
    this.notify()
    return settled(entry)
  }

  /** Отклоняет всё ожидающее. Возвращает отменённые карточки. */
  cancelAll(): SettledApproval[] {
    const cancelled = this.entries.splice(0)
    for (const entry of cancelled) entry.resolve(false)
    if (cancelled.length) this.notify()
    return cancelled.map(settled)
  }

  current(): PendingApproval | null {
    const first = this.entries[0]
    return first ? { id: first.id, description: first.description } : null
  }

  private notify(): void {
    this.onChange(this.current())
  }
}

function settled({ id, callId, description }: Entry): SettledApproval {
  return { id, callId, description }
}
