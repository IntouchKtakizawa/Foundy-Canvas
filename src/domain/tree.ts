import type { CanvasEdge, CanvasNode, ID } from '@/types/domain';

/**
 * Mind-map hierarchy derived from `branch` edges (source = parent, target = child).
 * The hierarchy is never stored separately, so it can't drift out of sync with the canvas.
 */
export interface Forest {
  parentOf: Map<ID, ID>;
  childrenOf: Map<ID, ID[]>;
}

export function buildForest(
  edges: Iterable<CanvasEdge>,
  nodes?: Record<ID, CanvasNode>,
): Forest {
  const parentOf = new Map<ID, ID>();
  const childrenOf = new Map<ID, ID[]>();
  for (const e of edges) {
    if (e.kind !== 'branch') continue;
    if (nodes && (!nodes[e.source] || !nodes[e.target])) continue;
    if (parentOf.has(e.target)) continue; // a node has at most one parent; ignore extras defensively
    parentOf.set(e.target, e.source);
    const list = childrenOf.get(e.source);
    if (list) list.push(e.target);
    else childrenOf.set(e.source, [e.target]);
  }
  if (nodes) {
    // Order children by their on-canvas position so "manual arrangement" defines sibling order.
    for (const [parent, kids] of childrenOf) {
      kids.sort((a, b) => {
        const na = nodes[a];
        const nb = nodes[b];
        if (!na || !nb) return 0;
        return na.position.y - nb.position.y || na.position.x - nb.position.x;
      });
      childrenOf.set(parent, kids);
    }
  }
  return { parentOf, childrenOf };
}

export function descendantsOf(forest: Forest, id: ID): ID[] {
  const out: ID[] = [];
  const stack = [...(forest.childrenOf.get(id) ?? [])];
  const seen = new Set<ID>([id]);
  while (stack.length) {
    const next = stack.pop()!;
    if (seen.has(next)) continue; // guards against malformed cyclic data
    seen.add(next);
    out.push(next);
    stack.push(...(forest.childrenOf.get(next) ?? []));
  }
  return out;
}

export function ancestorsOf(forest: Forest, id: ID): ID[] {
  const out: ID[] = [];
  const seen = new Set<ID>([id]);
  let cur = forest.parentOf.get(id);
  while (cur && !seen.has(cur)) {
    out.push(cur);
    seen.add(cur);
    cur = forest.parentOf.get(cur);
  }
  return out;
}

export function rootOf(forest: Forest, id: ID): ID {
  const ancestors = ancestorsOf(forest, id);
  return ancestors.length ? ancestors[ancestors.length - 1]! : id;
}

/** Would making `child` a child of `parent` create a cycle (parent is inside child's subtree)? */
export function wouldCreateBranchCycle(forest: Forest, parent: ID, child: ID): boolean {
  if (parent === child) return true;
  return ancestorsOf(forest, parent).includes(child);
}

/** Node ids hidden because an ancestor branch is collapsed. */
export function hiddenByCollapse(nodes: Record<ID, CanvasNode>, forest: Forest): Set<ID> {
  const hidden = new Set<ID>();
  for (const node of Object.values(nodes)) {
    if (!node.collapsed) continue;
    for (const d of descendantsOf(forest, node.id)) hidden.add(d);
  }
  return hidden;
}

export function treeRoots(nodes: Record<ID, CanvasNode>, forest: Forest): ID[] {
  return Object.keys(nodes).filter((id) => !forest.parentOf.has(id) && forest.childrenOf.has(id));
}

export interface OutlineItem {
  id: ID;
  depth: number;
}

/**
 * Depth-first outline of every node: mind-map trees first (in canvas order),
 * followed by standalone nodes. Used by Markdown export and accessible views.
 */
export function outline(nodes: Record<ID, CanvasNode>, forest: Forest): OutlineItem[] {
  const items: OutlineItem[] = [];
  const visited = new Set<ID>();
  const visit = (id: ID, depth: number) => {
    if (visited.has(id)) return;
    visited.add(id);
    items.push({ id, depth });
    for (const child of forest.childrenOf.get(id) ?? []) visit(child, depth + 1);
  };
  const tops = Object.values(nodes)
    .filter((n) => !forest.parentOf.has(n.id))
    .sort((a, b) => a.position.y - b.position.y || a.position.x - b.position.x);
  for (const n of tops) visit(n.id, 0);
  return items;
}
