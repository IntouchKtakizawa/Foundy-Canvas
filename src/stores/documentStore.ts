import { useMemo } from 'react';
import { create } from 'zustand';
import type {
  CanvasEdge,
  CanvasNode,
  ID,
  NodeKind,
  Project,
  ProjectDocument,
  Relationship,
  TaskFields,
  TaskStatus,
} from '@/types/domain';
import { createEdge, createNode, defaultTaskFields, estimatedSize } from '@/domain/factories';
import { nowISO } from '@/domain/time';
import { convertToIdea, convertToTask, isTask, withStatus, toggleCompletion } from '@/domain/tasks';
import { buildForest, descendantsOf, wouldCreateBranchCycle } from '@/domain/tree';
import { layoutTrees, nextChildPosition, type LayoutDirection } from '@/domain/layout';
import { edgeCreatesCycle } from '@/domain/dependencies';
import { cloneSubgraph } from '@/domain/subgraph';
import { prefs } from './preferencesStore';

type NodeMap = Record<ID, CanvasNode>;
type EdgeMap = Record<ID, CanvasEdge>;

interface Snapshot {
  nodes: NodeMap;
  edges: EdgeMap;
  label: string;
}

export interface Selection {
  nodes: ID[];
  edges: ID[];
}

export type Size = { width: number; height: number };

const HISTORY_LIMIT = 100;
const COALESCE_MS = 1500;

export interface DocumentState {
  project: Project | null;
  nodes: NodeMap;
  edges: EdgeMap;
  /** Rendered sizes reported by React Flow. In-memory only. */
  measured: Record<ID, Size>;
  selection: Selection;
  editingNodeId: ID | null;
  past: Snapshot[];
  future: Snapshot[];
  /** Coalescing key of the most recent history entry (e.g. typing in one field). */
  lastCommit: { key: string; at: number } | null;
  /** Bumps on content changes (edits, undo/redo, load) but not on drag/resize, so panels can skip per-frame renders. */
  contentVersion: number;

  load: (doc: ProjectDocument) => void;
  unload: () => void;

  /** Low-level: record history, then replace nodes/edges. Every user-visible mutation goes through here. */
  commit: (
    label: string,
    fn: (s: { nodes: NodeMap; edges: EdgeMap }) => { nodes: NodeMap; edges: EdgeMap } | void,
    coalesceKey?: string,
  ) => void;
  /** Push a history checkpoint before a continuous interaction (drag, resize). */
  checkpoint: (label: string) => void;
  /** Drop the last checkpoint if the interaction changed nothing (e.g. a click with a tiny jitter). */
  discardEmptyCheckpoint: () => void;
  undo: () => void;
  redo: () => void;

  updateProject: (patch: Partial<Project>) => void;

  addNode: (
    kind: NodeKind,
    position: { x: number; y: number },
    partial?: Partial<CanvasNode>,
    opts?: { edit?: boolean },
  ) => ID;
  updateNode: (id: ID, patch: Partial<CanvasNode>, coalesceKey?: string) => void;
  setNodesColor: (ids: ID[], color: CanvasNode['color']) => void;
  updateTask: (
    id: ID,
    patch: Partial<TaskFields> | ((t: TaskFields) => TaskFields),
    coalesceKey?: string,
  ) => void;
  setTaskStatus: (id: ID, status: TaskStatus, boardOrder?: number) => void;
  toggleTaskComplete: (id: ID) => void;
  /** Live position updates during a drag. No history entry (a checkpoint is pushed at drag start). */
  setPositions: (positions: Record<ID, { x: number; y: number }>) => void;
  setSize: (id: ID, size: Size) => void;
  setMeasured: (sizes: Record<ID, Size>) => void;
  deleteElements: (nodeIds: ID[], edgeIds: ID[]) => void;

  connect: (params: {
    source: ID;
    target: ID;
    sourceHandle?: string | null;
    targetHandle?: string | null;
    relationship?: Relationship;
  }) => { ok: true; id: ID } | { ok: false; reason: string };
  updateEdge: (
    id: ID,
    patch: Partial<CanvasEdge>,
    coalesceKey?: string,
  ) => { ok: boolean; reason?: string };

