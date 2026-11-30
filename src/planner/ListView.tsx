import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Check, ListChecks, Plus, Trash2, X } from 'lucide-react';
import type { ID, TaskPriority, TaskSortKey, TaskStatus } from '@/types/domain';
import { TASK_PRIORITIES, TASK_STATUSES } from '@/types/domain';
import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  filterTasks,
  isOverdue,
  parseTags,
  sortTasks,
  taskProgress,
  type TaskNode,
} from '@/domain/tasks';
import { useDocument } from '@/stores/documentStore';
import { useUI } from '@/stores/uiStore';
import { Button } from '@/components/ui/Button';
import { EmptyState, Select } from '@/components/ui/controls';
import { cn } from '@/utilities/cn';
import { TaskToolbar, useAllTasks, useTaskPrefs } from './TaskToolbar';

const SORTS = [
  { value: 'dueDate' as const, label: 'Due date' },
  { value: 'priority' as const, label: 'Priority' },
  { value: 'status' as const, label: 'Status' },
  { value: 'title' as const, label: 'Title' },
  { value: 'progress' as const, label: 'Progress' },
  { value: 'manual' as const, label: 'Board order' },
];

const COLUMNS: Array<{ key: TaskSortKey | null; label: string; className: string }> = [
  { key: 'title', label: 'Task', className: 'min-w-[240px]' },
  { key: 'status', label: 'Status', className: 'w-36' },
  { key: 'priority', label: 'Priority', className: 'w-32' },
  { key: 'dueDate', label: 'Due date', className: 'w-40' },
  { key: 'progress', label: 'Progress', className: 'w-32' },
  { key: null, label: 'Tags', className: 'min-w-[160px]' },
];

