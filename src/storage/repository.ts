import type {
  CanvasEdge,
  CanvasNode,
  CustomTemplate,
  Folder,
  ID,
  Project,
  ProjectDocument,
} from '@/types/domain';
import { nowISO } from '@/domain/time';
import { db } from './db';

/**
 * All IndexedDB access goes through this module so the rest of the app never
 * touches Dexie directly. That boundary is also where a future sync layer would plug in.
 */

export async function listProjects(): Promise<Project[]> {
  return db.projects.toArray();
}

export async function getProject(id: ID): Promise<Project | undefined> {
  return db.projects.get(id);
}

export async function loadDocument(projectId: ID): Promise<ProjectDocument | null> {
  return db.transaction('r', db.projects, db.nodes, db.edges, async () => {
    const project = await db.projects.get(projectId);
    if (!project) return null;
    const [nodes, edges] = await Promise.all([
      db.nodes.where('projectId').equals(projectId).toArray(),
      db.edges.where('projectId').equals(projectId).toArray(),
    ]);
    return { project, nodes, edges };
  });
}

export async function saveDocument(doc: ProjectDocument): Promise<void> {
  await db.transaction('rw', db.projects, db.nodes, db.edges, async () => {
    await db.projects.put(doc.project);
    await db.nodes.bulkPut(doc.nodes);
    await db.edges.bulkPut(doc.edges);
  });
}

export interface DocumentChanges {
  project?: Project;
  putNodes: CanvasNode[];
  deleteNodes: ID[];
  putEdges: CanvasEdge[];
  deleteEdges: ID[];
}

/** Apply an incremental change set atomically: either everything is written or nothing is. */
export async function applyChanges(changes: DocumentChanges): Promise<void> {
  await db.transaction('rw', db.projects, db.nodes, db.edges, async () => {
    if (changes.project) await db.projects.put(changes.project);
    if (changes.putNodes.length) await db.nodes.bulkPut(changes.putNodes);
    if (changes.deleteNodes.length) await db.nodes.bulkDelete(changes.deleteNodes);
    if (changes.putEdges.length) await db.edges.bulkPut(changes.putEdges);
    if (changes.deleteEdges.length) await db.edges.bulkDelete(changes.deleteEdges);
  });
}

export async function updateProject(id: ID, patch: Partial<Project>, touch = true): Promise<void> {
  await db.projects.update(id, touch ? { ...patch, updatedAt: nowISO() } : patch);
}

export async function deleteProject(id: ID): Promise<void> {
  await db.transaction('rw', db.projects, db.nodes, db.edges, async () => {
    await db.nodes.where('projectId').equals(id).delete();
    await db.edges.where('projectId').equals(id).delete();
    await db.projects.delete(id);
  });
}

export async function allDocuments(): Promise<ProjectDocument[]> {
  return db.transaction('r', db.projects, db.nodes, db.edges, async () => {
    const [projects, nodes, edges] = await Promise.all([
      db.projects.toArray(),
      db.nodes.toArray(),
      db.edges.toArray(),
    ]);
    const byProject = new Map<ID, ProjectDocument>();
    for (const p of projects) byProject.set(p.id, { project: p, nodes: [], edges: [] });
    for (const n of nodes) byProject.get(n.projectId)?.nodes.push(n);
    for (const e of edges) byProject.get(e.projectId)?.edges.push(e);
    return [...byProject.values()];
  });
}

/** Lightweight per-project data for dashboard cards (thumbnails, progress, deadlines). */
export async function allNodes(): Promise<CanvasNode[]> {
  return db.nodes.toArray();
}

export async function listFolders(): Promise<Folder[]> {
  return db.folders.toArray();
}

export async function putFolder(folder: Folder): Promise<void> {
  await db.folders.put(folder);
}

export async function deleteFolder(id: ID): Promise<void> {
  await db.transaction('rw', db.folders, db.projects, async () => {
    // Projects in the folder are kept and moved back to the top level.
    await db.projects.where('folderId').equals(id).modify({ folderId: null });
    await db.folders.delete(id);
  });
}

export async function listTemplates(): Promise<CustomTemplate[]> {
  return db.templates.orderBy('createdAt').reverse().toArray();
}

export async function putTemplate(t: CustomTemplate): Promise<void> {
  await db.templates.put(t);
}

export async function deleteTemplate(id: ID): Promise<void> {
  await db.templates.delete(id);
}

export async function getSetting<T>(key: string): Promise<T | undefined> {
  const rec = await db.settings.get(key);
  return rec?.value as T | undefined;
}

export async function putSetting(key: string, value: unknown): Promise<void> {
  await db.settings.put({ key, value });
}

export async function clearAllData(): Promise<void> {
  await db.transaction(
    'rw',
    [db.projects, db.nodes, db.edges, db.folders, db.templates, db.settings],
    async () => {
      await Promise.all([
        db.projects.clear(),
        db.nodes.clear(),
        db.edges.clear(),
        db.folders.clear(),
        db.templates.clear(),
        db.settings.clear(),
      ]);
    },
  );
}

export interface StorageInfo {
  usage: number | null;
  quota: number | null;
  persisted: boolean | null;
  projects: number;
  nodes: number;
}

export async function storageInfo(): Promise<StorageInfo> {
  let usage: number | null = null;
  let quota: number | null = null;
  let persisted: boolean | null = null;
  try {
    if (navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      usage = est.usage ?? null;
      quota = est.quota ?? null;
    }
    if (navigator.storage?.persisted) persisted = await navigator.storage.persisted();
  } catch {
    /* estimates are optional */
  }
  const [projects, nodes] = await Promise.all([db.projects.count(), db.nodes.count()]);
  return { usage, quota, persisted, projects, nodes };
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}