  addChild: (parentId: ID) => ID | null;
  addSibling: (id: ID) => ID | null;
  toggleCollapse: (id: ID) => void;
  convertNodesToTasks: (ids: ID[]) => void;
  convertBranchToTasks: (rootId: ID) => void;
  convertNodesToIdeas: (ids: ID[]) => void;
  duplicate: (ids: ID[]) => ID[];
  pasteSubgraph: (nodes: CanvasNode[], edges: CanvasEdge[], at?: { x: number; y: number }) => ID[];
  autoLayout: (direction: LayoutDirection, rootIds?: ID[]) => number;
  alignNodes: (
    ids: ID[],
    mode: 'left' | 'centerX' | 'right' | 'top' | 'centerY' | 'bottom',
  ) => void;
  distributeNodes: (ids: ID[], axis: 'x' | 'y') => void;
  createTaskQuick: (title: string, status: TaskStatus) => ID;

  setSelection: (sel: Partial<Selection>) => void;
  selectAll: () => void;
  clearSelection: () => void;
  setEditing: (id: ID | null) => void;
}

export const sizeOfNode = (state: Pick<DocumentState, 'measured'>, node: CanvasNode): Size =>
  (node.width && node.height ? { width: node.width, height: node.height } : undefined) ??
  state.measured[node.id] ??
  estimatedSize(node);

const emptySelection: Selection = { nodes: [], edges: [] };

function touch(node: CanvasNode, patch: Partial<CanvasNode>): CanvasNode {
  return { ...node, ...patch, updatedAt: nowISO() };
}

