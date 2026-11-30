import type {
  CanvasNode,
  ISODay,
  TaskFields,
  TaskPriority,
  TaskSortKey,
  TaskStatus,
  TaskViewPrefs,
} from '@/types/domain';
import { TASK_PRIORITIES, TASK_STATUSES } from '@/types/domain';
import { defaultTaskFields } from './factories';
import { daysBetween, nowISO, todayISODay } from './time';

export type TaskNode = CanvasNode & { kind: 'task'; task: TaskFields };

export const isTask = (node: CanvasNode | undefined | null): node is TaskNode =>
  !!node && node.kind === 'task' && node.task !== null;

export const STATUS_LABELS: Record<TaskStatus, string> = {
  backlog: 'Backlog',
  todo: 'To do',
  in_progress: 'In progress',
  in_review: 'In review',
  completed: 'Completed',
  blocked: 'Blocked',
};

export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  none: 'No priority',
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  urgent: 'Urgent',
};

export const PRIORITY_RANK: Record<TaskPriority, number> = {
  none: 0,
  low: 1,
  medium: 2,
  high: 3,
  urgent: 4,
};

export const STATUS_RANK: Record<TaskStatus, number> = Object.fromEntries(
  TASK_STATUSES.map((s, i) => [s, i]),
) as Record<TaskStatus, number>;

export const isCompleted = (node: CanvasNode): boolean =>
  isTask(node) && node.task.status === 'completed';

/** Progress 0–100. Derived from subtasks when any exist, otherwise the manual value (100 when completed). */
export function taskProgress(task: TaskFields): number {
  if (task.status === 'completed') return 100;
  if (task.subtasks.length > 0) {
    const done = task.subtasks.filter((s) => s.done).length;
    return Math.round((done / task.subtasks.length) * 100);
  }
  return Math.max(0, Math.min(100, Math.round(task.progress)));
}

export function isOverdue(task: TaskFields, today: ISODay = todayISODay()): boolean {
  return task.status !== 'completed' && !!task.dueDate && daysBetween(today, task.dueDate) < 0;
}

export function isDueSoon(
  task: TaskFields,
  withinDays = 7,
  today: ISODay = todayISODay(),
): boolean {
  if (task.status === 'completed' || !task.dueDate) return false;
  const diff = daysBetween(today, task.dueDate);
  return diff >= 0 && diff <= withinDays;
}

/**
 * Apply a status change, keeping `completedAt` consistent.
 * Completing stamps the time; leaving "completed" clears it.
 */
export function withStatus(task: TaskFields, status: TaskStatus): TaskFields {
  if (task.status === status) return task;
  return {
    ...task,
    status,
    completedAt: status === 'completed' ? nowISO() : null,
  };
}

export function toggleCompletion(task: TaskFields): TaskFields {
  return withStatus(task, task.status === 'completed' ? 'todo' : 'completed');
}

/**
 * Convert an idea (or sticky/text) into a task. Title, description, tags and color are
 * preserved. If the node was a task before, its previous task fields are restored.
 */
export function convertToTask(
  node: CanvasNode,
  defaults: { status?: TaskStatus; priority?: TaskPriority } = {},
): CanvasNode {
  if (node.kind === 'task' && node.task) return node;
  const title = node.title.trim() || firstLine(node.description) || 'Untitled task';
  return {
    ...node,
    kind: 'task',
    title,
    width: null,
    height: null,
    task:
      node.task ??
      defaultTaskFields({
        status: defaults.status ?? 'todo',
        priority: defaults.priority ?? 'none',
      }),
    updatedAt: nowISO(),
  };
}

/** Turn a task back into an idea. Task fields are kept so converting back restores them. */
export function convertToIdea(node: CanvasNode): CanvasNode {
  if (node.kind !== 'task') return node;
  return { ...node, kind: 'idea', updatedAt: nowISO() };
}

function firstLine(text: string): string {
  return text.split('\n')[0]?.trim().slice(0, 120) ?? '';
}

