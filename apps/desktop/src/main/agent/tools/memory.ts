// Инструменты задач и памяти: создать и изменить задачу, показать список, найти и запомнить факт.

import { isSensitive } from '../../memory/policy'
import { MEMORY_LAYERS, TASK_STATUSES, isOneOf } from '../../../shared/types'
import { fail, invalid, ok, parsed, str } from './args'
import type { ToolDefinition } from './types'

const createTask: ToolDefinition = {
  spec: {
    name: 'create_task',
    description:
      'Создать карточку задачи, когда пользователь ставит цель, срок или обязательство. Карточка видна пользователю и её можно поправить.',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Короткое название задачи' },
        due: { type: 'string', description: 'Срок, если назван, например «пятница» или «30.11»' }
      },
      required: ['title'],
      additionalProperties: false
    }
  },
  risk: 'auto',
  parse: (raw) => (str(raw, 'title') ? parsed(raw) : invalid('Название задачи пустое.')),
  describe: (args) => `Создать задачу «${str(args, 'title')}»`,
  run: async (args, ctx) => {
    const task = ctx.memory.createTask(str(args, 'title'), str(args, 'due') || null)
    ctx.memory.onChanged()
    const due = task.due ? `, срок ${task.due}` : ''
    return ok(`Задача создана: «${task.title}»${due}. id: ${task.id}`, `create_task: ${task.title}`)
  }
}

const updateTask: ToolDefinition = {
  spec: {
    name: 'update_task',
    description:
      'Изменить статус задачи по её id: active, waiting, done или postponed. Итог можно записать в summary.',
    parameters: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        status: { type: 'string', enum: [...TASK_STATUSES] },
        summary: { type: 'string', description: 'Итог работы по задаче, если он известен' }
      },
      required: ['id', 'status'],
      additionalProperties: false
    }
  },
  risk: 'auto',
  parse: (raw) => {
    if (!str(raw, 'id')) return invalid('Не указан id задачи.')
    if (!isOneOf(TASK_STATUSES, str(raw, 'status'))) {
      return invalid(`Статус должен быть одним из: ${TASK_STATUSES.join(', ')}.`)
    }
    return parsed(raw)
  },
  describe: (args) => `Изменить статус задачи на ${str(args, 'status')}`,
  run: async (args, ctx) => {
    const status = str(args, 'status')
    if (!isOneOf(TASK_STATUSES, status))
      return fail('Неверный статус.', 'update_task: неверный статус')
    const task = ctx.memory.updateTaskStatus(
      str(args, 'id'),
      status,
      str(args, 'summary') || undefined
    )
    if (!task) return fail('Такой задачи нет.', `update_task: нет задачи ${str(args, 'id')}`)
    ctx.memory.onChanged()
    return ok(
      `Задача «${task.title}»: статус ${task.status}.`,
      `update_task: ${task.title} → ${task.status}`
    )
  }
}

const listTasks: ToolDefinition = {
  spec: {
    name: 'list_tasks',
    description:
      'Показать задачи пользователя со статусами. Используй, когда спрашивают о задачах или отчётах.',
    parameters: { type: 'object', properties: {}, additionalProperties: false }
  },
  risk: 'auto',
  parse: parsed,
  describe: () => 'Показать задачи',
  run: async (_args, ctx) => {
    const tasks = ctx.memory.listTasks(30)
    if (tasks.length === 0) return ok('Задач пока нет.', 'list_tasks')
    const lines = tasks.map(
      (t) => `- «${t.title}» — ${t.status}${t.due ? `, срок ${t.due}` : ''} (id ${t.id})`
    )
    return ok(lines.join('\n'), 'list_tasks')
  }
}

const searchMemory: ToolDefinition = {
  spec: {
    name: 'search_memory',
    description:
      'Найти в задачах и памяти записи по слову или фразе. Используй, когда пользователь спрашивает, что было раньше.',
    parameters: {
      type: 'object',
      properties: { query: { type: 'string' } },
      required: ['query'],
      additionalProperties: false
    }
  },
  risk: 'auto',
  parse: (raw) => (str(raw, 'query') ? parsed(raw) : invalid('Пустой запрос.')),
  describe: (args) => `Найти в памяти «${str(args, 'query')}»`,
  run: async (args, ctx) => {
    const found = ctx.memory.search(str(args, 'query'))
    const lines = [
      ...found.tasks.map((t) => `задача: «${t.title}» — ${t.status}`),
      ...found.memories.map((m) => `факт: ${m.content}`)
    ]
    return ok(
      lines.length ? lines.join('\n') : 'Ничего не найдено.',
      `search_memory: ${str(args, 'query')}`
    )
  }
}

const remember: ToolDefinition = {
  spec: {
    name: 'remember',
    description:
      'Запомнить факт о пользователе или его работе. Используй только если пользователь сказал «запомни» или подтвердил, что это стоит запомнить. Не запоминай болтовню и чувствительные данные.',
    parameters: {
      type: 'object',
      properties: {
        text: { type: 'string', description: 'Факт одной короткой фразой' },
        layer: { type: 'string', enum: [...MEMORY_LAYERS] }
      },
      required: ['text', 'layer'],
      additionalProperties: false
    }
  },
  risk: 'act',
  parse: (raw) => {
    if (!str(raw, 'text')) return invalid('Пустой факт не сохраняю.')
    if (!isOneOf(MEMORY_LAYERS, str(raw, 'layer')))
      return invalid(`Слой должен быть одним из: ${MEMORY_LAYERS.join(', ')}.`)
    return parsed(raw)
  },
  describe: (args) => `Запомнить: «${str(args, 'text')}»?`,
  run: async (args, ctx) => {
    const text = str(args, 'text')
    const layer = str(args, 'layer')
    if (!isOneOf(MEMORY_LAYERS, layer))
      return fail('Неверный слой памяти.', 'remember: неверный слой')
    if (isSensitive(text))
      return fail(
        'Это чувствительные данные, в память их не сохраняю.',
        'remember: отказ, чувствительное'
      )
    ctx.memory.addMemory(layer, text, ctx.explicitMemory ? 'explicit' : 'proposed')
    ctx.memory.onChanged()
    const verb = ctx.persona === 'male' ? 'Запомнил' : 'Запомнила'
    return ok(`${verb}: «${text}».`, `remember: ${layer}`)
  }
}

export const MEMORY_TOOLS: ToolDefinition[] = [
  createTask,
  updateTask,
  listTasks,
  searchMemory,
  remember
]
