import { z } from 'zod';
import type { CanvasEdge, CanvasNode, Folder, ProjectDocument } from '@/types/domain';
import {
  EDGE_DIRECTIONS,
  EDGE_KINDS,
  EDGE_SHAPES,
  NODE_COLORS,
  NODE_ICONS,
  NODE_KINDS,
  RELATIONSHIPS,
  TASK_PRIORITIES,
  TASK_STATUSES,
  VIEW_KINDS,
} from '@/types/domain';
import { defaultTaskViewPrefs, defaultViewState, newId } from '@/domain/factories';
import { cloneSubgraph } from '@/domain/subgraph';
import { isValidISODay, nowISO } from '@/domain/time';

/** Current version of the .foundycanvas file format. Bump when the shape changes and add a migration below. */
export const FILE_SCHEMA_VERSION = 1;
export const FILE_EXTENSION = '.foundycanvas';
export const FILE_FORMAT = 'foundycanvas';
export const BACKUP_FORMAT = 'foundycanvas-backup';

const MAX_TEXT = 20_000;
const id = z.string().min(1).max(200);
const text = (max = MAX_TEXT) =>
  z
    .string()
    .catch('')
    .transform((s) => s.slice(0, max));
const isoTime = z.string().catch(() => nowISO());
const day = z
  .string()
  .nullable()
  .catch(null)
  .transform((v) => (v && isValidISODay(v) ? v : null));
const finite = (fallback: number) =>
  z
    .number()
    .catch(fallback)
    .transform((n) => (Number.isFinite(n) ? n : fallback));
const optSize = z
  .number()
  .nullable()
  .catch(null)
  .transform((n) => (n !== null && Number.isFinite(n) && n > 0 && n < 10_000 ? n : null));

const subtaskSchema = z.object({
  id: id.catch(() => newId()),
  title: text(500),
  done: z.boolean().catch(false),
});

const taskSchema = z.object({
  status: z.enum(TASK_STATUSES).catch('todo'),
  priority: z.enum(TASK_PRIORITIES).catch('none'),
  startDate: day.default(null),
  dueDate: day.default(null),
  progress: finite(0).transform((n) => Math.max(0, Math.min(100, n))),
  subtasks: z.array(subtaskSchema).catch([]).default([]),
  completedAt: z.string().nullable().catch(null).default(null),
  boardOrder: finite(0).default(0),
});

const nodeSchema = z.object({
  id,
  projectId: z.string().catch(''),
  kind: z.enum(NODE_KINDS),
  position: z.object({ x: finite(0), y: finite(0) }),
  width: optSize.default(null),
  height: optSize.default(null),
  title: text(2000).default(''),
  description: text().default(''),
  color: z.enum(NODE_COLORS).catch('neutral').default('neutral'),
  icon: z.enum(NODE_ICONS).catch('none').default('none'),
  tags: z
    .array(z.string())
    .catch([])
    .default([])
    .transform((tags) =>
      [...new Set(tags.map((t) => t.trim().slice(0, 32)).filter(Boolean))].slice(0, 50),
    ),
  collapsed: z.boolean().catch(false).default(false),
  task: taskSchema.nullable().catch(null).default(null),
  createdAt: isoTime.default(() => nowISO()),
  updatedAt: isoTime.default(() => nowISO()),
});

const edgeSchema = z.object({
  id,
  projectId: z.string().catch(''),
  kind: z.enum(EDGE_KINDS).catch('relation').default('relation'),
  source: id,
  target: id,
  sourceHandle: z.string().nullable().catch(null).default(null),
  targetHandle: z.string().nullable().catch(null).default(null),
  relationship: z.enum(RELATIONSHIPS).catch('related').default('related'),
  label: text(200).default(''),
  shape: z.enum(EDGE_SHAPES).catch('curved').default('curved'),
  direction: z.enum(EDGE_DIRECTIONS).catch('forward').default('forward'),
  dashed: z.boolean().catch(false).default(false),
  color: z.enum(NODE_COLORS).catch('neutral').default('neutral'),
  createdAt: isoTime.default(() => nowISO()),
  updatedAt: isoTime.default(() => nowISO()),
});

const prefsSchema = z
  .object({
    sort: z.enum(['manual', 'priority', 'dueDate', 'title', 'status', 'progress']).catch('manual'),
    sortDir: z.enum(['asc', 'desc']).catch('asc'),
    query: z.string().catch(''),
    priority: z.enum([...TASK_PRIORITIES, 'all']).catch('all'),
    tag: z.string().catch('all'),
    showCompleted: z.boolean().catch(true),
  })
  .catch(defaultTaskViewPrefs());