/** Accessible table of every task, with inline editing and bulk actions. */
export default function ListView() {
  const [prefs, update] = useTaskPrefs('list');
  const all = useAllTasks();
  const s = useDocument.getState();
  const selection = useDocument((st) => st.selection.nodes);
  const setSelection = useDocument((st) => st.setSelection);
  const locked = useUI((st) => st.canvasLocked);
  const setInspectorOpen = useUI((st) => st.setInspectorOpen);
  const [checked, setChecked] = useState<Set<ID>>(new Set());
  const [draft, setDraft] = useState('');

  const rows = useMemo(
    () => sortTasks(filterTasks(all, prefs), prefs.sort, prefs.sortDir),
    [all, prefs],
  );
  const checkedIds = rows.filter((r) => checked.has(r.id)).map((r) => r.id);
  const allChecked = rows.length > 0 && checkedIds.length === rows.length;

  const toggleSort = (key: TaskSortKey) => {
    if (prefs.sort === key) update({ sortDir: prefs.sortDir === 'asc' ? 'desc' : 'asc' });
    else update({ sort: key, sortDir: key === 'priority' ? 'desc' : 'asc' });
  };

  const bulk = (label: string, fn: (t: TaskNode) => TaskNode['task']) =>
    s.commit(label, ({ nodes, edges }) => {
      const next = { ...nodes };
      for (const id of checkedIds) {
        const n = next[id] as TaskNode | undefined;
        if (n?.task) next[id] = { ...n, task: fn(n), updatedAt: new Date().toISOString() };
      }
      return { nodes: next, edges };
    });

  const addTask = () => {
    if (!draft.trim()) return;
    s.createTaskQuick(draft, 'todo');
    setDraft('');
  };

  if (all.length === 0) {
    return (
      <EmptyState
        className="h-full"
        icon={<ListChecks />}
        title="No tasks yet"
        description="Select an idea on the canvas and choose “Convert to task”, or add one here."
        action={
          !locked && (
            <input
              className="fc-input w-72"
              placeholder="New task title, then Enter"
              aria-label="New task"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addTask()}
            />
          )
        }
      />
    );
  }

  return (
    <div className="flex h-full flex-col">
      <TaskToolbar prefs={prefs} update={update} sortOptions={SORTS}>
        <span className="text-xs text-muted">
          {rows.length} of {all.length} tasks
        </span>
      </TaskToolbar>

      {checkedIds.length > 0 && !locked && (
        <div
          className="flex flex-wrap items-center gap-2 border-b border-line bg-accent/5 px-3 py-2 text-sm md:px-4"
          role="region"
          aria-label="Bulk actions"
        >
          <span className="font-medium">{checkedIds.length} selected</span>
          <Select
            aria-label="Set status for selected"
            className="w-36 [&_select]:h-7 [&_select]:text-xs"
            value=""
            onChange={(e) => {
              const status = e.target.value as TaskStatus;
              bulk('Set status', (t) => ({
                ...t.task,
                status,
                completedAt:
                  status === 'completed' ? (t.task.completedAt ?? new Date().toISOString()) : null,
              }));
            }}
          >
            <option value="" disabled>
              Set status…
            </option>
            {TASK_STATUSES.map((st) => (
              <option key={st} value={st}>
                {STATUS_LABELS[st]}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Set priority for selected"
            className="w-36 [&_select]:h-7 [&_select]:text-xs"
            value=""
            onChange={(e) =>
              bulk('Set priority', (t) => ({ ...t.task, priority: e.target.value as TaskPriority }))
            }
          >
            <option value="" disabled>
              Set priority…
            </option>
            {TASK_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {PRIORITY_LABELS[p]}
              </option>
            ))}
          </Select>
          <Button
            size="sm"
            icon={<Trash2 size={13} />}
            variant="ghost"
            className="text-danger"
            onClick={() => {
              s.deleteElements(checkedIds, []);
              setChecked(new Set());
            }}
          >
            Delete
          </Button>
          <Button
            size="sm"
            variant="ghost"
            icon={<X size={13} />}
            onClick={() => setChecked(new Set())}
          >
            Clear
          </Button>
        </div>
      )}

      <div className="scrollbar-thin min-h-0 flex-1 overflow-auto">
        <table className="w-full min-w-[860px] border-separate border-spacing-0 text-sm">
          <caption className="sr-only">
            Tasks in this project. Sorted by {prefs.sort},{' '}
            {prefs.sortDir === 'asc' ? 'ascending' : 'descending'}.
          </caption>
          <thead className="sticky top-0 z-10 bg-canvas">
            <tr>
              <th scope="col" className="w-10 border-b border-line px-3 py-2">
                <input
                  type="checkbox"
                  aria-label="Select all visible tasks"
                  checked={allChecked}
                  onChange={() =>
                    setChecked(allChecked ? new Set() : new Set(rows.map((r) => r.id)))
                  }
                  className="h-4 w-4 cursor-pointer accent-[rgb(var(--fc-accent))]"
                />
              </th>
              <th scope="col" className="w-8 border-b border-line">
                <span className="sr-only">Completed</span>
              </th>
              {COLUMNS.map((c) => (
                <th
                  key={c.label}
                  scope="col"
                  aria-sort={
                    c.key && prefs.sort === c.key
                      ? prefs.sortDir === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : undefined
                  }
                  className={cn(
                    'border-b border-line px-2 py-2 text-left text-xs font-medium text-muted',
                    c.className,
                  )}
                >
                  {c.key ? (
                    <button
                      className="inline-flex items-center gap-1 hover:text-fg"
                      onClick={() => toggleSort(c.key!)}
                    >
                      {c.label}
                      {prefs.sort === c.key &&
                        (prefs.sortDir === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}
                    </button>
                  ) : (
                    c.label
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => (
              <Row
                key={t.id}
                task={t}
                locked={locked}
                checked={checked.has(t.id)}
                selected={selection.includes(t.id)}
                onCheck={() =>
                  setChecked((prev) => {
                    const next = new Set(prev);
                    if (next.has(t.id)) next.delete(t.id);
                    else next.add(t.id);
                    return next;
                  })
                }
                onSelect={() => {
                  setSelection({ nodes: [t.id], edges: [] });
                  setInspectorOpen(true);
                }}
              />
            ))}
          </tbody>
        </table>
        {!locked && (
          <div className="flex items-center gap-2 px-3 py-2 md:px-4">
            <Plus size={15} className="text-subtle" aria-hidden />
            <input
              className="h-8 flex-1 rounded-md border border-transparent bg-transparent px-2 text-sm placeholder:text-subtle hover:border-line focus:border-accent focus:outline-none focus-visible:outline-none"
              placeholder="Add a task"
              aria-label="Add a task"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addTask()}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function Row({
  task,
  locked,
  checked,
  selected,
  onCheck,
  onSelect,
}: {
  task: TaskNode;
  locked: boolean;
  checked: boolean;
  selected: boolean;
  onCheck: () => void;
  onSelect: () => void;
}) {
  const s = useDocument.getState();
  const t = task.task;
  const done = t.status === 'completed';
  const overdue = isOverdue(t);
  const [tagsDraft, setTagsDraft] = useState<string | null>(null);
  const cell = 'border-b border-line px-2 py-1.5 align-middle';
  return (
    <tr
      className={cn('group transition-colors', selected ? 'bg-accent/5' : 'hover:bg-hover/60')}
      onClick={onSelect}
    >
      <td className={cn(cell, 'px-3')} onClick={(e) => e.stopPropagation()}>
        <input
          type="checkbox"
          aria-label={`Select “${task.title}”`}
          checked={checked}
          onChange={onCheck}
          className="h-4 w-4 cursor-pointer accent-[rgb(var(--fc-accent))]"
        />
      </td>
      <td className={cell} onClick={(e) => e.stopPropagation()}>
        <button
          role="checkbox"
          aria-checked={done}
          aria-label={done ? 'Mark not completed' : 'Mark completed'}
          disabled={locked}
          onClick={() => s.toggleTaskComplete(task.id)}
          className={cn(
            'flex h-4 w-4 items-center justify-center rounded border',
            done
              ? 'border-success bg-success text-white'
              : 'border-line-strong hover:border-accent',
          )}
        >
          {done && <Check size={11} strokeWidth={3} />}
        </button>
      </td>
      <td className={cell}>
        <input
          aria-label="Task title"
          value={task.title}
          disabled={locked}
          onClick={(e) => e.stopPropagation()}
          onFocus={onSelect}
          onChange={(e) => s.updateNode(task.id, { title: e.target.value.slice(0, 500) }, 'title')}
          className={cn(
            'h-7 w-full rounded border border-transparent bg-transparent px-1.5 hover:border-line focus:border-accent focus:outline-none focus-visible:outline-none',
            done && 'text-muted line-through',
          )}
        />
      </td>
      <td className={cell} onClick={(e) => e.stopPropagation()}>
        <Select
          aria-label="Status"
          disabled={locked}
          className="[&_select]:h-7 [&_select]:border-transparent [&_select]:bg-transparent [&_select]:text-xs hover:[&_select]:border-line"
          value={t.status}
          onChange={(e) => s.setTaskStatus(task.id, e.target.value as TaskStatus)}
        >
          {TASK_STATUSES.map((st) => (
            <option key={st} value={st}>
              {STATUS_LABELS[st]}
            </option>
          ))}
        </Select>
      </td>
      <td className={cell} onClick={(e) => e.stopPropagation()}>
        <Select
          aria-label="Priority"
          disabled={locked}
          className="[&_select]:h-7 [&_select]:border-transparent [&_select]:bg-transparent [&_select]:text-xs hover:[&_select]:border-line"
          value={t.priority}
          onChange={(e) => s.updateTask(task.id, { priority: e.target.value as TaskPriority })}
        >
          {TASK_PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {PRIORITY_LABELS[p]}
            </option>
          ))}
        </Select>
      </td>
      <td className={cell} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-1">
          <input
            type="date"
            aria-label="Due date"
            disabled={locked}
            value={t.dueDate ?? ''}
            onChange={(e) => s.updateTask(task.id, { dueDate: e.target.value || null })}
            className={cn(
              'h-7 w-full rounded border border-transparent bg-transparent px-1 text-xs hover:border-line focus:border-accent focus:outline-none focus-visible:outline-none',
              overdue && 'font-semibold text-danger',
            )}
          />
          {overdue && <span className="sr-only">Overdue</span>}
        </div>
      </td>
      <td className={cell}>
        <div className="flex items-center gap-2">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line" aria-hidden>
            <div
              className="h-full rounded-full bg-accent"
              style={{ width: `${taskProgress(t)}%` }}
            />
          </div>
          <span className="w-8 text-right text-xs tabular-nums text-muted">{taskProgress(t)}%</span>
        </div>
      </td>
      <td className={cell} onClick={(e) => e.stopPropagation()}>
        <input
          aria-label="Tags, comma separated"
          disabled={locked}
          value={tagsDraft ?? task.tags.join(', ')}
          placeholder="—"
          onChange={(e) => setTagsDraft(e.target.value)}
          onBlur={() => {
            if (tagsDraft !== null) s.updateNode(task.id, { tags: parseTags(tagsDraft) });
            setTagsDraft(null);
          }}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          className="h-7 w-full rounded border border-transparent bg-transparent px-1.5 text-xs text-muted placeholder:text-subtle hover:border-line focus:border-accent focus:text-fg focus:outline-none focus-visible:outline-none"
        />
      </td>
    </tr>
  );
}
