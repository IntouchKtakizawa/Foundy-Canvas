import * as CM from '@radix-ui/react-context-menu';
import { useState, type ReactNode } from 'react';
import { useReactFlow } from '@xyflow/react';
import {
  ChevronsDownUp,
  CopyPlus,
  Focus,
  GitBranchPlus,
  Lightbulb,
  Maximize,
  Network,
  Pencil,
  SquareCheckBig,
  StickyNote,
  Trash2,
  Type,
} from 'lucide-react';
import type { ID, NodeKind } from '@/types/domain';
import { useDocument } from '@/stores/documentStore';
import { useUI } from '@/stores/uiStore';
import { usePreferences } from '@/stores/preferencesStore';
import { buildForest } from '@/domain/tree';
import { shortcutLabel } from '@/utilities/platform';
import { cn } from '@/utilities/cn';
import { fitView } from './canvasActions';

type Target =
  | { kind: 'pane'; flow: { x: number; y: number } }
  | { kind: 'node'; id: ID }
  | { kind: 'edge'; id: ID };

function Item({
  icon,
  children,
  shortcut,
  onSelect,
  danger,
  disabled,
}: {
  icon?: ReactNode;
  children: ReactNode;
  shortcut?: string;
  onSelect: () => void;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <CM.Item
      className={cn('fc-menu-item', danger && 'text-danger')}
      onSelect={onSelect}
      disabled={disabled}
    >
      <span className="flex w-4 justify-center text-muted [&>svg]:h-4 [&>svg]:w-4">{icon}</span>
      <span className="flex-1">{children}</span>
      {shortcut && <span className="text-xs text-muted">{shortcutLabel(shortcut)}</span>}
    </CM.Item>
  );
}

const Sep = () => <CM.Separator className="fc-menu-sep" />;