const projectSchema = z.object({
  id,
  name: text(200).transform((s) => s.trim() || 'Untitled project'),
  description: text(2000).default(''),
  folderId: z.string().nullable().catch(null).default(null),
  favorite: z.boolean().catch(false).default(false),
  archived: z.boolean().catch(false).default(false),
  isSample: z.boolean().catch(false).default(false),
  view: z
    .object({
      activeView: z.enum(VIEW_KINDS).catch('canvas'),
      viewport: z
        .object({ x: finite(0), y: finite(0), zoom: finite(1) })
        .nullable()
        .catch(null),
      kanban: prefsSchema,
      list: prefsSchema,
    })
    .catch(defaultViewState())
    .default(defaultViewState()),
  createdAt: isoTime.default(() => nowISO()),
  updatedAt: isoTime.default(() => nowISO()),
  lastOpenedAt: z.string().nullable().catch(null).default(null),
});

const documentSchema = z.object({
  project: projectSchema,
  nodes: z.array(z.unknown()),
  edges: z.array(z.unknown()).default([]),
});

const fileSchema = z.object({
  format: z.literal(FILE_FORMAT),
  schemaVersion: z.number().int().positive(),
  exportedAt: z.string().optional(),
  app: z.object({ name: z.string(), version: z.string() }).partial().optional(),
  project: z.unknown(),
  nodes: z.array(z.unknown()),
  edges: z.array(z.unknown()).default([]),
});

const folderSchema = z.object({
  id,
  name: text(200),
  collapsed: z.boolean().catch(false).default(false),
  createdAt: isoTime.default(() => nowISO()),
});

const backupSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  schemaVersion: z.number().int().positive(),
  exportedAt: z.string().optional(),
  projects: z.array(documentSchema),
  folders: z.array(z.unknown()).default([]),
});

export interface FoundyFile {
  format: typeof FILE_FORMAT;
  schemaVersion: number;
  exportedAt: string;
  app: { name: string; version: string };
  project: ProjectDocument['project'];
  nodes: CanvasNode[];
  edges: CanvasEdge[];
}

export function serializeDocument(doc: ProjectDocument, appVersion: string): string {
  const file: FoundyFile = {
    format: FILE_FORMAT,
    schemaVersion: FILE_SCHEMA_VERSION,
    exportedAt: nowISO(),
    app: { name: 'FoundyCanvas', version: appVersion },
    project: doc.project,
    nodes: doc.nodes,
    edges: doc.edges,
  };
  return JSON.stringify(file, null, 2);
}

export function serializeBackup(docs: ProjectDocument[], folders: Folder[]): string {
  return JSON.stringify(
    {
      format: BACKUP_FORMAT,
      schemaVersion: FILE_SCHEMA_VERSION,
      exportedAt: nowISO(),
      projects: docs,
      folders,
    },
    null,
    2,
  );
}

export class ImportError extends Error {}

export interface ParsedDocument {
  doc: ProjectDocument;
  warnings: string[];
}

/** Validate and normalise one project's raw content. Invalid nodes/edges are dropped with a warning, never silently. */
function normaliseDocument(
  rawProject: unknown,
  rawNodes: unknown[],
  rawEdges: unknown[],
): ParsedDocument {
  const warnings: string[] = [];
  const projectResult = projectSchema.safeParse(rawProject);
  if (!projectResult.success) {
    throw new ImportError('The file does not contain valid project information.');
  }
  const project = projectResult.data;
  const nodes: CanvasNode[] = [];
  const seenNodes = new Set<string>();
  rawNodes.forEach((raw, i) => {
    const r = nodeSchema.safeParse(raw);
    if (!r.success) {
      warnings.push(`Skipped node #${i + 1}: ${r.error.issues[0]?.message ?? 'invalid data'}.`);
      return;
    }
    if (seenNodes.has(r.data.id)) {
      warnings.push(`Skipped node #${i + 1}: duplicate identifier.`);
      return;
    }
    seenNodes.add(r.data.id);
    const node = r.data as CanvasNode;
    if (node.kind === 'task' && !node.task) {
      node.task = taskSchema.parse({});
    }
    nodes.push({ ...node, projectId: project.id });
  });
  const edges: CanvasEdge[] = [];
  const seenEdges = new Set<string>();
  const branchTargets = new Set<string>();
  rawEdges.forEach((raw, i) => {
    const r = edgeSchema.safeParse(raw);
    if (!r.success) {
      warnings.push(
        `Skipped connection #${i + 1}: ${r.error.issues[0]?.message ?? 'invalid data'}.`,
      );
      return;
    }
    const e = r.data as CanvasEdge;
    if (seenEdges.has(e.id)) {
      warnings.push(`Skipped connection #${i + 1}: duplicate identifier.`);
      return;
    }
    if (!seenNodes.has(e.source) || !seenNodes.has(e.target)) {
      warnings.push(`Skipped connection #${i + 1}: it refers to a node that does not exist.`);
      return;
    }
    if (e.kind === 'branch') {
      if (branchTargets.has(e.target)) {
        warnings.push(
          `Connection #${i + 1} gave a node a second parent; kept it as a plain connection.`,
        );
        e.kind = 'relation';
      } else branchTargets.add(e.target);
    }
    seenEdges.add(e.id);
    edges.push({ ...e, projectId: project.id });
  });
  return { doc: { project: project as ProjectDocument['project'], nodes, edges }, warnings };
}

