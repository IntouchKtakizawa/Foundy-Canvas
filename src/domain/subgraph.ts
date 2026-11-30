import type { CanvasEdge, CanvasNode, ID, ProjectDocument } from '@/types/domain';
import { createProject, newId } from './factories';
import { nowISO } from './time';

/**
 * Copy a set of nodes plus the edges that connect them, giving everything fresh ids.
 * Used for duplicate, copy/paste, templates and importing a file as a new workspace,
 * so identifiers can never collide with existing data.
 */
export function cloneSubgraph(
  nodes: CanvasNode[],
  edges: CanvasEdge[],
  options: { projectId: ID; offset?: { x: number; y: number } },
): { nodes: CanvasNode[]; edges: CanvasEdge[]; idMap: Map<ID, ID> } {
  const now = nowISO();
  const offset = options.offset ?? { x: 0, y: 0 };
  const idMap = new Map<ID, ID>();
  for (const n of nodes) idMap.set(n.id, newId());
  const outNodes = nodes.map((n) => ({
    ...n,
    id: idMap.get(n.id)!,
    projectId: options.projectId,
    position: { x: n.position.x + offset.x, y: n.position.y + offset.y },
    tags: [...n.tags],
    task: n.task
      ? { ...n.task, subtasks: n.task.subtasks.map((s) => ({ ...s, id: newId() })) }
      : null,
    createdAt: now,
    updatedAt: now,
  }));
  const outEdges: CanvasEdge[] = [];
  for (const e of edges) {
    const source = idMap.get(e.source);
    const target = idMap.get(e.target);
    if (!source || !target) continue; // only keep edges fully inside the copied set
    outEdges.push({
      ...e,
      id: newId(),
      projectId: options.projectId,
      source,
      target,
      createdAt: now,
      updatedAt: now,
    });
  }
  return { nodes: outNodes, edges: outEdges, idMap };
}

/** Duplicate a whole project document under a new project id. */
export function duplicateDocument(doc: ProjectDocument, name?: string): ProjectDocument {
  const project = createProject({
    ...doc.project,
    name: name ?? `${doc.project.name} (copy)`,
    favorite: false,
    archived: false,
    lastOpenedAt: null,
  });
  // createProject spreads the old id back in; replace it explicitly.
  const fresh = { ...project, id: newId(), createdAt: nowISO(), updatedAt: nowISO() };
  const { nodes, edges } = cloneSubgraph(doc.nodes, doc.edges, { projectId: fresh.id });
  return { project: fresh, nodes, edges };
}

/** Bounding box of a set of positioned nodes. */
export function boundsOf(
  items: Array<{ position: { x: number; y: number }; width: number; height: number }>,
): { x: number; y: number; width: number; height: number } | null {
  if (!items.length) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const it of items) {
    minX = Math.min(minX, it.position.x);
    minY = Math.min(minY, it.position.y);
    maxX = Math.max(maxX, it.position.x + it.width);
    maxY = Math.max(maxY, it.position.y + it.height);
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}