export const useDocument = create<DocumentState>((set, get) => {
  const commit: DocumentState['commit'] = (label, fn, coalesceKey) => {
    const s = get();
    if (!s.project) return;
    const before = { nodes: s.nodes, edges: s.edges };
    const result = fn({ nodes: s.nodes, edges: s.edges });
    const next = result ?? before;
    if (next.nodes === s.nodes && next.edges === s.edges) return;
    const now = Date.now();
    const coalesce =
      !!coalesceKey &&
      s.lastCommit?.key === coalesceKey &&
      now - s.lastCommit.at < COALESCE_MS &&
      s.past.length > 0;
    set({
      nodes: next.nodes,
      edges: next.edges,
      past: coalesce ? s.past : [...s.past, { ...before, label }].slice(-HISTORY_LIMIT),
      future: [],
      lastCommit: coalesceKey ? { key: coalesceKey, at: now } : null,
      contentVersion: s.contentVersion + 1,
    });
  };

  const childHandles = () =>
    prefs().defaultLayout === 'vertical'
      ? { sourceHandle: 'b', targetHandle: 't' }
      : { sourceHandle: 'r', targetHandle: 'l' };

  return {
    project: null,
    nodes: {},
    edges: {},
    measured: {},
    selection: emptySelection,
    editingNodeId: null,
    past: [],
    future: [],
    lastCommit: null,
    contentVersion: 0,

    load: (doc) =>
      set({
        project: doc.project,
        nodes: Object.fromEntries(doc.nodes.map((n) => [n.id, n])),
        edges: Object.fromEntries(doc.edges.map((e) => [e.id, e])),
        measured: {},
        selection: emptySelection,
        editingNodeId: null,
        past: [],
        future: [],
        lastCommit: null,
        contentVersion: get().contentVersion + 1,
      }),

    unload: () =>
      set({
        project: null,
        nodes: {},
        edges: {},
        measured: {},
        selection: emptySelection,
        editingNodeId: null,
        past: [],
        future: [],
        lastCommit: null,
        contentVersion: get().contentVersion + 1,
      }),

    commit,

    checkpoint: (label) => {
      const s = get();
      if (!s.project) return;
      set({
        past: [...s.past, { nodes: s.nodes, edges: s.edges, label }].slice(-HISTORY_LIMIT),
        future: [],
        lastCommit: null,
      });
    },

    discardEmptyCheckpoint: () => {
      const s = get();
      const last = s.past[s.past.length - 1];
      if (last && last.nodes === s.nodes && last.edges === s.edges) set({ past: s.past.slice(0, -1) });
    },

    undo: () => {
      const s = get();
      const prev = s.past[s.past.length - 1];
      if (!prev) return;
      set({
        nodes: prev.nodes,
        edges: prev.edges,
        past: s.past.slice(0, -1),
        future: [{ nodes: s.nodes, edges: s.edges, label: prev.label }, ...s.future].slice(
          0,
          HISTORY_LIMIT,
        ),
        selection: pruneSelection(s.selection, prev.nodes, prev.edges),
        editingNodeId: null,
        lastCommit: null,
        contentVersion: s.contentVersion + 1,
      });
    },

    redo: () => {
      const s = get();
      const next = s.future[0];
      if (!next) return;
      set({
        nodes: next.nodes,
        edges: next.edges,
        past: [...s.past, { nodes: s.nodes, edges: s.edges, label: next.label }].slice(
          -HISTORY_LIMIT,
        ),
        future: s.future.slice(1),
        selection: pruneSelection(s.selection, next.nodes, next.edges),
        editingNodeId: null,
        lastCommit: null,
        contentVersion: s.contentVersion + 1,
      });
    },

    updateProject: (patch) => {
      const p = get().project;
      if (!p) return;
      set({ project: { ...p, ...patch } });
    },

    addNode: (kind, position, partial = {}, opts = {}) => {
      const s = get();
      if (!s.project) return '';
      const p = prefs();
      const node = createNode(s.project.id, kind, {
        position: { x: Math.round(position.x), y: Math.round(position.y) },
        ...(kind === 'task'
          ? {
              task: defaultTaskFields({
                status: p.defaultTaskStatus,
                priority: p.defaultTaskPriority,
              }),
            }
          : {}),
        ...partial,
      });
      commit(`Add ${kind}`, ({ nodes, edges }) => ({
        nodes: { ...nodes, [node.id]: node },
        edges,
      }));
      set({
        selection: { nodes: [node.id], edges: [] },
        editingNodeId: opts.edit ? node.id : null,
      });
      return node.id;
    },

    updateNode: (id, patch, coalesceKey) =>
      commit(
        'Edit',
        ({ nodes, edges }) => {
          const node = nodes[id];
          if (!node) return;
          return { nodes: { ...nodes, [id]: touch(node, patch) }, edges };
        },
        coalesceKey ? `${coalesceKey}:${id}` : undefined,
      ),

    setNodesColor: (ids, color) =>
      commit('Change colour', ({ nodes, edges }) => {
        // Always start from the live records so concurrent changes (e.g. positions) are kept.
        const next = { ...nodes };
        let changed = false;
        for (const id of ids) {
          const n = next[id];
          if (!n || n.color === color) continue;
          next[id] = touch(n, { color });
          changed = true;
        }
        return changed ? { nodes: next, edges } : undefined;
      }),

    updateTask: (id, patch, coalesceKey) =>
      commit(
        'Edit task',
        ({ nodes, edges }) => {
          const node = nodes[id];
          if (!node || !node.task) return;
          const task = typeof patch === 'function' ? patch(node.task) : { ...node.task, ...patch };
          return { nodes: { ...nodes, [id]: touch(node, { task }) }, edges };
        },
        coalesceKey ? `${coalesceKey}:${id}` : undefined,
      ),

    setTaskStatus: (id, status, boardOrder) =>
      commit('Change status', ({ nodes, edges }) => {
        const node = nodes[id];
        if (!isTask(node)) return;
        let task = withStatus(node.task, status);
        if (boardOrder !== undefined) task = { ...task, boardOrder };
        if (task === node.task) return;
        return { nodes: { ...nodes, [id]: touch(node, { task }) }, edges };
      }),

    toggleTaskComplete: (id) =>
      commit('Toggle completion', ({ nodes, edges }) => {
        const node = nodes[id];
        if (!isTask(node)) return;
        return {
          nodes: { ...nodes, [id]: touch(node, { task: toggleCompletion(node.task) }) },
          edges,
        };
      }),

    setPositions: (positions) => {
      const s = get();
      let changed = false;
      const nodes = { ...s.nodes };
      for (const [id, pos] of Object.entries(positions)) {
        const node = nodes[id];
        if (!node) continue;
        if (node.position.x === pos.x && node.position.y === pos.y) continue;
        nodes[id] = { ...node, position: { x: pos.x, y: pos.y }, updatedAt: nowISO() };
        changed = true;
      }
      if (changed) set({ nodes, lastCommit: null });
    },

    setSize: (id, size) => {
      const s = get();
      const node = s.nodes[id];
      if (!node) return;
      const width = Math.round(size.width);
      const height = Math.round(size.height);
      if (node.width === width && node.height === height) return;
      set({ nodes: { ...s.nodes, [id]: { ...node, width, height, updatedAt: nowISO() } } });
    },

    setMeasured: (sizes) => {
      const s = get();
      let changed = false;
      const measured = { ...s.measured };
      for (const [id, size] of Object.entries(sizes)) {
        const prev = measured[id];
        if (prev && prev.width === size.width && prev.height === size.height) continue;
        measured[id] = size;
        changed = true;
      }
      if (changed) set({ measured });
    },

    deleteElements: (nodeIds, edgeIds) => {
      if (!nodeIds.length && !edgeIds.length) return;
      const nodeSet = new Set(nodeIds);
      commit(nodeIds.length ? 'Delete' : 'Delete connection', ({ nodes, edges }) => {
        const nextNodes = { ...nodes };
        for (const id of nodeIds) delete nextNodes[id];
        const nextEdges: EdgeMap = {};
        const edgeSet = new Set(edgeIds);
        for (const e of Object.values(edges)) {
          if (edgeSet.has(e.id) || nodeSet.has(e.source) || nodeSet.has(e.target)) continue;
          nextEdges[e.id] = e;
        }
        return { nodes: nextNodes, edges: nextEdges };
      });
      set({ selection: emptySelection, editingNodeId: null });
    },

    connect: ({
      source,
      target,
      sourceHandle = null,
      targetHandle = null,
      relationship = 'related',
    }) => {
      const s = get();
      if (!s.project) return { ok: false, reason: 'No project open.' };
      if (source === target) return { ok: false, reason: 'A node cannot connect to itself.' };
      if (!s.nodes[source] || !s.nodes[target]) return { ok: false, reason: 'Node not found.' };
      const duplicate = Object.values(s.edges).some(
        (e) =>
          (e.source === source && e.target === target) ||
          (e.source === target && e.target === source),
      );
      if (duplicate) return { ok: false, reason: 'These nodes are already connected.' };
      if (edgeCreatesCycle(relationship, source, target, Object.values(s.edges), s.nodes)) {
        return { ok: false, reason: 'That dependency would create a circular dependency.' };
      }
      const edge = createEdge(s.project.id, source, target, {
        sourceHandle,
        targetHandle,
        relationship,
        shape: prefs().defaultEdgeShape,
      });
      commit('Connect', ({ nodes, edges }) => ({ nodes, edges: { ...edges, [edge.id]: edge } }));
      return { ok: true, id: edge.id };
    },

    updateEdge: (id, patch, coalesceKey) => {
      const s = get();
      const edge = s.edges[id];
      if (!edge) return { ok: false, reason: 'Connection not found.' };
      const next = { ...edge, ...patch, updatedAt: nowISO() };
      if (
        (patch.relationship || patch.source || patch.target) &&
        edgeCreatesCycle(
          next.relationship,
          next.source,
          next.target,
          Object.values(s.edges),
          s.nodes,
          id,
        )
      ) {
        return { ok: false, reason: 'That dependency would create a circular dependency.' };
      }
      if (next.kind === 'branch' && edge.kind !== 'branch') {
        const forest = buildForest(
          Object.values(s.edges).filter((e) => e.id !== id),
          s.nodes,
        );
        if (
          forest.parentOf.has(next.target) ||
          wouldCreateBranchCycle(forest, next.source, next.target)
        ) {
          return { ok: false, reason: 'That node already has a parent branch.' };
        }
      }
      commit(
        'Edit connection',
        ({ nodes, edges }) => ({ nodes, edges: { ...edges, [id]: next } }),
        coalesceKey ? `${coalesceKey}:${id}` : undefined,
      );
      return { ok: true };
    },

    addChild: (parentId) => {
      const s = get();
      const parent = s.nodes[parentId];
      if (!parent || !s.project) return null;
      const forest = buildForest(Object.values(s.edges), s.nodes);
      const siblings = (forest.childrenOf.get(parentId) ?? [])
        .map((id) => s.nodes[id]!)
        .filter(Boolean);
      const childKind: NodeKind = parent.kind === 'task' ? 'task' : 'idea';
      const p = prefs();
      const child = createNode(s.project.id, childKind, {
        color: parent.kind === 'idea' ? parent.color : 'neutral',
        ...(childKind === 'task'
          ? {
              task: defaultTaskFields({
                status: p.defaultTaskStatus,
                priority: p.defaultTaskPriority,
              }),
            }
          : {}),
      });
      child.position = nextChildPosition({
        parentPos: parent.position,
        parentSize: sizeOfNode(s, parent),
        siblings: siblings.map((n) => ({ pos: n.position, size: sizeOfNode(s, n) })),
        childSize: estimatedSize(child),
        direction: p.defaultLayout,
      });
      const edge = createEdge(s.project.id, parentId, child.id, {
        kind: 'branch',
        relationship: 'part_of',
        direction: 'none',
        shape: p.defaultEdgeShape,
        ...childHandles(),
      });
      commit('Add child', ({ nodes, edges }) => ({
        // Expanding a collapsed parent so the new child is visible.
        nodes: {
          ...nodes,
          [parentId]: parent.collapsed ? { ...parent, collapsed: false } : parent,
          [child.id]: child,
        },
        edges: { ...edges, [edge.id]: edge },
      }));
      set({ selection: { nodes: [child.id], edges: [] }, editingNodeId: child.id });
      return child.id;
    },

    addSibling: (id) => {
      const s = get();
      const forest = buildForest(Object.values(s.edges), s.nodes);
      const parentId = forest.parentOf.get(id);
      if (!parentId) return null;
      return get().addChild(parentId);
    },

    toggleCollapse: (id) =>
      commit('Toggle branch', ({ nodes, edges }) => {
        const node = nodes[id];
        if (!node) return;
        return { nodes: { ...nodes, [id]: { ...node, collapsed: !node.collapsed } }, edges };
      }),

    convertNodesToTasks: (ids) => {
      const p = prefs();
      commit('Convert to task', ({ nodes, edges }) => {
        const next = { ...nodes };
        let changed = false;
        for (const id of ids) {
          const node = next[id];
          if (!node || node.kind === 'task') continue;
          next[id] = convertToTask(node, {
            status: p.defaultTaskStatus,
            priority: p.defaultTaskPriority,
          });
          changed = true;
        }
        return changed ? { nodes: next, edges } : undefined;
      });
    },

    convertBranchToTasks: (rootId) => {
      const s = get();
      const forest = buildForest(Object.values(s.edges), s.nodes);
      get().convertNodesToTasks([rootId, ...descendantsOf(forest, rootId)]);
    },

    convertNodesToIdeas: (ids) =>
      commit('Convert to idea', ({ nodes, edges }) => {
        const next = { ...nodes };
        let changed = false;
        for (const id of ids) {
          const node = next[id];
          if (!node || node.kind !== 'task') continue;
          next[id] = convertToIdea(node);
          changed = true;
        }
        return changed ? { nodes: next, edges } : undefined;
      }),

    duplicate: (ids) => {
      const s = get();
      const picked = ids.map((id) => s.nodes[id]).filter((n): n is CanvasNode => !!n);
      if (!picked.length) return [];
      return get().pasteSubgraph(picked, Object.values(s.edges), {
        x: Math.min(...picked.map((n) => n.position.x)) + 40,
        y: Math.min(...picked.map((n) => n.position.y)) + 40,
      });
    },

    pasteSubgraph: (srcNodes, srcEdges, at) => {
      const s = get();
      if (!s.project || !srcNodes.length) return [];
      const minX = Math.min(...srcNodes.map((n) => n.position.x));
      const minY = Math.min(...srcNodes.map((n) => n.position.y));
      const offset = at ? { x: at.x - minX, y: at.y - minY } : { x: 40, y: 40 };
      const { nodes: newNodes, edges: newEdges } = cloneSubgraph(srcNodes, srcEdges, {
        projectId: s.project.id,
        offset,
      });
      commit('Paste', ({ nodes, edges }) => ({
        nodes: { ...nodes, ...Object.fromEntries(newNodes.map((n) => [n.id, n])) },
        edges: { ...edges, ...Object.fromEntries(newEdges.map((e) => [e.id, e])) },
      }));
      const ids = newNodes.map((n) => n.id);
      set({ selection: { nodes: ids, edges: [] }, editingNodeId: null });
      return ids;
    },

    autoLayout: (direction, rootIds) => {
      const s = get();
      const forest = buildForest(Object.values(s.edges), s.nodes);
      let roots = rootIds?.length
        ? [
            ...new Set(
              rootIds.map((id) => {
                // Lay out the whole tree that each selected node belongs to.
                let cur = id;
                const seen = new Set<ID>();
                while (forest.parentOf.has(cur) && !seen.has(cur)) {
                  seen.add(cur);
                  cur = forest.parentOf.get(cur)!;
                }
                return cur;
              }),
            ),
          ]
        : Object.keys(s.nodes).filter((id) => !forest.parentOf.has(id));
      roots = roots.filter((id) => forest.childrenOf.has(id));
      if (!roots.length) return 0;
      const positions = layoutTrees({
        forest,
        roots,
        direction,
        positionOf: (id) => s.nodes[id]!.position,
        sizeOf: (id) => sizeOfNode(s, s.nodes[id]!),
        isCollapsed: (id) => !!s.nodes[id]?.collapsed,
      });
      const handles =
        direction === 'vertical'
          ? { sourceHandle: 'b', targetHandle: 't' }
          : { sourceHandle: 'r', targetHandle: 'l' };
      commit(`Auto layout (${direction})`, ({ nodes, edges }) => {
        const nextNodes = { ...nodes };
        for (const [id, pos] of positions) {
          const n = nextNodes[id];
          if (n) nextNodes[id] = { ...n, position: pos, updatedAt: nowISO() };
        }
        // Re-anchor branch edges so lines leave from the side facing the children.
        const nextEdges = { ...edges };
        for (const e of Object.values(edges)) {
          if (e.kind !== 'branch' || !positions.has(e.target)) continue;
          if (direction === 'radial')
            nextEdges[e.id] = { ...e, sourceHandle: null, targetHandle: null };
          else nextEdges[e.id] = { ...e, ...handles };
        }
        return { nodes: nextNodes, edges: nextEdges };
      });
      return positions.size;
    },

    alignNodes: (ids, mode) => {
      const s = get();
      const items = ids.map((id) => s.nodes[id]).filter((n): n is CanvasNode => !!n);
      if (items.length < 2) return;
      const boxes = items.map((n) => ({ n, size: sizeOfNode(s, n) }));
      const left = Math.min(...boxes.map((b) => b.n.position.x));
      const right = Math.max(...boxes.map((b) => b.n.position.x + b.size.width));
      const top = Math.min(...boxes.map((b) => b.n.position.y));
      const bottom = Math.max(...boxes.map((b) => b.n.position.y + b.size.height));
      commit('Align', ({ nodes, edges }) => {
        const next = { ...nodes };
        for (const { n, size } of boxes) {
          const pos = { ...n.position };
          if (mode === 'left') pos.x = left;
          if (mode === 'right') pos.x = right - size.width;
          if (mode === 'centerX') pos.x = Math.round((left + right) / 2 - size.width / 2);
          if (mode === 'top') pos.y = top;
          if (mode === 'bottom') pos.y = bottom - size.height;
          if (mode === 'centerY') pos.y = Math.round((top + bottom) / 2 - size.height / 2);
          next[n.id] = { ...n, position: pos, updatedAt: nowISO() };
        }
        return { nodes: next, edges };
      });
    },

    distributeNodes: (ids, axis) => {
      const s = get();
      const items = ids
        .map((id) => s.nodes[id])
        .filter((n): n is CanvasNode => !!n)
        .map((n) => ({ n, size: sizeOfNode(s, n) }))
        .sort((a, b) => a.n.position[axis] - b.n.position[axis]);
      if (items.length < 3) return;
      const dim = axis === 'x' ? 'width' : 'height';
      const start = items[0]!.n.position[axis];
      const last = items[items.length - 1]!;
      const end = last.n.position[axis] + last.size[dim];
      const total = items.reduce((sum, it) => sum + it.size[dim], 0);
      const gap = (end - start - total) / (items.length - 1);
      commit('Distribute', ({ nodes, edges }) => {
        const next = { ...nodes };
        let cursor = start;
        for (const { n, size } of items) {
          next[n.id] = {
            ...n,
            position: { ...n.position, [axis]: Math.round(cursor) },
            updatedAt: nowISO(),
          };
          cursor += size[dim] + gap;
        }
        return { nodes: next, edges };
      });
    },

    createTaskQuick: (title, status) => {
      const s = get();
      if (!s.project) return '';
      // Place tasks created outside the canvas in a column below existing content so they are easy to find.
      const all = Object.values(s.nodes);
      let x = 0;
      let y = 0;
      if (all.length) {
        x = Math.min(...all.map((n) => n.position.x));
        y = Math.max(...all.map((n) => n.position.y + sizeOfNode(s, n).height)) + 80;
      }
      const p = prefs();
      const node = createNode(s.project.id, 'task', {
        title: title.trim() || 'Untitled task',
        position: { x: Math.round(x), y: Math.round(y) },
        task: defaultTaskFields({ status, priority: p.defaultTaskPriority }),
      });
      commit('Create task', ({ nodes, edges }) => ({
        nodes: { ...nodes, [node.id]: node },
        edges,
      }));
      return node.id;
    },

    setSelection: (sel) => {
      const s = get();
      const next = { nodes: sel.nodes ?? s.selection.nodes, edges: sel.edges ?? s.selection.edges };
      if (sameIds(next.nodes, s.selection.nodes) && sameIds(next.edges, s.selection.edges)) return;
      set({
        selection: next,
        editingNodeId:
          s.editingNodeId && next.nodes.includes(s.editingNodeId) ? s.editingNodeId : null,
      });
    },
    selectAll: () => set({ selection: { nodes: Object.keys(get().nodes), edges: [] } }),
    clearSelection: () => set({ selection: emptySelection, editingNodeId: null }),
    setEditing: (id) => set({ editingNodeId: id }),
  };
});

function sameIds(a: ID[], b: ID[]): boolean {
  if (a.length !== b.length) return false;
  const set = new Set(a);
  return b.every((id) => set.has(id));
}

function pruneSelection(sel: Selection, nodes: NodeMap, edges: EdgeMap): Selection {
  return { nodes: sel.nodes.filter((id) => nodes[id]), edges: sel.edges.filter((id) => edges[id]) };
}

/**
 * Node map that only changes identity when content changes — not on every drag frame.
 * Positions inside may be momentarily stale, so use it for titles/statuses, never geometry.
 */
export function useContentNodes(): NodeMap {
  const version = useDocument((s) => s.contentVersion);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- re-read only when content changes
  return useMemo(() => useDocument.getState().nodes, [version]);
}

/** Current document as a plain ProjectDocument (for export, templates, autosave). */
export function currentDocument(): ProjectDocument | null {
  const s = useDocument.getState();
  if (!s.project) return null;
  return { project: s.project, nodes: Object.values(s.nodes), edges: Object.values(s.edges) };
}
