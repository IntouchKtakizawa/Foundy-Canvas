import { memo, useCallback } from 'react';
import { NodeResizer, type Node, type NodeProps } from '@xyflow/react';
import { CalendarDays, Check, Link2, ListChecks } from 'lucide-react';
import type { CanvasNode, ID } from '@/types/domain';
import { useDocument } from '@/stores/documentStore';
import { usePreferences } from '@/stores/preferencesStore';
import { describeDue, formatDay, todayISODay } from '@/domain/time';
import { isOverdue, isTask, taskProgress } from '@/domain/tasks';
import { cn } from '@/utilities/cn';
import { focusNodeElement } from '@/utilities/focus';
import { InlineEditor } from './InlineEditor';
import { AddChildButton, CollapseToggle, NodeHandles, type FCNodeData } from './NodeChrome';
import { NodeIconGlyph } from './icons';
import { PriorityBadge, StatusBadge } from './taskVisuals';

type FCNodeProps = NodeProps<Node<FCNodeData>>;

/** Commit an inline edit as one undo step, then continue the mind-map flow if Tab was pressed. */
function useCommit(id: ID, field: 'title' | 'description') {
  return useCallback(
    (value: string, via: 'enter' | 'tab' | 'blur' | 'escape') => {
      const s = useDocument.getState();
      const node = s.nodes[id];
      if (!node) return;
      if (node[field] !== value) s.updateNode(id, { [field]: value } as Partial<CanvasNode>);
      if (s.editingNodeId === id) s.setEditing(null);
      if (via === 'tab' && field === 'title') {
        useDocument.getState().addChild(id);
        return;
      }
      if (via !== 'blur') focusNodeElement(id);
    },
    [id, field],
  );
}

/** New nodes get a short entrance animation; nodes loaded from storage don't. */
const isFresh = (node: CanvasNode) => Date.now() - new Date(node.createdAt).getTime() < 1500;

function Tags({ tags }: { tags: string[] }) {
  if (!tags.length) return null;
  return (
    <div className="mt-1.5 flex flex-wrap gap-1">
      {tags.slice(0, 4).map((t) => (
        <span key={t} className="rounded bg-surface px-1.5 py-px text-2xs text-muted">
          #{t}
        </span>
      ))}
      {tags.length > 4 && <span className="text-2xs text-subtle">+{tags.length - 4}</span>}
    </div>
  );
}

export const IdeaNode = memo(function IdeaNode({ id, data, selected }: FCNodeProps) {
  const node = useDocument((s) => s.nodes[id]);
  const editing = useDocument((s) => s.editingNodeId === id);
  const commit = useCommit(id, 'title');
  if (!node) return null;
  const root = data.isRoot;
  const colored = node.color !== 'neutral';
  return (
    <div
      className={cn(
        'group relative',
        selected && 'selected',
        `nc-${node.color}`,
        isFresh(node) && 'animate-pop-in',
      )}
    >
      <NodeHandles />
      <div
        className={cn(
          'rounded-lg border bg-elevated text-fg shadow-node transition-[box-shadow,border-color]',
          root
            ? 'min-w-[160px] max-w-[340px] border-2 px-5 py-3.5'
            : 'min-w-[120px] max-w-[300px] px-3.5 py-2.5',
          colored && !root && 'border-l-[3px]',
          selected ? 'ring-2 ring-accent ring-offset-1 ring-offset-canvas' : '',
          !colored && 'border-line-strong',
        )}
        style={
          colored
            ? {
                borderColor: root ? 'rgb(var(--nc))' : undefined,
                borderLeftColor: 'rgb(var(--nc))',
                ...(root
                  ? {}
                  : {
                      borderTopColor: 'rgb(var(--fc-border-strong))',
                      borderRightColor: 'rgb(var(--fc-border-strong))',
                      borderBottomColor: 'rgb(var(--fc-border-strong))',
                    }),
              }
            : undefined
        }
      >
        <div className="flex items-start gap-2">
          {node.icon !== 'none' && (
            <NodeIconGlyph
              icon={node.icon}
              size={root ? 18 : 15}
              className={cn('mt-0.5 shrink-0', colored ? 'text-[rgb(var(--nc))]' : 'text-muted')}
            />
          )}
          <div
            className={cn(
              'min-w-0 flex-1 break-words',
              root ? 'text-base font-semibold' : 'text-sm font-medium',
            )}
          >
            {editing ? (
              <InlineEditor
                value={node.title}
                placeholder="Idea"
                onCommit={commit}
                className={root ? 'text-base font-semibold' : 'text-sm font-medium'}
              />
            ) : (
              <span className={cn(!node.title && 'text-subtle')}>
                {node.title || 'Untitled idea'}
              </span>
            )}
          </div>
        </div>
        {node.description && !editing && (
          <p className="mt-1 line-clamp-2 text-xs text-muted">{node.description}</p>
        )}
        <Tags tags={node.tags} />
      </div>
      <CollapseToggle
        id={id}
        collapsed={node.collapsed}
        childCount={data.childCount}
        vertical={data.childrenBelow}
      />
      <AddChildButton id={id} selected={!!selected && !editing} />
    </div>
  );
});