/** Migrate older file versions forward. Unknown newer versions are rejected rather than guessed at. */
function migrateFile(raw: Record<string, unknown>): Record<string, unknown> {
  const version = typeof raw.schemaVersion === 'number' ? raw.schemaVersion : NaN;
  if (version > FILE_SCHEMA_VERSION) {
    throw new ImportError(
      `This file was created by a newer version of FoundyCanvas (format v${version}). Please update the app to open it.`,
    );
  }
  // v1 is the first released format — future migrations go here (e.g. if (version === 1) { …; raw.schemaVersion = 2 }).
  return raw;
}

export type ParsedImport =
  | { kind: 'project'; result: ParsedDocument }
  | { kind: 'backup'; results: ParsedDocument[]; folders: Folder[] };

export function parseImport(textContent: string): ParsedImport {
  let raw: unknown;
  try {
    raw = JSON.parse(textContent);
  } catch {
    throw new ImportError(
      'The file is not valid JSON. FoundyCanvas project files are JSON documents.',
    );
  }
  if (!raw || typeof raw !== 'object')
    throw new ImportError('The file is empty or not a FoundyCanvas project.');
  const obj = raw as Record<string, unknown>;

  if (obj.format === BACKUP_FORMAT) {
    const migrated = migrateFile(obj);
    const parsed = backupSchema.safeParse(migrated);
    if (!parsed.success) throw new ImportError('The backup file is damaged or incomplete.');
    const results = parsed.data.projects.map((p) => normaliseDocument(p.project, p.nodes, p.edges));
    const folders = parsed.data.folders
      .map((f) => folderSchema.safeParse(f))
      .filter((r) => r.success)
      .map((r) => r.data as Folder);
    return { kind: 'backup', results, folders };
  }

  if (obj.format === FILE_FORMAT) {
    const migrated = migrateFile(obj);
    const parsed = fileSchema.safeParse(migrated);
    if (!parsed.success) {
      throw new ImportError(
        `The project file is damaged: ${parsed.error.issues[0]?.message ?? 'unexpected structure'}.`,
      );
    }
    return {
      kind: 'project',
      result: normaliseDocument(parsed.data.project, parsed.data.nodes, parsed.data.edges),
    };
  }

  // Compatible plain JSON: { project, nodes, edges } without the format header.
  if ('project' in obj && Array.isArray(obj.nodes)) {
    return {
      kind: 'project',
      result: normaliseDocument(
        obj.project,
        obj.nodes as unknown[],
        (obj.edges as unknown[]) ?? [],
      ),
    };
  }
  throw new ImportError('This JSON file is not a FoundyCanvas project or backup.');
}

/**
 * Prepare a parsed document to be stored as a brand-new workspace:
 * every identifier is regenerated so importing the same file twice never collides.
 */
export function asNewWorkspace(doc: ProjectDocument, nameSuffix = ''): ProjectDocument {
  const projectId = newId();
  const { nodes, edges } = cloneSubgraph(doc.nodes, doc.edges, { projectId });
  const now = nowISO();
  return {
    project: {
      ...doc.project,
      id: projectId,
      name: `${doc.project.name}${nameSuffix}`,
      folderId: null,
      archived: false,
      createdAt: now,
      updatedAt: now,
      lastOpenedAt: null,
    },
    nodes,
    edges,
  };
}

/** Validate nodes/edges arriving from the clipboard with the same rules as file imports. */
export function sanitizeFragment(
  rawNodes: unknown,
  rawEdges: unknown,
): { nodes: CanvasNode[]; edges: CanvasEdge[] } {
  if (!Array.isArray(rawNodes)) return { nodes: [], edges: [] };
  const { doc } = normaliseDocument(
    { id: 'clipboard', name: 'clipboard' },
    rawNodes.slice(0, 2000),
    Array.isArray(rawEdges) ? rawEdges.slice(0, 5000) : [],
  );
  return { nodes: doc.nodes, edges: doc.edges };
}
