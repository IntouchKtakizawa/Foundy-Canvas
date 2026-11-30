import { memo } from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  getSmoothStepPath,
  getStraightPath,
  type Edge,
  type EdgeProps,
} from '@xyflow/react';
import type { CanvasEdge, NodeColor } from '@/types/domain';
import { useDocument } from '@/stores/documentStore';
import { cn } from '@/utilities/cn';

export interface FCEdgeData extends Record<string, unknown> {
  edgeId: string;
}

/** Concrete colours for edges: SVG markers can't inherit class-scoped CSS variables. */
export const EDGE_COLORS: Record<NodeColor, string> = {
  neutral: 'rgb(var(--fc-subtle))',
  orange: '#f97316',
  amber: '#f59e0b',
  lime: '#84cc16',
  green: '#22c55e',
  teal: '#14b8a6',
  sky: '#0ea5e9',
  blue: '#3b82f6',
  violet: '#8b5cf6',
  pink: '#ec4899',
  rose: '#f43f5e',
};

export const RELATIONSHIP_LABELS: Record<CanvasEdge['relationship'], string> = {
  related: 'Related to',
  depends_on: 'Depends on',
  leads_to: 'Leads to',
  part_of: 'Part of',
  blocks: 'Blocks',
  references: 'References',
  custom: 'Custom',
};

export const FCEdge = memo(function FCEdge(props: EdgeProps<Edge<FCEdgeData>>) {
  const {
    id,
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    markerEnd,
    markerStart,
    selected,
  } = props;
  const edge = useDocument((s) => s.edges[id]);
  if (!edge) return null;
  const args = { sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition };
  const [path, labelX, labelY] =
    edge.shape === 'straight'
      ? getStraightPath(args)
      : edge.shape === 'orthogonal'
        ? getSmoothStepPath({ ...args, borderRadius: 8 })
        : getBezierPath(args);
  const color = EDGE_COLORS[edge.color];
  const showRelationship =
    edge.kind === 'relation' &&
    !edge.label &&
    (edge.relationship === 'depends_on' || edge.relationship === 'blocks');
  const label =
    edge.label || (showRelationship ? RELATIONSHIP_LABELS[edge.relationship].toLowerCase() : '');
  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        markerEnd={markerEnd}
        markerStart={markerStart}
        interactionWidth={18}
        className="fc-edge-path"
        style={{
          stroke: color,
          strokeWidth: edge.kind === 'branch' ? 2 : 1.6,
          strokeDasharray: edge.dashed ? '6 5' : undefined,
        }}
      />
      {label && (
        <EdgeLabelRenderer>
          <div
            className={cn(
              'nodrag nopan pointer-events-auto absolute rounded border bg-elevated px-1.5 py-0.5 text-2xs font-medium text-muted shadow-sm',
              selected ? 'border-accent text-fg' : 'border-line',
            )}
            style={{ transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)` }}
          >
            {label}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
});

export const EDGE_TYPES = { fc: FCEdge };
