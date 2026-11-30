import { memo, useMemo, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCorners,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type Announcements,
  type KeyboardCoordinateGetter,
  type DragStartEvent,
} from '@dnd-kit/core';
import { CalendarDays, Check, Link2, ListChecks, Plus } from 'lucide-react';
import type { ID, TaskStatus } from '@/types/domain';
import { TASK_STATUSES } from '@/types/domain';
import {
  STATUS_LABELS,
  filterTasks,
  isOverdue,
  sortTasks,
  taskProgress,
  type TaskNode,
} from '@/domain/tasks';
import { describeDue, formatDay } from '@/domain/time';
import { prerequisitesMap, unresolvedPrerequisites } from '@/domain/dependencies';
import { useDocument } from '@/stores/documentStore';
import { useUI } from '@/stores/uiStore';
import { usePreferences } from '@/stores/preferencesStore';
import { EmptyState } from '@/components/ui/controls';
import { PriorityBadge, STATUS_ICON, STATUS_TONE } from '@/nodes/taskVisuals';
import { cn } from '@/utilities/cn';
import { TaskToolbar, useAllTasks, useTaskPrefs } from '@/planner/TaskToolbar';

const SORTS = [
  { value: 'manual' as const, label: 'Manual order' },
  { value: 'priority' as const, label: 'Priority' },
  { value: 'dueDate' as const, label: 'Due date' },
  { value: 'title' as const, label: 'Title' },
];

const COLUMN_STEP = 284; // column width (272) + gap (12)
const CARD_STEP = 72;

const columnCoordinates: KeyboardCoordinateGetter = (event, { currentCoordinates }) => {
  switch (event.code) {
    case 'ArrowRight':
      return { ...currentCoordinates, x: currentCoordinates.x + COLUMN_STEP };
    case 'ArrowLeft':
      return { ...currentCoordinates, x: currentCoordinates.x - COLUMN_STEP };
    case 'ArrowDown':
      return { ...currentCoordinates, y: currentCoordinates.y + CARD_STEP };
    case 'ArrowUp':
      return { ...currentCoordinates, y: currentCoordinates.y - CARD_STEP };
    default:
      return undefined;
  }
};

