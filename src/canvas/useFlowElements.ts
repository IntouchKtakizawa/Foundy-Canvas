import { useMemo, useRef } from 'react';
import { MarkerType, type Edge, type Node } from '@xyflow/react';
import type { CanvasEdge, CanvasNode, ID } from '@/types/domain';
import { useDocument, type Size } from '@/stores/documentStore';
import { useUI } from '@/stores/uiStore';
import { buildForest, descendantsOf, hiddenByCollapse } from '@/domain/tree';
import { prerequisitesMap, unresolvedPrerequisites } from '@/domain/dependencies';
import type { FCNodeData } from '@/nodes/NodeChrome';
import { EDGE_COLORS, type FCEdgeData } from '@/edges/FCEdge';
import { estimatedSize } from '@/domain/factories';

interface NodeCacheEntry {
  src: CanvasNode;
  selected: boolean;
  hidden: boolean;
  dimmed: boolean;
  measured: Size | undefined;
  dataKey: string;
  rf: Node<FCNodeData>;
}

interface EdgeCacheEntry {
  src: CanvasEdge;
  selected: boolean;
  hidden: boolean;
  dimmed: boolean;
  rf: Edge<FCEdgeData>;
}

/**
 * Derive React Flow nodes/edges from the document store.
 *
 * React Flow re-renders a node whenever its node object identity changes, so we cache
 * the derived object per id and only rebuild it when something it depends on changed.
 * Dragging one node therefore re-renders one node, not the whole canvas.
 */
export function useFlowElements() {
  const nodes = useDocument((s) => s.nodes);
  const edges = useDocument((s) => s.edges);
  const selection = useDocument((s) => s.selection);
  const measured = useDocument((s) => s.measured);
  const focusNodeId = useUI((s) => s.focusNodeId);

  const forest = useMemo(() => buildForest(Object.values(edges)), [edges]);
  const childSide = useMemo(() => {
    const map = new Map<ID, string | null>();
    for (const e of Object.values(edges))
      if (e.kind === 'branch' && !map.has(e.source)) map.set(e.source, e.sourceHandle);
    return map;
  }, [edges]);
  const hidden = useMemo(() => hiddenByCollapse(nodes, forest), [nodes, forest]);
  const prereqs = useMemo(() => prerequisitesMap(Object.values(edges), nodes), [edges, nodes]);
  const focusSet = useMemo(() => {
    if (!focusNodeId || !nodes[focusNodeId]) return null;
    return new Set<ID>([focusNodeId, ...descendantsOf(forest, focusNodeId)]);
  }, [focusNodeId, forest, nodes]);

  const nodeCache = useRef(new Map<ID, NodeCacheEntry>());
  const edgeCache = useRef(new Map<ID, EdgeCacheEntry>());

  const rfNodes = useMemo(() => {
    const selected = new Set(selection.nodes);
    const next = new Map<ID, NodeCacheEntry>();
    const out: Node<FCNodeData>[] = [];
    for (const n of Object.values(nodes)) {
      const kids = forest.childrenOf.get(n.id);
      const data: FCNodeData = {
        childCount: kids?.length ?? 0,
        isRoot: !forest.parentOf.has(n.id) && !!kids?.length,
        blockedBy: n.kind === 'task' ? unresolvedPrerequisites(n.id, prereqs, nodes).length : 0,
        childrenBelow: childSide.get(n.id) === 'b',
      };
      const dataKey = `${data.childCount}|${data.isRoot}|${data.blockedBy}|${data.childrenBelow}`;
      const isSel = selected.has(n.id);
      const isHidden = hidden.has(n.id);
      const dimmed = !!focusSet && !focusSet.has(n.id);
      const m = measured[n.id];
      const est = estimatedSize(n);
      const prev = nodeCache.current.get(n.id);
      if (
        prev &&
        prev.src === n &&
        prev.selected === isSel &&
        prev.hidden === isHidden &&
        prev.dimmed === dimmed &&
        prev.measured === m &&
        prev.dataKey === dataKey
      ) {
        next.set(n.id, prev);
        out.push(prev.rf);
        continue;
      }
      const rf: Node<FCNodeData> = {
        id: n.id,
        type: n.kind,
        position: n.position,
        data,
        selected: isSel,
        hidden: isHidden,
        className: dimmed ? 'fc-dimmed' : undefined,
        ...(n.width && n.height ? { width: n.width, height: n.height } : {}),
        ...(m ? { measured: m } : {}),
        // Estimated size until React Flow measures the node, so new nodes are visible
        // (and focusable for inline editing) on their very first frame.
        ...(!m && !(n.width && n.height)
          ? { initialWidth: est.width, initialHeight: est.height }
          : {}),
        ariaLabel: `${n.kind === 'task' ? 'Task' : n.kind === 'sticky' ? 'Note' : n.kind === 'text' ? 'Text' : 'Idea'}: ${
          n.kind === 'sticky' ? n.description.slice(0, 80) || 'empty' : n.title || 'untitled'
        }`,
      };
      next.set(n.id, {
        src: n,
        selected: isSel,
        hidden: isHidden,
        dimmed,
        measured: m,
        dataKey,
        rf,
      });
      out.push(rf);
    }
    nodeCache.current = next;
    return out;
  }, [nodes, selection.nodes, measured, forest, childSide, hidden, prereqs, focusSet]);

  const rfEdges = useMemo(() => {
    const selected = new Set(selection.edges);
    const next = new Map<ID, EdgeCacheEntry>();
    const out: Edge<FCEdgeData>[] = [];
    for (const e of Object.values(edges)) {
      if (!nodes[e.source] || !nodes[e.target]) continue;
      const isSel = selected.has(e.id);
      const isHidden = hidden.has(e.source) || hidden.has(e.target);
      const dimmed = !!focusSet && !(focusSet.has(e.source) && focusSet.has(e.target));
      const prev = edgeCache.current.get(e.id);
      if (
        prev &&
        prev.src === e &&
        prev.selected === isSel &&
        prev.hidden === isHidden &&
        prev.dimmed === dimmed
      ) {
        next.set(e.id, prev);
        out.push(prev.rf);
        continue;
      }
      const color = EDGE_COLORS[e.color];
      const marker = { type: MarkerType.ArrowClosed, color, width: 16, height: 16 };
      const rf: Edge<FCEdgeData> = {
        id: e.id,
        type: 'fc',
        source: e.source,
        target: e.target,
        sourceHandle: e.sourceHandle ?? undefined,
        targetHandle: e.targetHandle ?? undefined,
        selected: isSel,
        hidden: isHidden,
        className: dimmed ? 'fc-dimmed' : undefined,
        markerEnd: e.direction !== 'none' ? marker : undefined,
        markerStart:
          e.direction === 'both' ? { ...marker, orient: 'auto-start-reverse' } : undefined,
        data: { edgeId: e.id },
        ariaLabel: `Connection${e.label ? `: ${e.label}` : ''}`,
      };
      next.set(e.id, { src: e, selected: isSel, hidden: isHidden, dimmed, rf });
      out.push(rf);
    }
    edgeCache.current = next;
    return out;
  }, [edges, nodes, selection.edges, hidden, focusSet]);

  return { rfNodes, rfEdges, forest };
}