/** Right-click (or long-press on touch) menu for the pane, nodes and connections. */
export function CanvasContextMenu({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<Target | null>(null);
  const rf = useReactFlow();
  const locked = useUI((s) => s.canvasLocked);

  const onContextMenuCapture = (e: React.MouseEvent) => {
    const el = e.target as HTMLElement;
    const nodeEl = el.closest<HTMLElement>('.react-flow__node');
    const edgeEl = el.closest<HTMLElement>('.react-flow__edge');
    const s = useDocument.getState();
    if (nodeEl?.dataset.id) {
      const id = nodeEl.dataset.id;
      if (!s.selection.nodes.includes(id)) s.setSelection({ nodes: [id], edges: [] });
      setTarget({ kind: 'node', id });
    } else if (edgeEl?.dataset.id) {
      // React Flow puts the edge id on the group element as data-id (v12) — fall back to aria.
      const id = edgeEl.dataset.id;
      s.setSelection({ nodes: [], edges: [id] });
      setTarget({ kind: 'edge', id });
    } else {
      setTarget({ kind: 'pane', flow: rf.screenToFlowPosition({ x: e.clientX, y: e.clientY }) });
    }
  };

  return (
    <CM.Root modal={false}>
      <CM.Trigger asChild onContextMenuCapture={onContextMenuCapture}>
        {children}
      </CM.Trigger>
      <CM.Portal>
        <CM.Content className="fc-menu" collisionPadding={8}>
          {target?.kind === 'pane' && <PaneMenu at={target.flow} locked={locked} />}
          {target?.kind === 'node' && <NodeMenu id={target.id} locked={locked} />}
          {target?.kind === 'edge' && <EdgeMenu id={target.id} locked={locked} />}
        </CM.Content>
      </CM.Portal>
    </CM.Root>
  );
}

function PaneMenu({ at, locked }: { at: { x: number; y: number }; locked: boolean }) {
  const addNode = useDocument((s) => s.addNode);
  const autoLayout = useDocument((s) => s.autoLayout);
  const layout = usePreferences((s) => s.prefs.defaultLayout);
  const add = (kind: NodeKind) => addNode(kind, { x: at.x - 80, y: at.y - 20 }, {}, { edit: true });
  return (
    <>
      <Item icon={<Lightbulb />} shortcut="I" onSelect={() => add('idea')} disabled={locked}>
        Add idea here
      </Item>
      <Item icon={<SquareCheckBig />} shortcut="T" onSelect={() => add('task')} disabled={locked}>
        Add task here
      </Item>
      <Item icon={<StickyNote />} shortcut="N" onSelect={() => add('sticky')} disabled={locked}>
        Add sticky note here
      </Item>
      <Item icon={<Type />} shortcut="X" onSelect={() => add('text')} disabled={locked}>
        Add text here
      </Item>
      <Sep />
      <Item
        icon={<Network />}
        shortcut="Mod+Shift+L"
        onSelect={() => autoLayout(layout)}
        disabled={locked}
      >
        Auto layout all
      </Item>
      <Item icon={<Maximize />} shortcut="Shift+1" onSelect={() => fitView()}>
        Fit to view
      </Item>
    </>
  );
}

function NodeMenu({ id, locked }: { id: ID; locked: boolean }) {
  const s = useDocument();
  const ui = useUI();
  const node = s.nodes[id];
  if (!node) return null;
  const multi = s.selection.nodes.length > 1;
  const ids = multi ? s.selection.nodes : [id];
  const hasChildren = buildForest(Object.values(s.edges)).childrenOf.has(id);
  return (
    <>
      {!multi && (
        <>
          <Item icon={<Pencil />} shortcut="F2" onSelect={() => s.setEditing(id)} disabled={locked}>
            Edit text
          </Item>
          {(node.kind === 'idea' || node.kind === 'task') && (
            <Item
              icon={<GitBranchPlus />}
              shortcut="Tab"
              onSelect={() => s.addChild(id)}
              disabled={locked}
            >
              Add child
            </Item>
          )}
          {hasChildren && (
            <Item
              icon={<ChevronsDownUp />}
              shortcut="C"
              onSelect={() => s.toggleCollapse(id)}
              disabled={locked}
            >
              {node.collapsed ? 'Expand branch' : 'Collapse branch'}
            </Item>
          )}
          {hasChildren && (
            <Item icon={<Focus />} shortcut="F" onSelect={() => ui.setFocusNode(id)}>
              Focus on this branch
            </Item>
          )}
          <Sep />
        </>
      )}
      {node.kind !== 'task' ? (
        <Item
          icon={<SquareCheckBig />}
          onSelect={() => s.convertNodesToTasks(ids)}
          disabled={locked}
        >
          {multi ? 'Convert to tasks' : 'Convert to task'}
        </Item>
      ) : (
        <Item icon={<Lightbulb />} onSelect={() => s.convertNodesToIdeas(ids)} disabled={locked}>
          {multi ? 'Convert to ideas' : 'Convert to idea'}
        </Item>
      )}
      {!multi && hasChildren && (
        <Item
          icon={<SquareCheckBig />}
          onSelect={() => s.convertBranchToTasks(id)}
          disabled={locked}
        >
          Convert branch to tasks
        </Item>
      )}
      <Sep />
      <Item
        icon={<CopyPlus />}
        shortcut="Mod+D"
        onSelect={() => s.duplicate(ids)}
        disabled={locked}
      >
        Duplicate
      </Item>
      <Item icon={<Maximize />} shortcut="Shift+2" onSelect={() => fitView(ids)}>
        Zoom to selection
      </Item>
      <Sep />
      <Item
        icon={<Trash2 />}
        shortcut="Delete"
        danger
        onSelect={() => s.deleteElements(ids, [])}
        disabled={locked}
      >
        Delete
      </Item>
    </>
  );
}

function EdgeMenu({ id, locked }: { id: ID; locked: boolean }) {
  const deleteElements = useDocument((s) => s.deleteElements);
  const setInspectorOpen = useUI((s) => s.setInspectorOpen);
  return (
    <>
      <Item icon={<Pencil />} onSelect={() => setInspectorOpen(true)}>
        Edit connection
      </Item>
      <Item
        icon={<Trash2 />}
        shortcut="Delete"
        danger
        onSelect={() => deleteElements([], [id])}
        disabled={locked}
      >
        Delete connection
      </Item>
    </>
  );
}