export default function KanbanView() {
  const [prefs, update] = useTaskPrefs('kanban');
  const all = useAllTasks();
  const edges = useDocument((s) => s.edges);
  const nodes = useDocument((s) => s.nodes);
  const setTaskStatus = useDocument((s) => s.setTaskStatus);
  const locked = useUI((s) => s.canvasLocked);
  const [activeId, setActiveId] = useState<ID | null>(null);

  const visible = useMemo(
    () => sortTasks(filterTasks(all, prefs), prefs.sort, prefs.sortDir),
    [all, prefs],
  );
  const columns = useMemo(() => {
    const map = Object.fromEntries(TASK_STATUSES.map((s) => [s, [] as TaskNode[]])) as Record<
      TaskStatus,
      TaskNode[]
    >;
    for (const t of visible) map[t.task.status].push(t);
    return map;
  }, [visible]);
  const prereqs = useMemo(() => prerequisitesMap(Object.values(edges), nodes), [edges, nodes]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    // Arrow keys jump a whole column (or roughly one card) instead of dnd-kit's default 25 px steps.
    useSensor(KeyboardSensor, { coordinateGetter: columnCoordinates }),
  );

  const onDragStart = (e: DragStartEvent) => setActiveId(String(e.active.id));
  const onDragEnd = (e: DragEndEvent) => {
    setActiveId(null);
    const id = String(e.active.id);
    const over = e.over?.id ? String(e.over.id) : null;
    if (!over) return;
    const task = useDocument.getState().nodes[id] as TaskNode | undefined;
    if (!task) return;
    let status: TaskStatus;
    let order: number | undefined;
    if (over.startsWith('col:')) {
      status = over.slice(4) as TaskStatus;
      const list = columns[status].filter((t) => t.id !== id);
      order = list.length ? Math.max(...list.map((t) => t.task.boardOrder)) + 1 : Date.now();
    } else {
      const target = useDocument.getState().nodes[over] as TaskNode | undefined;
      if (!target || target.id === id) return;
      status = target.task.status;
      // Drop before the hovered card (manual order only).
      const list = columns[status].filter((t) => t.id !== id);
      const idx = list.findIndex((t) => t.id === target.id);
      const prev = list[idx - 1];
      order = prev
        ? (prev.task.boardOrder + target.task.boardOrder) / 2
        : target.task.boardOrder - 1;
    }
    if (prefs.sort !== 'manual') order = undefined;
    if (status === task.task.status && order === undefined) return;
    setTaskStatus(id, status, order);
  };

  const active = activeId ? (nodes[activeId] as TaskNode | undefined) : undefined;

  // Screen-reader announcements use task titles and column names instead of internal ids.
  const describe = (id: string | number | undefined | null) => {
    if (id === undefined || id === null) return 'nowhere';
    const key = String(id);
    if (key.startsWith('col:')) return `the ${STATUS_LABELS[key.slice(4) as TaskStatus]} column`;
    const n = useDocument.getState().nodes[key];
    return n
      ? `“${n.title || 'Untitled task'}” in ${STATUS_LABELS[(n as TaskNode).task.status]}`
      : 'a task';
  };
  const title = (id: string | number) =>
    useDocument.getState().nodes[String(id)]?.title || 'Untitled task';
  const announcements: Announcements = {
    onDragStart: ({ active: a }) =>
      `Picked up task “${title(a.id)}”. Use the arrow keys to move between columns.`,
    // Hovering over its own starting place isn't news; keep the pick-up instructions audible.
    onDragOver: ({ active: a, over }) =>
      over && over.id !== a.id ? `Task “${title(a.id)}” is over ${describe(over.id)}.` : undefined,
    onDragEnd: ({ active: a, over }) =>
      over
        ? `Task “${title(a.id)}” was dropped on ${describe(over.id)}.`
        : `Task “${title(a.id)}” was dropped.`,
    onDragCancel: ({ active: a }) => `Moving “${title(a.id)}” was cancelled.`,
  };

  if (all.length === 0) {
    return (
      <div className="flex h-full flex-col">
        <EmptyState
          className="flex-1"
          icon={<ListChecks />}
          title="No tasks yet"
          description="Convert ideas on the canvas into tasks, or add one to a column below."
          action={<QuickAdd status="todo" alwaysOpen />}
        />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <TaskToolbar prefs={prefs} update={update} sortOptions={SORTS}>
        <span className="text-xs text-muted">
          {visible.length} of {all.length} tasks
        </span>
      </TaskToolbar>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        accessibility={{
          announcements,
          screenReaderInstructions: {
            draggable:
              'To move a task, press Space, use the arrow keys to choose a column, then press Space again. Press Escape to cancel.',
          },
        }}
        // A narrow edge zone: the default (20% of the board) scrolls away from the column you're aiming at.
        autoScroll={{ threshold: { x: 0.06, y: 0.1 }, acceleration: 6 }}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onDragCancel={() => setActiveId(null)}
      >
        <div className="scrollbar-thin flex min-h-0 flex-1 snap-x gap-3 overflow-x-auto p-3 md:p-4">
          {TASK_STATUSES.filter((s) => prefs.showCompleted || s !== 'completed').map((status) => (
            <Column
              key={status}
              status={status}
              tasks={columns[status]}
              locked={locked}
              prereqs={prereqs}
            />
          ))}
        </div>
        <DragOverlay dropAnimation={{ duration: 150, easing: 'ease-out' }}>
          {active ? <Card task={active} blockedBy={0} overlay /> : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}

function Column({
  status,
  tasks,
  locked,
  prereqs,
}: {
  status: TaskStatus;
  tasks: TaskNode[];
  locked: boolean;
  prereqs: Map<ID, ID[]>;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `col:${status}`, disabled: locked });
  const nodes = useDocument((s) => s.nodes);
  const Icon = STATUS_ICON[status];
  return (
    <section
      ref={setNodeRef}
      aria-label={`${STATUS_LABELS[status]} column, ${tasks.length} task${tasks.length === 1 ? '' : 's'}`}
      className={cn(
        'flex w-[272px] shrink-0 snap-start flex-col rounded-xl border bg-surface transition-colors',
        isOver ? 'border-accent/60 bg-accent/5' : 'border-line',
      )}
    >
      <header className="flex items-center gap-2 px-3 py-2.5">
        <Icon size={15} className={STATUS_TONE[status]} aria-hidden />
        <h2 className="text-sm font-semibold text-fg">{STATUS_LABELS[status]}</h2>
        <span className="rounded-full bg-hover px-1.5 text-2xs font-medium text-muted">
          {tasks.length}
        </span>
      </header>
      <ul className="scrollbar-thin flex min-h-[60px] flex-1 flex-col gap-2 overflow-y-auto px-2 pb-2">
        {tasks.map((t) => (
          <li key={t.id}>
            <DraggableCard
              task={t}
              locked={locked}
              blockedBy={unresolvedPrerequisites(t.id, prereqs, nodes).length}
            />
          </li>
        ))}
      </ul>
      {!locked && (
        <div className="px-2 pb-2">
          <QuickAdd status={status} />
        </div>
      )}
    </section>
  );
}

function DraggableCard({
  task,
  locked,
  blockedBy,
}: {
  task: TaskNode;
  locked: boolean;
  blockedBy: number;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: task.id,
    disabled: locked,
  });
  const { setNodeRef: setDropRef } = useDroppable({ id: task.id, disabled: locked });
  return (
    <div
      ref={(el) => {
        setNodeRef(el);
        setDropRef(el);
      }}
      {...attributes}
      {...listeners}
      aria-roledescription="Draggable task. Press space to pick up, arrow keys to move, space to drop."
      className={cn('rounded-lg outline-none', isDragging && 'opacity-30')}
    >
      <Card task={task} blockedBy={blockedBy} />
    </div>
  );
}

const Card = memo(function Card({
  task,
  blockedBy,
  overlay,
}: {
  task: TaskNode;
  blockedBy: number;
  overlay?: boolean;
}) {
  const selected = useDocument((s) => s.selection.nodes.includes(task.id));
  const setSelection = useDocument((s) => s.setSelection);
  const toggle = useDocument((s) => s.toggleTaskComplete);
  const setInspectorOpen = useUI((s) => s.setInspectorOpen);
  const dateFormat = usePreferences((s) => s.prefs.dateFormat);
  const t = task.task;
  const done = t.status === 'completed';
  const overdue = isOverdue(t);
  const progress = taskProgress(t);
  return (
    <div
      onClick={() => {
        setSelection({ nodes: [task.id], edges: [] });
        setInspectorOpen(true);
      }}
      className={cn(
        `nc-${task.color} cursor-grab rounded-lg border bg-elevated p-2.5 text-left shadow-sm transition-colors active:cursor-grabbing`,
        selected ? 'border-accent ring-1 ring-accent' : 'border-line hover:border-line-strong',
        overlay && 'rotate-1 shadow-pop',
        task.color !== 'neutral' && 'border-l-[3px]',
      )}
      style={task.color !== 'neutral' ? { borderLeftColor: 'rgb(var(--nc))' } : undefined}
    >
      <div className="flex items-start gap-2">
        <button
          type="button"
          role="checkbox"
          aria-checked={done}
          aria-label={
            done ? `Mark “${task.title}” not completed` : `Mark “${task.title}” completed`
          }
          onPointerDown={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            toggle(task.id);
          }}
          className={cn(
            'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border',
            done
              ? 'border-success bg-success text-white'
              : 'border-line-strong hover:border-accent',
          )}
        >
          {done && <Check size={11} strokeWidth={3} />}
        </button>
        <p
          className={cn(
            'min-w-0 flex-1 break-words text-sm font-medium',
            done && 'text-muted line-through',
          )}
        >
          {task.title || 'Untitled task'}
        </p>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 pl-6">
        <PriorityBadge priority={t.priority} />
        {t.dueDate && (
          <span
            className={cn(
              'inline-flex items-center gap-1 text-2xs',
              overdue ? 'font-semibold text-danger' : 'text-muted',
            )}
            title={formatDay(t.dueDate, dateFormat)}
          >
            <CalendarDays size={12} aria-hidden />
            {overdue ? `Overdue · ${formatDay(t.dueDate, dateFormat)}` : describeDue(t.dueDate)}
          </span>
        )}
        {t.subtasks.length > 0 && (
          <span className="inline-flex items-center gap-1 text-2xs text-muted">
            <ListChecks size={12} aria-hidden />
            {t.subtasks.filter((s) => s.done).length}/{t.subtasks.length}
          </span>
        )}
        {blockedBy > 0 && !done && (
          <span className="inline-flex items-center gap-1 text-2xs font-medium text-warning">
            <Link2 size={12} aria-hidden /> Waiting on {blockedBy}
          </span>
        )}
        {task.tags.slice(0, 3).map((tag) => (
          <span key={tag} className="rounded bg-surface px-1 text-2xs text-muted">
            #{tag}
          </span>
        ))}
      </div>
      {progress > 0 && !done && (
        <div className="ml-6 mt-2 h-1 overflow-hidden rounded-full bg-line" aria-hidden>
          <div className="h-full rounded-full bg-accent" style={{ width: `${progress}%` }} />
        </div>
      )}
    </div>
  );
});

function QuickAdd({ status, alwaysOpen }: { status: TaskStatus; alwaysOpen?: boolean }) {
  const [open, setOpen] = useState(!!alwaysOpen);
  const [title, setTitle] = useState('');
  const createTaskQuick = useDocument((s) => s.createTaskQuick);
  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex h-8 w-full items-center gap-1.5 rounded-md px-2 text-sm text-muted transition-colors hover:bg-hover hover:text-fg"
      >
        <Plus size={15} /> Add task
      </button>
    );
  }
  const submit = () => {
    if (title.trim()) createTaskQuick(title, status);
    setTitle('');
  };
  return (
    <input
      autoFocus
      className="fc-input"
      aria-label={`New task in ${STATUS_LABELS[status]}`}
      placeholder="Task title, then Enter"
      value={title}
      maxLength={500}
      onChange={(e) => setTitle(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') submit();
        if (e.key === 'Escape' && !alwaysOpen) {
          setTitle('');
          setOpen(false);
        }
      }}
      onBlur={() => {
        submit();
        if (!alwaysOpen) setOpen(false);
      }}
    />
  );
}
