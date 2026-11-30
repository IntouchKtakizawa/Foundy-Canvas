import type { CanvasEdge, CanvasNode, ID, ProjectDocument } from '@/types/domain';
import {
  createEdge,
  createNode,
  createProject,
  defaultTaskFields,
  estimatedSize,
} from '@/domain/factories';
import { PRIORITY_LABELS, STATUS_LABELS, isTask, taskProgress } from '@/domain/tasks';
import { buildForest, outline } from '@/domain/tree';
import { layoutTrees } from '@/domain/layout';

/* ------------------------------------------------------------------ */
/* Markdown export                                                     */
/* ------------------------------------------------------------------ */

export function documentToMarkdown(doc: ProjectDocument): string {
  const nodes: Record<ID, CanvasNode> = Object.fromEntries(doc.nodes.map((n) => [n.id, n]));
  const forest = buildForest(doc.edges, nodes);
  const lines: string[] = [`# ${doc.project.name}`, ''];
  if (doc.project.description.trim()) lines.push(doc.project.description.trim(), '');

  for (const item of outline(nodes, forest)) {
    const node = nodes[item.id]!;
    const indent = '  '.repeat(item.depth);
    const title =
      oneLine(node.title) ||
      (node.kind === 'sticky' ? oneLine(node.description) : '') ||
      'Untitled';
    let line: string;
    if (isTask(node)) {
      const box = node.task.status === 'completed' ? '[x]' : '[ ]';
      const meta: string[] = [];
      if (node.task.status !== 'completed' && node.task.status !== 'todo')
        meta.push(STATUS_LABELS[node.task.status]);
      if (node.task.priority !== 'none')
        meta.push(`${PRIORITY_LABELS[node.task.priority]} priority`);
      if (node.task.dueDate) meta.push(`due ${node.task.dueDate}`);
      line = `${indent}- ${box} ${title}${meta.length ? ` _(${meta.join(', ')})_` : ''}`;
    } else if (node.kind === 'sticky') {
      line = `${indent}- Note: ${title}`;
    } else {
      line = `${indent}- ${title}`;
    }
    if (node.tags.length)
      line += ` ${node.tags.map((t) => `#${t.replace(/\s+/g, '-')}`).join(' ')}`;
    lines.push(line);
    const desc = node.kind === 'sticky' ? '' : node.description.trim();
    if (desc) for (const d of desc.split('\n')) lines.push(`${indent}  ${d}`);
    if (isTask(node)) {
      for (const s of node.task.subtasks)
        lines.push(`${indent}  - ${s.done ? '[x]' : '[ ]'} ${oneLine(s.title)}`);
    }
  }

  const relations = doc.edges.filter((e) => e.kind === 'relation');
  if (relations.length) {
    lines.push('', '## Connections', '');
    for (const e of relations) {
      const a = nodes[e.source]?.title || 'Untitled';
      const b = nodes[e.target]?.title || 'Untitled';
      const rel = e.label || e.relationship.replace('_', ' ');
      lines.push(`- ${oneLine(a)} → ${rel} → ${oneLine(b)}`);
    }
  }
  return `${lines.join('\n')}\n`;
}

const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim();

/* ------------------------------------------------------------------ */
/* Markdown outline import                                             */
/* ------------------------------------------------------------------ */

const HEADING = /^(#{1,6})\s+(.*)$/;
const BULLET = /^(\s*)(?:[-*+]|\d+[.)])\s+(.*)$/;
const CHECKBOX = /^\[( |x|X)\]\s+(.*)$/;

/**
 * Turn a Markdown outline (headings + nested bullets, optional `- [ ]` checkboxes) into a mind map.
 * The first H1 becomes the central idea; checkboxes become tasks.
 */
