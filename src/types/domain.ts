/**
 * FoundyCanvas domain model.
 *
 * Every view (canvas, Kanban, list, outline) reads from and writes to these
 * same records. A "task" is not a separate entity — it is a canvas node whose
 * `kind` is `task`, so there is exactly one copy of every task.
 */

export type ID = string;
export type ISODateString = string; // full ISO timestamp, e.g. 2026-11-30T07:00:00.000Z
export type ISODay = string; // calendar day, e.g. 2026-11-30

export const NODE_KINDS = ['idea', 'task', 'sticky', 'text'] as const;
export type NodeKind = (typeof NODE_KINDS)[number];

export const TASK_STATUSES = [
  'backlog',
  'todo',
  'in_progress',
  'in_review',
  'completed',
  'blocked',
] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_PRIORITIES = ['none', 'low', 'medium', 'high', 'urgent'] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const NODE_COLORS = [
  'neutral',
  'orange',
  'amber',
  'lime',
  'green',
  'teal',
  'sky',
  'blue',
  'violet',
  'pink',
  'rose',
] as const;
export type NodeColor = (typeof NODE_COLORS)[number];

export const NODE_ICONS = [
  'none',
  'lightbulb',
  'target',
  'flag',
  'star',
  'rocket',
  'book',
  'code',
  'users',
  'heart',
  'alert',
  'question',
  'calendar',
  'music',
  'film',
  'globe',
] as const;
export type NodeIcon = (typeof NODE_ICONS)[number];

export interface Subtask {
  id: ID;
  title: string;
  done: boolean;
}

/** Fields that only exist while a node is a task. Kept when converting back to an idea so nothing is lost. */
export interface TaskFields {
  status: TaskStatus;
  priority: TaskPriority;
  startDate: ISODay | null;
  dueDate: ISODay | null;
  /** Manual progress 0–100. Ignored when subtasks exist (progress is then derived). */
  progress: number;
  subtasks: Subtask[];
  completedAt: ISODateString | null;
  /** Ordering key inside a Kanban column. Lower first. */
  boardOrder: number;
}

export interface CanvasNode {
  id: ID;
  projectId: ID;
  kind: NodeKind;
  position: { x: number; y: number };
  /** Explicit size set by resizing. `null` lets the node size to its content. */
  width: number | null;
  height: number | null;
  title: string;
  description: string;
  color: NodeColor;
  icon: NodeIcon;
  tags: string[];
  /** Mind-map branch collapsed: descendants (via branch edges) are hidden. */
  collapsed: boolean;
  task: TaskFields | null;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export const EDGE_KINDS = ['branch', 'relation'] as const;
/** `branch` edges form the mind-map hierarchy (source = parent). `relation` edges are free connections. */
export type EdgeKind = (typeof EDGE_KINDS)[number];

export const RELATIONSHIPS = [
  'related',
  'depends_on',
  'leads_to',
  'part_of',
  'blocks',
  'references',
  'custom',
] as const;
export type Relationship = (typeof RELATIONSHIPS)[number];

export const EDGE_SHAPES = ['curved', 'straight', 'orthogonal'] as const;
export type EdgeShape = (typeof EDGE_SHAPES)[number];

export const EDGE_DIRECTIONS = ['none', 'forward', 'both'] as const;
export type EdgeDirection = (typeof EDGE_DIRECTIONS)[number];

export interface CanvasEdge {
  id: ID;
  projectId: ID;
  kind: EdgeKind;
  source: ID;
  target: ID;
  sourceHandle: string | null;
  targetHandle: string | null;
  relationship: Relationship;
  label: string;
  shape: EdgeShape;
  direction: EdgeDirection;
  dashed: boolean;
  color: NodeColor;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export const VIEW_KINDS = ['canvas', 'kanban', 'list'] as const;
export type ViewKind = (typeof VIEW_KINDS)[number];

export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

export type TaskSortKey = 'manual' | 'priority' | 'dueDate' | 'title' | 'status' | 'progress';

export interface TaskViewPrefs {
  sort: TaskSortKey;
  sortDir: 'asc' | 'desc';
  query: string;
  priority: TaskPriority | 'all';
  tag: string | 'all';
  showCompleted: boolean;
}

export interface ProjectViewState {
  activeView: ViewKind;
  viewport: Viewport | null;
  kanban: TaskViewPrefs;
  list: TaskViewPrefs;
}

export interface Project {
  id: ID;
  name: string;
  description: string;
  folderId: ID | null;
  favorite: boolean;
  archived: boolean;
  /** Sample content created by the app. Shown with a "Sample" label and removable like any project. */
  isSample: boolean;
  view: ProjectViewState;
  createdAt: ISODateString;
  updatedAt: ISODateString;
  lastOpenedAt: ISODateString | null;
}

export interface Folder {
  id: ID;
  name: string;
  collapsed: boolean;
  createdAt: ISODateString;
}

/** A complete, self-contained project document: what gets exported, imported, templated or duplicated. */
export interface ProjectDocument {
  project: Project;
  nodes: CanvasNode[];
  edges: CanvasEdge[];
}

export interface CustomTemplate {
  id: ID;
  name: string;
  description: string;
  category: 'custom';
  nodes: CanvasNode[];
  edges: CanvasEdge[];
  createdAt: ISODateString;
}
