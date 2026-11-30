import { useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalSpaceAround,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalSpaceAround,
  ArrowLeftRight,
  CheckCircle2,
  Circle,
  CopyPlus,
  Focus,
  GitBranchPlus,
  Lightbulb,
  Link2,
  MapPin,
  Network,
  OctagonAlert,
  SquareCheckBig,
  StickyNote,
  Trash2,
  Type,
  X,
} from 'lucide-react';
import type {
  CanvasEdge,
  CanvasNode,
  EdgeDirection,
  EdgeShape,
  ID,
  Relationship,
} from '@/types/domain';
import { RELATIONSHIPS, TASK_PRIORITIES, TASK_STATUSES } from '@/types/domain';
import { useContentNodes, useDocument } from '@/stores/documentStore';
import { useUI } from '@/stores/uiStore';
import { usePreferences } from '@/stores/preferencesStore';
import { buildForest, descendantsOf } from '@/domain/tree';
import { prerequisitesMap } from '@/domain/dependencies';
import { PRIORITY_LABELS, STATUS_LABELS, isTask, taskProgress } from '@/domain/tasks';
import { formatRelativeTime } from '@/domain/time';
import { Button, IconButton } from '@/components/ui/Button';
import { ColorSwatches, Field, Segmented, Select, Switch } from '@/components/ui/controls';
import { toast } from '@/components/ui/Toast';
import { RELATIONSHIP_LABELS } from '@/edges/FCEdge';
import { revealNode } from '@/canvas/canvasActions';
import { useIsDesktop } from '@/hooks/useMediaQuery';
import { useReducedMotionPref } from '@/hooks/useTheme';
import { cn } from '@/utilities/cn';
import { AutoTextarea, IconPicker, Section, SubtaskList, TagInput } from './fields';

const KIND_META = {
  idea: { label: 'Idea', icon: Lightbulb },
  task: { label: 'Task', icon: SquareCheckBig },
  sticky: { label: 'Sticky note', icon: StickyNote },
  text: { label: 'Text', icon: Type },
} as const;

