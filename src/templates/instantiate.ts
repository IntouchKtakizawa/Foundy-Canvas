import type { CanvasEdge, CanvasNode, CustomTemplate, ID, ProjectDocument } from '@/types/domain';
import {
  createEdge,
  createNode,
  createProject,
  defaultTaskFields,
  estimatedSize,
  newId,
} from '@/domain/factories';
import { layoutTrees } from '@/domain/layout';
import { buildForest } from '@/domain/tree';
import { cloneSubgraph } from '@/domain/subgraph';
import { addDays, nowISO, todayISODay } from '@/domain/time';
import type { BuiltInTemplate, TemplateNodeSpec } from './builtins';

/** Build a fresh, fully functional project from a built-in template. */
export function instantiateTemplate(template: BuiltInTemplate, name?: string): ProjectDocument {
  const project = createProject({ name: name ?? template.name, description: template.description });
  const nodes: CanvasNode[] = [];
  const edges: CanvasEdge[] = [];
  const byTitle = new Map<string, ID>();
  const today = todayISODay();
  const handles =
    template.layout === 'vertical'
      ? { sourceHandle: 'b', targetHandle: 't' }
      : template.layout === 'radial'
        ? { sourceHandle: null, targetHandle: null }
        : { sourceHandle: 'r', targetHandle: 'l' };

  const build = (spec: TemplateNodeSpec, parent: ID | null, order: number): ID => {
    const kind = spec.kind ?? 'idea';
    const node = createNode(project.id, kind, {
      title: spec.title,
      description: spec.description ?? '',
      color: spec.color ?? 'neutral',
      icon: spec.icon ?? 'none',
      tags: spec.tags ?? [],
      // Initial vertical order matters: the forest sorts siblings by position.
      position: { x: 0, y: order * 10 },
      task:
        kind === 'task'
          ? defaultTaskFields({
              status: spec.status ?? 'todo',
              priority: spec.priority ?? 'none',
              dueDate: spec.dueInDays !== undefined ? addDays(today, spec.dueInDays) : null,
              subtasks: (spec.subtasks ?? []).map((title) => ({ id: newId(), title, done: false })),
              boardOrder: nodes.length,
            })
          : null,
    });
    nodes.push(node);
    if (!byTitle.has(spec.title)) byTitle.set(spec.title, node.id);
    if (parent) {
      edges.push(
        createEdge(project.id, parent, node.id, {
          kind: 'branch',
          relationship: 'part_of',
          direction: 'none',
          ...handles,
        }),
      );
    }
    (spec.children ?? []).forEach((child, idx) => build(child, node.id, idx));
    return node.id;
  };

  const rootId = build(template.root, null, 0);
  const byId: Record<ID, CanvasNode> = Object.fromEntries(nodes.map((n) => [n.id, n]));
  byId[rootId]!.position = { x: 0, y: 0 };
  const positions = layoutTrees({
    forest: buildForest(edges, byId),
    roots: [rootId],
    direction: template.layout,
    positionOf: (id) => byId[id]!.position,
    sizeOf: (id) => estimatedSize(byId[id]!),
  });
  for (const [id, pos] of positions) byId[id]!.position = pos;

  for (const rel of template.relations ?? []) {
    const from = byTitle.get(rel.from);
    const to = byTitle.get(rel.to);
    if (from && to) {
      edges.push(
        createEdge(project.id, from, to, {
          relationship: rel.relationship,
          label: rel.label ?? '',
          dashed: true,
        }),
      );
    }
  }

  // Place sticky notes to the left of the root so they never overlap the tree.
  (template.notes ?? []).forEach((note, idx) => {
    nodes.push(
      createNode(project.id, 'sticky', {
        description: note.text,
        color: note.color ?? 'amber',
        position: { x: -260, y: -200 + idx * 180 },
      }),
    );
  });

  return { project, nodes, edges };
}

/** Snapshot the current workspace as a reusable custom template (content only, no project settings). */
export function documentToTemplate(
  doc: ProjectDocument,
  name: string,
  description: string,
): CustomTemplate {
  const { nodes, edges } = cloneSubgraph(doc.nodes, doc.edges, { projectId: 'template' });
  return { id: newId(), name, description, category: 'custom', nodes, edges, createdAt: nowISO() };
}

export function instantiateCustomTemplate(
  template: CustomTemplate,
  name?: string,
): ProjectDocument {
  const project = createProject({ name: name ?? template.name, description: template.description });
  const { nodes, edges } = cloneSubgraph(template.nodes, template.edges, { projectId: project.id });
  // Completed work in a template should start fresh.
  for (const n of nodes) {
    if (n.task && n.task.status === 'completed')
      n.task = { ...n.task, status: 'todo', completedAt: null };
  }
  return { project, nodes, edges };
}
