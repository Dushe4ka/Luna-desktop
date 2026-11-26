import { mkdirSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Memory, Task } from './store'

/**
 * Зеркало памяти в Obsidian: читаемые заметки в папке «Память Luna» основного vault (решение автора).
 * SQLite остаётся источником истины; заметки перезаписываются целиком при каждом изменении.
 */
export function writeVault(vaultDir: string, tasks: Task[], memories: Memory[]): void {
  const tasksDir = join(vaultDir, 'Задачи')
  mkdirSync(tasksDir, { recursive: true })
  // Удаляем заметки задач, которых больше нет в памяти, чтобы не оставлять следы в Obsidian.
  const keep = new Set(tasks.map((t) => `${t.id}.md`))
  for (const name of readdirSync(tasksDir)) {
    if (name.endsWith('.md') && !keep.has(name)) unlinkSync(join(tasksDir, name))
  }
  for (const t of tasks) {
    const body = [
      '---',
      `id: ${t.id}`,
      `status: ${t.status}`,
      `due: ${t.due ?? ''}`,
      `created: ${t.createdAt}`,
      `updated: ${t.updatedAt}`,
      '---',
      '',
      `# ${t.title}`,
      '',
      t.summary || '_Итог пока не записан._',
      ''
    ].join('\n')
    writeFileSync(join(tasksDir, `${t.id}.md`), body, 'utf8')
  }
  const facts = memories
    .map((m) => `- ${m.content}  \n  _${m.layer}, ${m.createdAt.slice(0, 10)}_`)
    .join('\n')
  writeFileSync(
    join(vaultDir, 'Факты.md'),
    `# Факты и профиль Луны\n\n${facts || '_Пока пусто._'}\n`,
    'utf8'
  )
}
