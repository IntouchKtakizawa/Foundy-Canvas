import Dexie, { type EntityTable } from 'dexie';
import type { CanvasEdge, CanvasNode, CustomTemplate, Folder, Project } from '@/types/domain';

export interface SettingRecord {
  key: string;
  value: unknown;
}

/**
 * Local-first storage. Everything lives in the browser's IndexedDB under the
 * "foundycanvas" database. Schema changes MUST add a new `version()` block with an
 * `upgrade()` migration — never edit an existing version.
 */
export class FoundyDB extends Dexie {
  projects!: EntityTable<Project, 'id'>;
  nodes!: EntityTable<CanvasNode, 'id'>;
  edges!: EntityTable<CanvasEdge, 'id'>;
  folders!: EntityTable<Folder, 'id'>;
  templates!: EntityTable<CustomTemplate, 'id'>;
  settings!: EntityTable<SettingRecord, 'key'>;

  constructor(name = 'foundycanvas') {
    super(name);
    this.version(1).stores({
      projects: 'id, updatedAt, lastOpenedAt, folderId',
      nodes: 'id, projectId, kind',
      edges: 'id, projectId',
      folders: 'id',
      templates: 'id, createdAt',
      settings: 'key',
    });
  }
}

export let db = new FoundyDB();

/** Test hook: point the app at a fresh database. */
export function setDatabase(instance: FoundyDB) {
  db = instance;
}

export function describeStorageError(error: unknown): string {
  const name = (error as { name?: string })?.name ?? '';
  const inner = (error as { inner?: { name?: string } })?.inner?.name ?? '';
  if (name === 'QuotaExceededError' || inner === 'QuotaExceededError') {
    return 'Browser storage is full. Export a backup, then free space by deleting unused projects or site data.';
  }
  if (name === 'InvalidStateError' || name === 'MissingAPIError' || name === 'OpenFailedError') {
    return 'This browser blocked local storage (private browsing can do this). Changes cannot be saved.';
  }
  if (name === 'VersionError') {
    return 'Your data was saved by a newer version of FoundyCanvas. Reload to update the app.';
  }
  return error instanceof Error ? error.message : 'Unknown storage error.';
}
