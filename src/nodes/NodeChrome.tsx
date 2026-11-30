import { memo } from 'react';
import { Handle, Position } from '@xyflow/react';
import { Minus, Plus } from 'lucide-react';
import type { ID } from '@/types/domain';
import { useDocument } from '@/stores/documentStore';
import { useUI } from '@/stores/uiStore';
import { cn } from '@/utilities/cn';

export interface FCNodeData extends Record<string, unknown> {
  childCount: number;
  isRoot: boolean;
  /** Number of incomplete prerequisite tasks. */
  blockedBy: number;
  /** Children leave from the bottom (vertical layout) instead of the right. */
  childrenBelow: boolean;
}

/** Four loose handles (one per side) so any node can connect from any direction. */
export const NodeHandles = memo(function NodeHandles() {
  return (
    <>
      <Handle id="t" type="source" position={Position.Top} />
      <Handle id="r" type="source" position={Position.Right} />
      <Handle id="b" type="source" position={Position.Bottom} />
      <Handle id="l" type="source" position={Position.Left} />
    </>
  );
});

/** Collapse / expand control for nodes that have mind-map children. */
export function CollapseToggle({
  id,
  collapsed,
  childCount,
  vertical,
}: {
  id: ID;
  collapsed: boolean;
  childCount: number;
  vertical: boolean;
}) {
  const toggle = useDocument((s) => s.toggleCollapse);
  if (!childCount) return null;
  return (
    <button
      type="button"
      aria-label={
        collapsed
          ? `Expand ${childCount} hidden branch${childCount === 1 ? '' : 'es'}`
          : 'Collapse branch'
      }
      aria-expanded={!collapsed}
      onClick={(e) => {
        e.stopPropagation();
        toggle(id);
      }}
      onDoubleClick={(e) => e.stopPropagation()}
      className={cn(
        'fc-node-affordance nodrag absolute z-10 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border border-line-strong bg-elevated px-1 text-2xs font-semibold text-muted shadow-sm transition-opacity hover:border-accent hover:text-fg',
        vertical
          ? 'left-1/2 top-full mt-1.5 -translate-x-1/2'
          : 'left-full top-1/2 ml-1.5 -translate-y-1/2',
        collapsed
          ? 'opacity-100'
          : 'opacity-0 group-hover:opacity-100 group-[.selected]:opacity-100',
      )}
    >
      {collapsed ? childCount : <Minus size={10} />}
    </button>
  );
}

/** "+" affordance on the selected node to add a child quickly with the mouse / touch. */
export function AddChildButton({ id, selected }: { id: ID; selected: boolean }) {
  const addChild = useDocument((s) => s.addChild);
  const locked = useUI((s) => s.canvasLocked);
  if (!selected || locked) return null;
  return (
    <button
      type="button"
      aria-label="Add child idea (Tab)"
      title="Add child (Tab)"
      onClick={(e) => {
        e.stopPropagation();
        addChild(id);
      }}
      className="fc-node-affordance nodrag absolute -bottom-3 left-1/2 z-10 flex h-6 w-6 -translate-x-1/2 items-center justify-center rounded-full bg-accent-fill text-accent-on shadow-pop transition-transform hover:scale-110"
    >
      <Plus size={14} />
    </button>
  );
}