export const TaskNode = memo(function TaskNode({ id, data, selected }: FCNodeProps) {
  const node = useDocument((s) => s.nodes[id]);
  const editing = useDocument((s) => s.editingNodeId === id);
  const toggle = useDocument((s) => s.toggleTaskComplete);
  const dateFormat = usePreferences((s) => s.prefs.dateFormat);
  const commit = useCommit(id, 'title');
  if (!node || !isTask(node)) return null;
  const t = node.task;
  const done = t.status === 'completed';
  const progress = taskProgress(t);
  const overdue = isOverdue(t);
  const doneSubs = t.subtasks.filter((s) => s.done).length;
  return (
    <div
      className={cn(
        'group relative',
        selected && 'selected',
        `nc-${node.color}`,
        isFresh(node) && 'animate-pop-in',
      )}
    >
      <NodeHandles />
      <div
        className={cn(
          'w-[240px] rounded-lg border border-line-strong bg-elevated px-3 py-2.5 text-fg shadow-node',
          node.color !== 'neutral' && 'border-t-[3px]',
          selected && 'ring-2 ring-accent ring-offset-1 ring-offset-canvas',
          done && 'opacity-75',
        )}
        style={node.color !== 'neutral' ? { borderTopColor: 'rgb(var(--nc))' } : undefined}
      >
        <div className="flex items-start gap-2">
          <button
            type="button"
            role="checkbox"
            aria-checked={done}
            aria-label={done ? 'Mark as not completed' : 'Mark as completed'}
            onClick={(e) => {
              e.stopPropagation();
              toggle(id);
            }}
            onDoubleClick={(e) => e.stopPropagation()}
            className={cn(
              'nodrag mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors',
              done
                ? 'border-success bg-success text-white'
                : 'border-line-strong hover:border-accent',
            )}
          >
            {done && <Check size={11} strokeWidth={3} />}
          </button>
          <div className="min-w-0 flex-1 break-words text-sm font-medium">
            {editing ? (
              <InlineEditor
                value={node.title}
                placeholder="Task"
                onCommit={commit}
                className="text-sm font-medium"
              />
            ) : (
              <span className={cn(done && 'text-muted line-through', !node.title && 'text-subtle')}>
                {node.title || 'Untitled task'}
              </span>
            )}
          </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <StatusBadge status={t.status} />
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
              {overdue
                ? `Overdue · ${formatDay(t.dueDate, dateFormat)}`
                : describeDue(t.dueDate, todayISODay())}
            </span>
          )}
          {t.subtasks.length > 0 && (
            <span className="inline-flex items-center gap-1 text-2xs text-muted">
              <ListChecks size={12} aria-hidden />
              {doneSubs}/{t.subtasks.length}
            </span>
          )}
          {data.blockedBy > 0 && !done && (
            <span
              className="inline-flex items-center gap-1 text-2xs font-medium text-warning"
              title="Waiting on unfinished prerequisite tasks"
            >
              <Link2 size={12} aria-hidden />
              Waiting on {data.blockedBy}
            </span>
          )}
        </div>
        {(progress > 0 || t.subtasks.length > 0) && !done && (
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-line" aria-hidden>
            <div className="h-full rounded-full bg-accent" style={{ width: `${progress}%` }} />
          </div>
        )}
        <Tags tags={node.tags} />
      </div>
      <CollapseToggle
        id={id}
        collapsed={node.collapsed}
        childCount={data.childCount}
        vertical={data.childrenBelow}
      />
      <AddChildButton id={id} selected={!!selected && !editing} />
    </div>
  );
});

export const StickyNode = memo(function StickyNode({ id, selected }: FCNodeProps) {
  const node = useDocument((s) => s.nodes[id]);
  const editing = useDocument((s) => s.editingNodeId === id);
  const checkpoint = useDocument((s) => s.checkpoint);
  const commit = useCommit(id, 'description');
  if (!node) return null;
  return (
    <div
      className={cn(
        'group relative h-full w-full',
        selected && 'selected',
        `nc-${node.color}`,
        isFresh(node) && 'animate-pop-in',
      )}
    >
      <NodeResizer
        isVisible={!!selected}
        minWidth={120}
        minHeight={80}
        maxWidth={800}
        maxHeight={800}
        onResizeStart={() => checkpoint('Resize')}
      />
      <NodeHandles />
      <div
        className={cn(
          'scrollbar-thin h-full w-full overflow-auto rounded-md p-3 text-sm leading-relaxed text-fg shadow-node',
          selected && 'ring-2 ring-accent ring-offset-1 ring-offset-canvas',
        )}
        style={{
          background:
            'color-mix(in srgb, rgb(var(--nc)) var(--fc-sticky-mix), var(--fc-sticky-base))',
        }}
      >
        {editing ? (
          <InlineEditor
            value={node.description}
            placeholder="Write a note…"
            multiline
            onCommit={commit}
            className="text-sm leading-relaxed"
          />
        ) : (
          <p className={cn('whitespace-pre-wrap break-words', !node.description && 'text-fg/50')}>
            {node.description || 'Double-click to write'}
          </p>
        )}
      </div>
    </div>
  );
});

export const TextNode = memo(function TextNode({ id, selected }: FCNodeProps) {
  const node = useDocument((s) => s.nodes[id]);
  const editing = useDocument((s) => s.editingNodeId === id);
  const commit = useCommit(id, 'title');
  if (!node) return null;
  return (
    <div
      className={cn(
        'group relative min-w-[60px] max-w-[480px] rounded px-1.5 py-1 text-base font-semibold text-fg',
        selected
          ? 'outline-dashed outline-1 outline-accent'
          : 'hover:outline-dashed hover:outline-1 hover:outline-line-strong',
        `nc-${node.color}`,
      )}
      style={node.color !== 'neutral' ? { color: 'rgb(var(--nc))' } : undefined}
    >
      <NodeHandles />
      {editing ? (
        <InlineEditor
          value={node.title}
          placeholder="Text"
          onCommit={commit}
          className="text-base font-semibold"
        />
      ) : (
        <span className={cn('whitespace-pre-wrap break-words', !node.title && 'text-subtle')}>
          {node.title || 'Text'}
        </span>
      )}
    </div>
  );
});

export const NODE_TYPES = {
  idea: IdeaNode,
  task: TaskNode,
  sticky: StickyNode,
  text: TextNode,
};
