import type { CanvasEdge, CanvasNode, ID, Relationship } from '@/types/domain';
import { isTask } from './tasks';

/**
 * Task dependencies come from relation edges:
 *   A --depends_on--> B   ⇒  A depends on B
 *   A --blocks-->     B   ⇒  B depends on A
 * Only edges between two task nodes count.
 */
export function dependencyPairs(
  edges: Iterable<CanvasEdge>,
  nodes: Record<ID, CanvasNode>,
): Array<{ dependent: ID; prerequisite: ID; edgeId: ID }> {
  const out: Array<{ dependent: ID; prerequisite: ID; edgeId: ID }> = [];
  for (const e of edges) {
    if (e.kind !== 'relation') continue;
    const pair = toPair(e.relationship, e.source, e.target);
    if (!pair) continue;
    if (!isTask(nodes[pair.dependent]) || !isTask(nodes[pair.prerequisite])) continue;
    out.push({ ...pair, edgeId: e.id });
  }
  return out;
}

function toPair(
  rel: Relationship,
  source: ID,
  target: ID,
): { dependent: ID; prerequisite: ID } | null {
  if (rel === 'depends_on') return { dependent: source, prerequisite: target };
  if (rel === 'blocks') return { dependent: target, prerequisite: source };
  return null;
}

export function prerequisitesMap(
  edges: Iterable<CanvasEdge>,
  nodes: Record<ID, CanvasNode>,
): Map<ID, ID[]> {
  const map = new Map<ID, ID[]>();
  for (const { dependent, prerequisite } of dependencyPairs(edges, nodes)) {
    const list = map.get(dependent);
    if (list) {
      if (!list.includes(prerequisite)) list.push(prerequisite);
    } else map.set(dependent, [prerequisite]);
  }
  return map;
}

/** Prerequisite tasks of `id` that are not yet completed. */
export function unresolvedPrerequisites(
  id: ID,
  prereqs: Map<ID, ID[]>,
  nodes: Record<ID, CanvasNode>,
): ID[] {
  return (prereqs.get(id) ?? []).filter((p) => {
    const n = nodes[p];
    return isTask(n) && n.task.status !== 'completed';
  });
}

/**
 * Would adding a dependency (dependent → prerequisite) create a circular dependency?
 * True if `prerequisite` already (transitively) depends on `dependent`.
 */
export function wouldCreateDependencyCycle(
  dependent: ID,
  prerequisite: ID,
  prereqs: Map<ID, ID[]>,
): boolean {
  if (dependent === prerequisite) return true;
  const stack = [prerequisite];
  const seen = new Set<ID>();
  while (stack.length) {
    const cur = stack.pop()!;
    if (cur === dependent) return true;
    if (seen.has(cur)) continue;
    seen.add(cur);
    stack.push(...(prereqs.get(cur) ?? []));
  }
  return false;
}

/** Check a proposed edge (relationship between source and target) for dependency cycles. */
export function edgeCreatesCycle(
  relationship: Relationship,
  source: ID,
  target: ID,
  edges: Iterable<CanvasEdge>,
  nodes: Record<ID, CanvasNode>,
  ignoreEdgeId?: ID,
): boolean {
  const pair = toPair(relationship, source, target);
  if (!pair) return false;
  if (!isTask(nodes[pair.dependent]) || !isTask(nodes[pair.prerequisite])) return false;
  const filtered = [...edges].filter((e) => e.id !== ignoreEdgeId);
  return wouldCreateDependencyCycle(
    pair.dependent,
    pair.prerequisite,
    prerequisitesMap(filtered, nodes),
  );
}
