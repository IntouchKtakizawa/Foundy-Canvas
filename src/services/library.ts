import type { CustomTemplate, Folder, ID, Project, ProjectDocument } from '@/types/domain';
import { createFolder, createProject } from '@/domain/factories';
import { duplicateDocument } from '@/domain/subgraph';
import { nowISO } from '@/domain/time';
import * as repo from '@/storage/repository';
import type { ParsedImport } from './projectFile';
import { BUILT_IN_TEMPLATES } from '@/templates/builtins';
import { documentToTemplate, instantiateCustomTemplate, instantiateTemplate } from '@/templates/instantiate';
import { downloadText, readFileAsText, safeFilename } from '@/utilities/download';

/**
 * Project-level operations used by the dashboard, sidebar and command palette.
 * The open document itself is edited through the document store, not here.
 */

export async function createBlankProject(name = 'Untitled project', folderId: ID | null = null): Promise<Project> {
  const project = createProject({ name, folderId });
  await repo.saveDocument({ project, nodes: [], edges: [] });
  return project;
}

export async function createFromBuiltInTemplate(templateId: string, name?: string): Promise<Project> {
  const tpl = BUILT_IN_TEMPLATES.find((t) => t.id === templateId);
  if (!tpl) throw new Error('Template not found.');
  const doc = instantiateTemplate(tpl, name);
  await repo.saveDocument(doc);
  return doc.project;
}

export async function createFromCustomTemplate(template: CustomTemplate): Promise<Project> {
  const doc = instantiateCustomTemplate(template);
  await repo.saveDocument(doc);
  return doc.project;
}

/** Clearly labelled sample project. It can be deleted like any other project. */
export async function createSampleProject(): Promise<Project> {
  const tpl = BUILT_IN_TEMPLATES.find((t) => t.id === 'feature-planning')!;
  const doc = instantiateTemplate(tpl, 'Sample: plan a feature');
  doc.project.isSample = true;
  doc.project.description = 'Sample content to explore FoundyCanvas. Delete it whenever you like.';
  await repo.saveDocument(doc);
  return doc.project;
}

export async function saveAsTemplate(doc: ProjectDocument, name: string, description = ''): Promise<CustomTemplate> {
  const tpl = documentToTemplate(doc, name, description);
  await repo.putTemplate(tpl);
  return tpl;
}

export async function renameProject(id: ID, name: string): Promise<void> {
  await repo.updateProject(id, { name: name.trim().slice(0, 200) || 'Untitled project' });
}

export async function setFavorite(id: ID, favorite: boolean): Promise<void> {
  await repo.updateProject(id, { favorite }, false);
}

export async function setArchived(id: ID, archived: boolean): Promise<void> {
  await repo.updateProject(id, { archived });
}

export async function moveToFolder(id: ID, folderId: ID | null): Promise<void> {
  await repo.updateProject(id, { folderId }, false);
}

export async function markOpened(id: ID): Promise<void> {
  await repo.updateProject(id, { lastOpenedAt: nowISO() }, false);
}

export async function duplicateProject(id: ID): Promise<Project | null> {
  const doc = await repo.loadDocument(id);
  if (!doc) return null;
  const copy = duplicateDocument(doc);
  await repo.saveDocument(copy);
  return copy.project;
}

export const deleteProject = repo.deleteProject;

export async function createNewFolder(name: string): Promise<Folder> {
  const folder = createFolder(name.trim().slice(0, 100) || 'New folder');
  await repo.putFolder(folder);
  return folder;
}

export async function renameFolder(folder: Folder, name: string): Promise<void> {
  await repo.putFolder({ ...folder, name: name.trim().slice(0, 100) || folder.name });
}

export async function toggleFolder(folder: Folder): Promise<void> {
  await repo.putFolder({ ...folder, collapsed: !folder.collapsed });
}

export const deleteFolder = repo.deleteFolder;

export interface ImportOutcome {
  projects: Project[];
  warnings: string[];
}

/**
 * Import a .foundycanvas / .json project, a full backup, or a Markdown outline.
 * Imports always create new workspaces with fresh identifiers; nothing existing is overwritten.
 */
export async function importFromFile(file: File): Promise<ImportOutcome> {
  if (file.size > 50 * 1024 * 1024) throw new Error('This file is larger than 50 MB and cannot be imported.');
  const text = await readFileAsText(file);
  const [{ asNewWorkspace, parseImport }, { markdownToDocument }] = await Promise.all([
    import('./projectFile'),
    import('./textFormats'),
  ]);
  if (/\.(md|markdown|txt)$/i.test(file.name)) {
    const doc = markdownToDocument(text, file.name.replace(/\.[^.]+$/, ''));
    if (!doc.nodes.length) throw new Error('No headings or bullet points were found in this Markdown file.');
    await repo.saveDocument(doc);
    return { projects: [doc.project], warnings: [] };
  }
  const parsed: ParsedImport = parseImport(text);
  const results = parsed.kind === 'project' ? [parsed.result] : parsed.results;
  const projects: Project[] = [];
  const warnings: string[] = [];
  const folderMap = new Map<ID, ID>();
  if (parsed.kind === 'backup') {
    for (const f of parsed.folders) {
      const folder = await createNewFolder(f.name);
      folderMap.set(f.id, folder.id);
    }
  }
  for (const r of results) {
    const fresh = asNewWorkspace(r.doc, parsed.kind === 'project' ? ' (imported)' : '');
    if (parsed.kind === 'backup') {
      fresh.project.folderId = r.doc.project.folderId ? folderMap.get(r.doc.project.folderId) ?? null : null;
      fresh.project.archived = r.doc.project.archived;
    }
    await repo.saveDocument(fresh);
    projects.push(fresh.project);
    warnings.push(...r.warnings);
  }
  return { projects, warnings };
}

export async function exportBackup(): Promise<number> {
  const [docs, folders, { serializeBackup }] = await Promise.all([repo.allDocuments(), repo.listFolders(), import('./projectFile')]);
  const date = new Date().toISOString().slice(0, 10);
  downloadText(serializeBackup(docs, folders), `foundycanvas-backup-${date}.json`);
  return docs.length;
}

export function projectFilename(name: string, ext: string): string {
  return `${safeFilename(name)}${ext}`;
}

export { createProject };
