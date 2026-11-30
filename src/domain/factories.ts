import type {
  CanvasEdge,
  CanvasNode,
  Folder,
  ID,
  NodeKind,
  Project,
  ProjectViewState,
  TaskFields,
  TaskPriority,
  TaskStatus,
  TaskViewPrefs,
} from '@/types/domain';
import { nowISO } from './time';

export function newId(): ID {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // Fallback for very old runtimes; still collision-resistant enough for local data.
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export const defaultTaskViewPrefs = (): TaskViewPrefs => ({
  sort: 'manual',
  sortDir: 'asc',
  query: '',
  priority: 'all',
  tag: 'all',
  showCompleted: true,
});

export const defaultViewState = (): ProjectViewState => ({
  activeView: 'canvas',
  viewport: null,
  kanban: defaultTaskViewPrefs(),
  list: { ...defaultTaskViewPrefs(), sort: 'dueDate' },
});

export function createProject(partial: Partial<Project> = {}): Project {
  const now = nowISO();
  return {
    id: newId(),
    name: 'Untitled project',
    description: '',
    folderId: null,
    favorite: false,
    archived: false,
    isSample: false,
    view: defaultViewState(),
    createdAt: now,
    updatedAt: now,
    lastOpenedAt: null,
    ...partial,
  };
}

export function createFolder(name: string): Folder {
  return { id: newId(), name, collapsed: false, createdAt: nowISO() };
}

export function defaultTaskFields(
  overrides: Partial<TaskFields> & { status?: TaskStatus; priority?: TaskPriority } = {},
): TaskFields {
  const status = overrides.status ?? 'todo';
  return {
    status,
    priority: 'none',
    startDate: null,
    dueDate: null,
    progress: 0,
    subtasks: [],
    completedAt: status === 'completed' ? nowISO() : null,
    boardOrder: Date.now(),
    ...overrides,
  };
}

const DEFAULT_TITLES: Record<NodeKind, string> = {
  idea: '',
  task: '',
  sticky: '',
  text: '',
};

export function createNode(
  projectId: ID,
  kind: NodeKind,
  partial: Partial<Omit<CanvasNode, 'id' | 'projectId' | 'kind'>> = {},
): CanvasNode {
  const now = nowISO();
  return {
    id: newId(),
    projectId,
    kind,
    position: { x: 0, y: 0 },
    width: kind === 'sticky' ? 200 : null,
    height: kind === 'sticky' ? 160 : null,
    title: DEFAULT_TITLES[kind],
    description: '',
    color: kind === 'sticky' ? 'amber' : 'neutral',
    icon: 'none',
    tags: [],
    collapsed: false,
    task: kind === 'task' ? defaultTaskFields() : null,
    createdAt: now,
    updatedAt: now,
    ...partial,
  };
}

export function createEdge(
  projectId: ID,
  source: ID,
  target: ID,
  partial: Partial<Omit<CanvasEdge, 'id' | 'projectId' | 'source' | 'target'>> = {},
): CanvasEdge {
  const now = nowISO();
  return {
    id: newId(),
    projectId,
    kind: 'relation',
    source,
    target,
    sourceHandle: null,
    targetHandle: null,
    relationship: 'related',
    label: '',
    shape: 'curved',
    direction: 'forward',
    dashed: false,
    color: 'neutral',
    createdAt: now,
    updatedAt: now,
    ...partial,
  };
}

/** Default rendered size used for layout before React Flow has measured a node. */
export function estimatedSize(node: Pick<CanvasNode, 'kind' | 'width' | 'height'>): {
  width: number;
  height: number;
} {
  if (node.width && node.height) return { width: node.width, height: node.height };
  switch (node.kind) {
    case 'task':
      return { width: 240, height: 84 };
    case 'sticky':
      return { width: 200, height: 160 };
    case 'text':
      return { width: 160, height: 32 };
    default:
      return { width: 180, height: 44 };
  }
}