export function compareTasks(
  a: TaskNode,
  b: TaskNode,
  key: TaskSortKey,
  dir: 'asc' | 'desc',
): number {
  const sign = dir === 'asc' ? 1 : -1;
  let result: number;
  switch (key) {
    case 'priority':
      result = PRIORITY_RANK[a.task.priority] - PRIORITY_RANK[b.task.priority];
      break;
    case 'dueDate': {
      // Tasks without a due date always sort last, regardless of direction.
      if (!a.task.dueDate && !b.task.dueDate) result = 0;
      else if (!a.task.dueDate) return 1;
      else if (!b.task.dueDate) return -1;
      else result = a.task.dueDate.localeCompare(b.task.dueDate);
      break;
    }
    case 'title':
      result = a.title.localeCompare(b.title, undefined, { sensitivity: 'base' });
      break;
    case 'status':
      result = STATUS_RANK[a.task.status] - STATUS_RANK[b.task.status];
      break;
    case 'progress':
      result = taskProgress(a.task) - taskProgress(b.task);
      break;
    case 'manual':
    default:
      result = a.task.boardOrder - b.task.boardOrder;
  }
  if (result === 0 && key !== 'manual') result = a.task.boardOrder - b.task.boardOrder;
  return result * sign;
}

export function filterTasks(
  tasks: TaskNode[],
  prefs: Pick<TaskViewPrefs, 'query' | 'priority' | 'tag' | 'showCompleted'>,
): TaskNode[] {
  const q = prefs.query.trim().toLowerCase();
  return tasks.filter((t) => {
    if (!prefs.showCompleted && t.task.status === 'completed') return false;
    if (prefs.priority !== 'all' && t.task.priority !== prefs.priority) return false;
    if (prefs.tag !== 'all' && !t.tags.includes(prefs.tag)) return false;
    if (q && !`${t.title}\n${t.description}\n${t.tags.join(' ')}`.toLowerCase().includes(q))
      return false;
    return true;
  });
}

export function sortTasks(tasks: TaskNode[], key: TaskSortKey, dir: 'asc' | 'desc'): TaskNode[] {
  return [...tasks].sort((a, b) => compareTasks(a, b, key, dir));
}

export interface ProjectStats {
  totalTasks: number;
  completedTasks: number;
  remainingTasks: number;
  overdueTasks: number;
  dueSoonTasks: number;
  /** null when the project has no tasks, so the UI can show nothing rather than a fake 0%. */
  completionPercent: number | null;
  byStatus: Record<TaskStatus, number>;
  byPriority: Record<TaskPriority, number>;
  ideaCount: number;
}

export function computeStats(
  nodes: Iterable<CanvasNode>,
  today: ISODay = todayISODay(),
): ProjectStats {
  const byStatus = Object.fromEntries(TASK_STATUSES.map((s) => [s, 0])) as Record<
    TaskStatus,
    number
  >;
  const byPriority = Object.fromEntries(TASK_PRIORITIES.map((p) => [p, 0])) as Record<
    TaskPriority,
    number
  >;
  let total = 0;
  let completed = 0;
  let overdue = 0;
  let dueSoon = 0;
  let ideas = 0;
  for (const node of nodes) {
    if (node.kind === 'idea') ideas++;
    if (!isTask(node)) continue;
    total++;
    byStatus[node.task.status]++;
    byPriority[node.task.priority]++;
    if (node.task.status === 'completed') completed++;
    if (isOverdue(node.task, today)) overdue++;
    if (isDueSoon(node.task, 7, today)) dueSoon++;
  }
  return {
    totalTasks: total,
    completedTasks: completed,
    remainingTasks: total - completed,
    overdueTasks: overdue,
    dueSoonTasks: dueSoon,
    completionPercent: total === 0 ? null : Math.round((completed / total) * 100),
    byStatus,
    byPriority,
    ideaCount: ideas,
  };
}

/** Normalise a free-form tag: trimmed, single spaces, no leading '#', max 32 chars. */
export function normalizeTag(raw: string): string {
  return raw.trim().replace(/^#+/, '').replace(/\s+/g, ' ').trim().slice(0, 32);
}

export function parseTags(raw: string): string[] {
  const out: string[] = [];
  for (const part of raw.split(',')) {
    const tag = normalizeTag(part);
    if (tag && !out.includes(tag)) out.push(tag);
  }
  return out;
}
