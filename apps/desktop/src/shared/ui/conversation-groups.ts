// Группировка и поиск бесед для боковой панели полного окна (спека §5).

export interface Grouped<T> {
  today: T[]
  yesterday: T[]
  earlier: T[]
}

/** Раздел полного окна. */
export type Section = 'chat' | 'tasks' | 'memory' | 'journal' | 'settings'

const startOfDay = (d: Date): number =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()

/** «Сегодня / Вчера / Ранее» по местному времени. */
export function groupByDay<T extends { updatedAt: string }>(items: T[], now: Date): Grouped<T> {
  const today = startOfDay(now)
  // Начало вчерашних суток считаем по календарю, а не «минус 24 часа»: так верно при переводе часов.
  const yesterday = startOfDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))
  const out: Grouped<T> = { today: [], yesterday: [], earlier: [] }
  for (const it of items) {
    const t = new Date(it.updatedAt).getTime()
    if (Number.isNaN(t)) out.earlier.push(it)
    else if (t >= today) out.today.push(it)
    else if (t >= yesterday) out.yesterday.push(it)
    else out.earlier.push(it)
  }
  return out
}

/** Поиск бесед по названию (спека §5: только по названию). */
export function filterByTitle<T extends { title: string }>(items: T[], query: string): T[] {
  const q = query.trim().toLocaleLowerCase('ru')
  return q ? items.filter((it) => it.title.toLocaleLowerCase('ru').includes(q)) : items
}

/** Новое название из поля переименования; null — переименовывать не нужно (пусто или без изменений). */
export function renameTarget(draft: string, current: string): string | null {
  const title = draft.trim()
  return title && title !== current ? title : null
}