/** Right-hand details panel (a bottom sheet on small screens). Hidden when nothing is selected. */
export function Inspector() {
  const open = useUI((s) => s.inspectorOpen);
  const setOpen = useUI((s) => s.setInspectorOpen);
  const selection = useDocument((s) => s.selection);
  const desktop = useIsDesktop();
  const reduce = useReducedMotionPref();
  const hasSelection = selection.nodes.length + selection.edges.length > 0;
  const show = open && hasSelection;

  const body =
    selection.nodes.length > 1 ? (
      <MultiInspector ids={selection.nodes} />
    ) : selection.nodes.length === 1 ? (
      <NodeInspector id={selection.nodes[0]!} />
    ) : selection.edges.length >= 1 ? (
      <EdgeInspector id={selection.edges[0]!} />
    ) : null;

  if (desktop) {
    return (
      <AnimatePresence initial={false}>
        {show && (
          <motion.aside
            key="inspector"
            aria-label="Details"
            initial={reduce ? false : { width: 0, opacity: 0 }}
            animate={{ width: 304, opacity: 1 }}
            exit={reduce ? undefined : { width: 0, opacity: 0 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="shrink-0 overflow-hidden border-l border-line bg-surface"
          >
            <div className="scrollbar-thin h-full w-[304px] overflow-y-auto">{body}</div>
          </motion.aside>
        )}
      </AnimatePresence>
    );
  }
  return (
    <AnimatePresence>
      {show && (
        <motion.aside
          key="sheet"
          aria-label="Details"
          initial={reduce ? false : { y: '100%' }}
          animate={{ y: 0 }}
          exit={reduce ? undefined : { y: '100%' }}
          transition={{ type: 'tween', duration: 0.2 }}
          className="fixed inset-x-0 bottom-0 z-40 max-h-[62vh] overflow-hidden rounded-t-xl border-t border-line bg-surface shadow-pop"
        >
          <div className="flex justify-center pt-2">
            <div className="h-1 w-10 rounded-full bg-line-strong" aria-hidden />
          </div>
          <button
            aria-label="Close details"
            onClick={() => setOpen(false)}
            className="absolute right-2 top-2 rounded-md p-1.5 text-muted hover:bg-hover"
          >
            <X size={16} />
          </button>
          <div className="scrollbar-thin max-h-[calc(62vh-12px)] overflow-y-auto pb-6">{body}</div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

function Header({ node }: { node: CanvasNode }) {
  const { label, icon: Icon } = KIND_META[node.kind];
  const duplicate = useDocument((s) => s.duplicate);
  const deleteElements = useDocument((s) => s.deleteElements);
  const onCanvas = useDocument((s) => s.project?.view.activeView === 'canvas');
  const updateProject = useDocument((s) => s.updateProject);
  const locked = useUI((s) => s.canvasLocked);
  return (
    <div className="flex items-center gap-2 px-4 pb-2 pt-3">
      <Icon size={15} className="text-muted" aria-hidden />
      <span className="flex-1 text-xs font-medium text-muted">{label}</span>
      {!onCanvas && (
        <IconButton
          label="Show on canvas"
          size="sm"
          onClick={() => {
            const p = useDocument.getState().project!;
            updateProject({ view: { ...p.view, activeView: 'canvas' } });
            setTimeout(() => revealNode(node.id), 150);
          }}
        >
          <MapPin size={14} />
        </IconButton>
      )}
      <IconButton
        label="Duplicate"
        shortcut="Mod+D"
        size="sm"
        disabled={locked}
        onClick={() => duplicate([node.id])}
      >
        <CopyPlus size={14} />
      </IconButton>
      <IconButton
        label="Delete"
        shortcut="Delete"
        size="sm"
        disabled={locked}
        onClick={() => deleteElements([node.id], [])}
      >
        <Trash2 size={14} />
      </IconButton>
    </div>
  );
}

function NodeInspector({ id }: { id: ID }) {
  const nodes = useContentNodes();
  const node = nodes[id];
  const edges = useDocument((s) => s.edges);
  const s = useDocument.getState();
  const locked = useUI((st) => st.canvasLocked);
  const setFocusNode = useUI((st) => st.setFocusNode);
  const defaultLayout = usePreferences((p) => p.prefs.defaultLayout);
  const forest = useMemo(() => buildForest(Object.values(edges)), [edges]);
  const prereqs = useMemo(() => prerequisitesMap(Object.values(edges), nodes), [edges, nodes]);
  if (!node) return null;
  const upd = (patch: Partial<CanvasNode>, key?: string) => s.updateNode(id, patch, key);
  const childCount = forest.childrenOf.get(id)?.length ?? 0;
  const parentId = forest.parentOf.get(id);
  const connections = Object.values(edges).filter((e) => e.source === id || e.target === id);

  return (
    <fieldset disabled={locked} className="min-w-0">
      <Header node={node} />
      <div className="space-y-3 px-4 pb-3">
        {node.kind !== 'sticky' && (
          <AutoTextarea
            ariaLabel="Title"
            value={node.title}
            placeholder={node.kind === 'task' ? 'Task title' : 'Title'}
            onChange={(v) => upd({ title: v.slice(0, 500) }, 'title')}
            className="text-[15px] font-semibold"
          />
        )}
        {node.kind === 'sticky' && (
          <AutoTextarea
            ariaLabel="Note text"
            value={node.description}
            placeholder="Write a note…"
            minRows={4}
            onChange={(v) => upd({ description: v.slice(0, 5000) }, 'description')}
          />
        )}
      </div>

      {isTask(node) && (
        <TaskSection
          node={node}
          prereqs={prereqs.get(id) ?? []}
          dependents={[...prereqs].filter(([, ps]) => ps.includes(id)).map(([d]) => d)}
        />
      )}

      {node.kind !== 'sticky' && node.kind !== 'text' && (
        <Section title="Description">
          <AutoTextarea
            ariaLabel="Description"
            value={node.description}
            placeholder="Add details, notes or links…"
            minRows={3}
            onChange={(v) => upd({ description: v.slice(0, 20000) }, 'description')}
          />
        </Section>
      )}

      <Section title="Tags">
        <TagInput tags={node.tags} onChange={(tags) => upd({ tags })} />
      </Section>

      <Section title="Appearance">
        <ColorSwatches value={node.color} onChange={(color) => upd({ color })} />
        {(node.kind === 'idea' || node.kind === 'task') && node.kind === 'idea' && (
          <Field label="Icon">
            <IconPicker value={node.icon} onChange={(icon) => upd({ icon })} />
          </Field>
        )}
      </Section>

      {(node.kind === 'idea' || node.kind === 'task') && (
        <Section title="Mind map">
          <div className="flex flex-wrap gap-2">
            <Button size="sm" icon={<GitBranchPlus size={14} />} onClick={() => s.addChild(id)}>
              Add child
            </Button>
            {parentId && (
              <Button size="sm" onClick={() => s.addSibling(id)}>
                Add sibling
              </Button>
            )}
            {childCount > 0 && (
              <Button size="sm" onClick={() => s.toggleCollapse(id)}>
                {node.collapsed ? `Expand (${childCount})` : 'Collapse'}
              </Button>
            )}
            {childCount > 0 && (
              <Button
                size="sm"
                icon={<Network size={14} />}
                onClick={() => s.autoLayout(defaultLayout, [id])}
              >
                Tidy branch
              </Button>
            )}
            {childCount > 0 && (
              <Button size="sm" icon={<Focus size={14} />} onClick={() => setFocusNode(id)}>
                Focus
              </Button>
            )}
          </div>
          {node.kind === 'idea' ? (
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="primary"
                icon={<SquareCheckBig size={14} />}
                onClick={() => s.convertNodesToTasks([id])}
              >
                Convert to task
              </Button>
              {childCount > 0 && (
                <Button
                  size="sm"
                  onClick={() => {
                    s.convertBranchToTasks(id);
                    toast.success(
                      `Converted ${1 + descendantsOf(forest, id).length} items to tasks`,
                    );
                  }}
                >
                  Convert branch to tasks
                </Button>
              )}
            </div>
          ) : (
            <Button
              size="sm"
              icon={<Lightbulb size={14} />}
              onClick={() => s.convertNodesToIdeas([id])}
            >
              Convert to idea
            </Button>
          )}
        </Section>
      )}
      {node.kind === 'sticky' && (
        <Section title="Convert">
          <Button
            size="sm"
            icon={<SquareCheckBig size={14} />}
            onClick={() => s.convertNodesToTasks([id])}
          >
            Convert to task
          </Button>
        </Section>
      )}

      {connections.length > 0 && (
        <Section title={`Connections (${connections.length})`}>
          <ul className="space-y-1">
            {connections.map((e) => {
              const otherId = e.source === id ? e.target : e.source;
              const other = nodes[otherId];
              const outgoing = e.source === id;
              const rel =
                e.kind === 'branch'
                  ? outgoing
                    ? 'Child'
                    : 'Parent'
                  : `${RELATIONSHIP_LABELS[e.relationship]}${outgoing ? '' : ' (incoming)'}`;
              return (
                <li key={e.id}>
                  <button
                    className="flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left text-sm hover:bg-hover"
                    onClick={() => revealNode(otherId)}
                  >
                    <Link2 size={13} className="shrink-0 text-subtle" aria-hidden />
                    <span className="shrink-0 text-xs text-muted">{e.label || rel}</span>
                    <span className="truncate text-fg">
                      {other?.title || other?.description.slice(0, 40) || 'Untitled'}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Section>
      )}

      <p className="px-4 pb-4 pt-2 text-2xs text-subtle">
        Created {formatRelativeTime(node.createdAt)} · Edited {formatRelativeTime(node.updatedAt)}
      </p>
    </fieldset>
  );
}

function TaskSection({
  node,
  prereqs,
  dependents,
}: {
  node: CanvasNode;
  prereqs: ID[];
  dependents: ID[];
}) {
  const s = useDocument.getState();
  const nodes = useContentNodes();
  if (!isTask(node)) return null;
  const t = node.task;
  const done = t.status === 'completed';
  const progress = taskProgress(t);
  const unresolved = prereqs.filter((p) => {
    const n = nodes[p];
    return isTask(n) && n.task.status !== 'completed';
  });
  return (
    <Section title="Task">
      <button
        role="checkbox"
        aria-checked={done}
        onClick={() => s.toggleTaskComplete(node.id)}
        className={cn(
          'flex w-full items-center justify-center gap-2 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors',
          done
            ? 'border-success/50 bg-success/10 text-success'
            : 'border-line bg-elevated text-fg hover:border-accent',
        )}
      >
        {done ? <CheckCircle2 size={16} /> : <Circle size={16} />}
        {done ? 'Completed' : 'Mark complete'}
      </button>
      {unresolved.length > 0 && !done && (
        <div className="flex gap-2 rounded-md border border-warning/40 bg-warning/10 px-2.5 py-2 text-xs text-fg">
          <Link2 size={14} className="mt-px shrink-0 text-warning" aria-hidden />
          <span>
            <strong className="font-semibold">Unresolved dependency.</strong> Waiting on{' '}
            {unresolved.length} unfinished task
            {unresolved.length === 1 ? '' : 's'}. This is calculated from connections, separate from
            the manual “Blocked” status.
          </span>
        </div>
      )}
      {t.status === 'blocked' && (
        <p className="flex items-center gap-1.5 text-xs text-danger">
          <OctagonAlert size={13} aria-hidden /> Manually marked as blocked.
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Field label="Status">
          <Select
            aria-label="Status"
            value={t.status}
            onChange={(e) => s.setTaskStatus(node.id, e.target.value as typeof t.status)}
          >
            {TASK_STATUSES.map((st) => (
              <option key={st} value={st}>
                {STATUS_LABELS[st]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Priority">
          <Select
            aria-label="Priority"
            value={t.priority}
            onChange={(e) =>
              s.updateTask(node.id, { priority: e.target.value as typeof t.priority })
            }
          >
            {TASK_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {PRIORITY_LABELS[p]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Start date">
          <input
            type="date"
            aria-label="Start date"
            className="fc-input px-2"
            value={t.startDate ?? ''}
            max={t.dueDate ?? undefined}
            onChange={(e) => s.updateTask(node.id, { startDate: e.target.value || null })}
          />
        </Field>
        <Field label="Due date">
          <input
            type="date"
            aria-label="Due date"
            className="fc-input px-2"
            value={t.dueDate ?? ''}
            min={t.startDate ?? undefined}
            onChange={(e) => s.updateTask(node.id, { dueDate: e.target.value || null })}
          />
        </Field>
      </div>
      <Field
        label={`Progress · ${progress}%`}
        hint={t.subtasks.length ? 'Calculated from subtasks.' : undefined}
      >
        <input
          type="range"
          aria-label="Progress"
          min={0}
          max={100}
          step={5}
          value={progress}
          disabled={t.subtasks.length > 0 || done}
          onChange={(e) => s.updateTask(node.id, { progress: Number(e.target.value) }, 'progress')}
          className="w-full accent-[rgb(var(--fc-accent))] disabled:opacity-50"
        />
      </Field>
      <Field
        label={`Subtasks${t.subtasks.length ? ` · ${t.subtasks.filter((x) => x.done).length}/${t.subtasks.length}` : ''}`}
      >
        <SubtaskList
          subtasks={t.subtasks}
          onChange={(subtasks, key) => s.updateTask(node.id, { subtasks }, key)}
        />
      </Field>
      {(prereqs.length > 0 || dependents.length > 0) && (
        <div className="space-y-1.5 text-sm">
          {prereqs.length > 0 && <DepList title="Depends on" ids={prereqs} />}
          {dependents.length > 0 && <DepList title="Required by" ids={dependents} />}
        </div>
      )}
      {prereqs.length === 0 && dependents.length === 0 && (
        <p className="text-xs text-subtle">
          Tip: connect two tasks and set the connection to “Depends on” to track dependencies.
        </p>
      )}
    </Section>
  );
}

function DepList({ title, ids }: { title: string; ids: ID[] }) {
  const nodes = useContentNodes();
  return (
    <div>
      <span className="fc-label">{title}</span>
      <ul className="space-y-0.5">
        {ids.map((d) => {
          const n = nodes[d];
          const doneDep = isTask(n) && n.task.status === 'completed';
          return (
            <li key={d}>
              <button
                onClick={() => revealNode(d)}
                className="flex w-full items-center gap-2 rounded px-1 py-0.5 text-left hover:bg-hover"
              >
                {doneDep ? (
                  <CheckCircle2
                    size={13}
                    className="shrink-0 text-success"
                    aria-label="Completed"
                  />
                ) : (
                  <Circle size={13} className="shrink-0 text-muted" aria-label="Not completed" />
                )}
                <span className={cn('truncate', doneDep && 'text-muted line-through')}>
                  {n?.title || 'Untitled task'}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function EdgeInspector({ id }: { id: ID }) {
  const edge = useDocument((s) => s.edges[id]);
  const nodes = useContentNodes();
  const locked = useUI((s) => s.canvasLocked);
  const s = useDocument.getState();
  if (!edge) return null;
  const update = (patch: Partial<CanvasEdge>, key?: string) => {
    const r = s.updateEdge(id, patch, key);
    if (!r.ok) toast.error('Could not change connection', r.reason);
  };
  const from = nodes[edge.source];
  const to = nodes[edge.target];
  return (
    <fieldset disabled={locked} className="min-w-0">
      <div className="flex items-center gap-2 px-4 pb-2 pt-3">
        <Link2 size={15} className="text-muted" aria-hidden />
        <span className="flex-1 text-xs font-medium text-muted">
          {edge.kind === 'branch' ? 'Mind-map branch' : 'Connection'}
        </span>
        <IconButton label="Delete connection" size="sm" onClick={() => s.deleteElements([], [id])}>
          <Trash2 size={14} />
        </IconButton>
      </div>
      <div className="space-y-1 px-4 pb-3 text-sm">
        <button
          className="block max-w-full truncate text-left text-fg hover:underline"
          onClick={() => revealNode(edge.source)}
        >
          {from?.title || 'Untitled'}
        </button>
        <div className="flex items-center gap-2 text-xs text-muted">
          <ArrowLeftRight size={12} aria-hidden />{' '}
          {edge.kind === 'branch'
            ? 'parent of'
            : RELATIONSHIP_LABELS[edge.relationship].toLowerCase()}
        </div>
        <button
          className="block max-w-full truncate text-left text-fg hover:underline"
          onClick={() => revealNode(edge.target)}
        >
          {to?.title || 'Untitled'}
        </button>
      </div>
      <Section title="Relationship">
        <Switch
          checked={edge.kind === 'branch'}
          onChange={(v) =>
            update({
              kind: v ? 'branch' : 'relation',
              relationship: v ? 'part_of' : 'related',
              direction: v ? 'none' : 'forward',
            })
          }
          label="Mind-map branch"
          description="Branches form the hierarchy used for collapsing, auto layout and outlines."
        />
        {edge.kind === 'relation' && (
          <Field label="Type">
            <Select
              aria-label="Relationship type"
              value={edge.relationship}
              onChange={(e) => update({ relationship: e.target.value as Relationship })}
            >
              {RELATIONSHIPS.map((r) => (
                <option key={r} value={r}>
                  {RELATIONSHIP_LABELS[r]}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <Field label="Label">
          <input
            className="fc-input"
            value={edge.label}
            maxLength={200}
            placeholder="Optional label"
            onChange={(e) => update({ label: e.target.value }, 'label')}
          />
        </Field>
      </Section>
      <Section title="Style">
        <Field label="Line">
          <Segmented<EdgeShape>
            label="Line shape"
            size="sm"
            value={edge.shape}
            onChange={(shape) => update({ shape })}
            options={[
              { value: 'curved', label: 'Curved' },
              { value: 'straight', label: 'Straight' },
              { value: 'orthogonal', label: 'Elbow' },
            ]}
          />
        </Field>
        <Field label="Arrows">
          <Segmented<EdgeDirection>
            label="Arrow direction"
            size="sm"
            value={edge.direction}
            onChange={(direction) => update({ direction })}
            options={[
              { value: 'none', label: 'None' },
              { value: 'forward', label: 'One way' },
              { value: 'both', label: 'Both' },
            ]}
          />
        </Field>
        <Switch
          checked={edge.dashed}
          onChange={(dashed) => update({ dashed })}
          label="Dashed line"
        />
        <ColorSwatches value={edge.color} onChange={(color) => update({ color })} />
        <Button
          size="sm"
          icon={<ArrowLeftRight size={14} />}
          onClick={() =>
            update({
              source: edge.target,
              target: edge.source,
              sourceHandle: edge.targetHandle,
              targetHandle: edge.sourceHandle,
            })
          }
          disabled={edge.kind === 'branch'}
        >
          Reverse direction
        </Button>
      </Section>
    </fieldset>
  );
}

function MultiInspector({ ids }: { ids: ID[] }) {
  const s = useDocument.getState();
  const nodes = useContentNodes();
  const locked = useUI((st) => st.canvasLocked);
  const layout = usePreferences((p) => p.prefs.defaultLayout);
  const items = ids.map((id) => nodes[id]).filter((n): n is CanvasNode => !!n);
  const convertible = items.filter((n) => n.kind !== 'task').length;
  const onCanvas = useDocument((st) => st.project?.view.activeView === 'canvas');
  const align: Array<{
    mode: Parameters<typeof s.alignNodes>[1];
    label: string;
    icon: typeof AlignStartVertical;
  }> = [
    { mode: 'left', label: 'Align left', icon: AlignStartVertical },
    { mode: 'centerX', label: 'Align centre', icon: AlignCenterVertical },
    { mode: 'right', label: 'Align right', icon: AlignEndVertical },
    { mode: 'top', label: 'Align top', icon: AlignStartHorizontal },
    { mode: 'centerY', label: 'Align middle', icon: AlignCenterHorizontal },
    { mode: 'bottom', label: 'Align bottom', icon: AlignEndHorizontal },
  ];
  return (
    <fieldset disabled={locked} className="min-w-0">
      <div className="px-4 pb-2 pt-3">
        <p className="text-sm font-semibold text-fg">{items.length} items selected</p>
        <p className="text-xs text-muted">
          {items.filter((n) => n.kind === 'task').length} tasks ·{' '}
          {items.filter((n) => n.kind === 'idea').length} ideas
        </p>
      </div>
      {onCanvas && (
        <Section title="Arrange">
          <div className="flex flex-wrap gap-0.5">
            {align.map(({ mode, label, icon: Icon }) => (
              <IconButton
                key={mode}
                label={label}
                size="sm"
                onClick={() => s.alignNodes(ids, mode)}
              >
                <Icon size={15} />
              </IconButton>
            ))}
            <IconButton
              label="Distribute horizontally"
              size="sm"
              disabled={items.length < 3}
              onClick={() => s.distributeNodes(ids, 'x')}
            >
              <AlignHorizontalSpaceAround size={15} />
            </IconButton>
            <IconButton
              label="Distribute vertically"
              size="sm"
              disabled={items.length < 3}
              onClick={() => s.distributeNodes(ids, 'y')}
            >
              <AlignVerticalSpaceAround size={15} />
            </IconButton>
          </div>
          <Button size="sm" icon={<Network size={14} />} onClick={() => s.autoLayout(layout, ids)}>
            Auto layout these trees
          </Button>
        </Section>
      )}
      <Section title="Appearance">
        <ColorSwatches
          value={items.every((n) => n.color === items[0]?.color) ? items[0]!.color : 'neutral'}
          onChange={(color) =>
            s.commit('Change colour', ({ nodes: all, edges }) => {
              const next = { ...all };
              for (const n of items) next[n.id] = { ...n, color };
              return { nodes: next, edges };
            })
          }
        />
      </Section>
      <Section title="Actions">
        <div className="flex flex-wrap gap-2">
          {convertible > 0 && (
            <Button
              size="sm"
              variant="primary"
              icon={<SquareCheckBig size={14} />}
              onClick={() => s.convertNodesToTasks(ids)}
            >
              Convert {convertible} to tasks
            </Button>
          )}
          <Button size="sm" icon={<CopyPlus size={14} />} onClick={() => s.duplicate(ids)}>
            Duplicate
          </Button>
          <Button
            size="sm"
            variant="danger"
            icon={<Trash2 size={14} />}
            onClick={() => s.deleteElements(ids, [])}
          >
            Delete
          </Button>
        </div>
      </Section>
    </fieldset>
  );
}
