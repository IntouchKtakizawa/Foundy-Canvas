import { useMemo } from 'react';
import { Search } from 'lucide-react';
import type { TaskPriority, TaskSortKey, TaskViewPrefs } from '@/types/domain';
import { TASK_PRIORITIES } from '@/types/domain';
import { PRIORITY_LABELS, isTask, type TaskNode } from '@/domain/tasks';
import { useDocument } from '@/stores/documentStore';
import { Select, Switch } from '@/components/ui/controls';

/** Shared filtering & sorting for task views. Preferences are saved per project and per view. */
export function useTaskPrefs(view: 'kanban' | 'list') {
  const prefs = useDocument((s) => s.project!.view[view]);
  const update = (patch: Partial<TaskViewPrefs>) => {
    const s = useDocument.getState();
    if (!s.project) return;
    s.updateProject({ view: { ...s.project.view, [view]: { ...s.project.view[view], ...patch } } });
  };
  return [prefs, update] as const;
}

export function useAllTasks(): TaskNode[] {
  const nodes = useDocument((s) => s.nodes);
  return useMemo(() => Object.values(nodes).filter(isTask), [nodes]);
}

export function TaskToolbar({
  prefs,
  update,
  sortOptions,
  children,
}: {
  prefs: TaskViewPrefs;
  update: (p: Partial<TaskViewPrefs>) => void;
  sortOptions: Array<{ value: TaskSortKey; label: string }>;
  children?: React.ReactNode;
}) {
  const tasks = useAllTasks();
  const tags = useMemo(() => [...new Set(tasks.flatMap((t) => t.tags))].sort(), [tasks]);
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2 md:px-4">
      <div className="relative w-full sm:w-56">
        <Search
          size={14}
          className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-subtle"
        />
        <input
          className="fc-input h-7 pl-8 text-xs"
          placeholder="Filter tasks"
          aria-label="Filter tasks"
          value={prefs.query}
          onChange={(e) => update({ query: e.target.value })}
        />
      </div>
      <Select
        aria-label="Filter by priority"
        className="w-36 [&_select]:h-7 [&_select]:text-xs"
        value={prefs.priority}
        onChange={(e) => update({ priority: e.target.value as TaskPriority | 'all' })}
      >
        <option value="all">All priorities</option>
        {TASK_PRIORITIES.map((p) => (
          <option key={p} value={p}>
            {PRIORITY_LABELS[p]}
          </option>
        ))}
      </Select>
      {tags.length > 0 && (
        <Select
          aria-label="Filter by tag"
          className="w-32 [&_select]:h-7 [&_select]:text-xs"
          value={prefs.tag}
          onChange={(e) => update({ tag: e.target.value })}
        >
          <option value="all">All tags</option>
          {tags.map((t) => (
            <option key={t} value={t}>
              #{t}
            </option>
          ))}
        </Select>
      )}
      <Select
        aria-label="Sort tasks"
        className="w-40 [&_select]:h-7 [&_select]:text-xs"
        value={`${prefs.sort}:${prefs.sortDir}`}
        onChange={(e) => {
          const [sort, sortDir] = e.target.value.split(':') as [TaskSortKey, 'asc' | 'desc'];
          update({ sort, sortDir });
        }}
      >
        {sortOptions.flatMap((o) =>
          o.value === 'manual'
            ? [
                <option key="manual" value="manual:asc">
                  {o.label}
                </option>,
              ]
            : [
                <option
                  key={`${o.value}:asc`}
                  value={`${o.value}:${o.value === 'priority' ? 'desc' : 'asc'}`}
                >
                  {o.label}
                </option>,
              ],
        )}
      </Select>
      <div className="[&_label]:py-0">
        <Switch
          checked={prefs.showCompleted}
          onChange={(v) => update({ showCompleted: v })}
          label="Show completed"
        />
      </div>
      <div className="ml-auto flex items-center gap-2">{children}</div>
    </div>
  );
}