export function markdownToDocument(
  markdown: string,
  fallbackName = 'Imported outline',
): ProjectDocument {
  const project = createProject({ name: fallbackName });
  const nodes: CanvasNode[] = [];
  const edges: CanvasEdge[] = [];
  // Stack of [depth, nodeId]. Headings use depth = level*100 so bullets nest beneath them.
  const stack: Array<{ depth: number; id: ID }> = [];
  let projectNamed = false;

  const isHeadingDepth = (d: number) => d % 100 === 0;
  const add = (depth: number, rawTitle: string) => {
    let title = rawTitle.trim();
    let node: CanvasNode;
    const cb = CHECKBOX.exec(title);
    if (cb) {
      title = cb[2]!.trim();
      node = createNode(project.id, 'task', {
        title,
        task: defaultTaskFields({ status: cb[1] === ' ' ? 'todo' : 'completed' }),
      });
    } else {
      node = createNode(project.id, 'idea', { title });
    }
    if (isHeadingDepth(depth)) {
      // A heading closes every open bullet and any heading at the same or deeper level.
      while (
        stack.length &&
        (!isHeadingDepth(stack[stack.length - 1]!.depth) || stack[stack.length - 1]!.depth >= depth)
      ) {
        stack.pop();
      }
    } else {
      while (stack.length && stack[stack.length - 1]!.depth >= depth) stack.pop();
    }
    const parent = stack[stack.length - 1];
    if (parent)
      edges.push(
        createEdge(project.id, parent.id, node.id, {
          kind: 'branch',
          sourceHandle: 'r',
          targetHandle: 'l',
        }),
      );
    stack.push({ depth, id: node.id });
    nodes.push(node);
  };

  for (const rawLine of markdown.replace(/\r\n?/g, '\n').split('\n')) {
    if (!rawLine.trim()) continue;
    const h = HEADING.exec(rawLine.trim());
    if (h) {
      const level = h[1]!.length;
      if (level === 1 && !projectNamed) {
        project.name = h[2]!.trim().slice(0, 200) || fallbackName;
        projectNamed = true;
      }
      add(level * 100, h[2]!);
      continue;
    }
    const b = BULLET.exec(rawLine.replace(/\t/g, '  '));
    if (b) {
      const indent = Math.floor(b[1]!.length / 2);
      const headingDepth =
        [...stack].reverse().find((s) => s.depth % 100 === 0 && s.depth >= 100)?.depth ?? 0;
      add(headingDepth + 1 + indent, b[2]!);
    }
    // Plain paragraphs are ignored: an outline import maps structure, not prose.
  }

  const byId: Record<ID, CanvasNode> = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const forest = buildForest(edges);
  const roots = nodes.filter((n) => !forest.parentOf.has(n.id));
  let y = 0;
  for (const root of roots) {
    root.position = { x: 0, y };
    const positions = layoutTrees({
      forest,
      roots: [root.id],
      direction: 'horizontal',
      positionOf: (nid) => byId[nid]!.position,
      sizeOf: (nid) => estimatedSize(byId[nid]!),
    });
    let maxY = y + estimatedSize(root).height;
    for (const [nid, pos] of positions) {
      byId[nid]!.position = pos;
      maxY = Math.max(maxY, pos.y + estimatedSize(byId[nid]!).height);
    }
    // Re-centre so the root sits beside its children and the next tree starts below this one.
    y = maxY + 120;
  }
  return { project, nodes, edges };
}

/* ------------------------------------------------------------------ */
/* CSV export (tasks)                                                  */
/* ------------------------------------------------------------------ */

/** Escape a CSV cell; prefix formula-like values so spreadsheets don't execute them. */
export function csvCell(value: string | number | null | undefined): string {
  let s = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function tasksToCsv(nodes: CanvasNode[]): string {
  const header = [
    'Title',
    'Status',
    'Priority',
    'Start date',
    'Due date',
    'Progress',
    'Subtasks',
    'Tags',
    'Description',
  ];
  const rows = nodes.filter(isTask).map((n) => {
    const done = n.task.subtasks.filter((s) => s.done).length;
    return [
      n.title,
      STATUS_LABELS[n.task.status],
      PRIORITY_LABELS[n.task.priority],
      n.task.startDate ?? '',
      n.task.dueDate ?? '',
      `${taskProgress(n.task)}%`,
      n.task.subtasks.length ? `${done}/${n.task.subtasks.length}` : '',
      n.tags.join('; '),
      n.description,
    ];
  });
  return [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
}
