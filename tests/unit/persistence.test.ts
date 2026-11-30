import { beforeEach, describe, expect, it } from 'vitest';
import { FoundyDB, setDatabase } from '@/storage/db';
import { allDocuments, deleteProject, loadDocument, saveDocument } from '@/storage/repository';
import { autosaver } from '@/storage/autosave';
import { useDocument } from '@/stores/documentStore';
import { createEdge, createNode, createProject } from '@/domain/factories';
import {
  asNewWorkspace,
  parseImport,
  serializeBackup,
  serializeDocument,
  ImportError,
} from '@/services/projectFile';
import {
  documentToMarkdown,
  markdownToDocument,
  tasksToCsv,
  csvCell,
} from '@/services/textFormats';

let dbCounter = 0;
beforeEach(() => {
  setDatabase(new FoundyDB(`test-${++dbCounter}`));
});

function sampleDoc() {
  const project = createProject({ name: 'Roadmap' });
  const root = createNode(project.id, 'idea', { title: 'Launch' });
  const t = createNode(project.id, 'task', { title: 'Write copy', position: { x: 250, y: 0 } });
  const edge = createEdge(project.id, root.id, t.id, { kind: 'branch' });
  return { project, nodes: [root, t], edges: [edge] };
}

describe('repository', () => {
  it('round-trips a document and deletes it with its content', async () => {
    const doc = sampleDoc();
    await saveDocument(doc);
    const loaded = await loadDocument(doc.project.id);
    expect(loaded?.nodes).toHaveLength(2);
    expect(loaded?.edges).toHaveLength(1);
    await deleteProject(doc.project.id);
    expect(await loadDocument(doc.project.id)).toBeNull();
    expect(await allDocuments()).toHaveLength(0);
  });
});

describe('autosave', () => {
  it('persists edits, deletions and undo by diffing against the last save', async () => {
    const doc = sampleDoc();
    await saveDocument(doc);
    useDocument.getState().load(doc);
    autosaver.start();
    autosaver.track();

    const id = doc.nodes[0]!.id;
    useDocument.getState().updateNode(id, { title: 'Launch v2' });
    useDocument.getState().deleteElements([doc.nodes[1]!.id], []);
    await autosaver.flush();
    let stored = await loadDocument(doc.project.id);
    expect(stored?.nodes.map((n) => n.title)).toEqual(['Launch v2']);
    expect(stored?.edges).toHaveLength(0);

    useDocument.getState().undo(); // restores the deleted task + edge
    await autosaver.flush();
    stored = await loadDocument(doc.project.id);
    expect(stored?.nodes).toHaveLength(2);
    expect(stored?.edges).toHaveLength(1);
    autosaver.untrack();
    autosaver.stop();
  });
});

describe('project files', () => {
  it('exports and re-imports as a separate workspace with new ids', () => {
    const doc = sampleDoc();
    const parsed = parseImport(serializeDocument(doc, '0.1.0'));
    expect(parsed.kind).toBe('project');
    if (parsed.kind !== 'project') return;
    expect(parsed.result.warnings).toEqual([]);
    const copy = asNewWorkspace(parsed.result.doc);
    expect(copy.project.id).not.toBe(doc.project.id);
    expect(copy.nodes.map((n) => n.id)).not.toContain(doc.nodes[0]!.id);
    expect(copy.edges[0]!.source).toBe(copy.nodes[0]!.id);
    expect(copy.nodes.every((n) => n.projectId === copy.project.id)).toBe(true);
  });

  it('rejects malformed and future-version files with clear errors', () => {
    expect(() => parseImport('not json')).toThrow(ImportError);
    expect(() => parseImport('{"hello":1}')).toThrow(/not a FoundyCanvas/);
    expect(() =>
      parseImport(
        JSON.stringify({ format: 'foundycanvas', schemaVersion: 99, project: {}, nodes: [] }),
      ),
    ).toThrow(/newer version/);
  });

  it('drops invalid records with warnings instead of failing the whole import', () => {
    const doc = sampleDoc();
    const raw = JSON.parse(serializeDocument(doc, '0.1.0'));
    raw.nodes.push({ id: 'broken', kind: 'spaceship' });
    raw.edges.push({ id: 'dangling', source: doc.nodes[0]!.id, target: 'missing' });
    raw.nodes[0].task = { status: 'nonsense', dueDate: '2026-13-45' };
    const parsed = parseImport(JSON.stringify(raw));
    if (parsed.kind !== 'project') throw new Error('expected project');
    expect(parsed.result.doc.nodes).toHaveLength(2);
    expect(parsed.result.doc.edges).toHaveLength(1);
    expect(parsed.result.warnings).toHaveLength(2);
    expect(parsed.result.doc.nodes[0]!.task).toMatchObject({ status: 'todo', dueDate: null });
  });

  it('round-trips a full backup', () => {
    const text = serializeBackup(
      [sampleDoc(), sampleDoc()],
      [{ id: 'f', name: 'School', collapsed: false, createdAt: '' }],
    );
    const parsed = parseImport(text);
    expect(parsed.kind).toBe('backup');
    if (parsed.kind === 'backup') {
      expect(parsed.results).toHaveLength(2);
      expect(parsed.folders[0]!.name).toBe('School');
    }
  });
});

describe('text formats', () => {
  it('exports Markdown outlines and imports them back as a mind map', () => {
    const md = documentToMarkdown(sampleDoc());
    expect(md).toContain('# Roadmap');
    expect(md).toContain('- Launch');
    expect(md).toContain('  - [ ] Write copy');

    const doc = markdownToDocument(
      '# Trip\n- Book flights\n  - [x] Compare prices\n- Pack\n## Budget\n- Food',
    );
    expect(doc.project.name).toBe('Trip');
    const byTitle = Object.fromEntries(doc.nodes.map((n) => [n.title, n]));
    expect(byTitle['Compare prices']!.task?.status).toBe('completed');
    const parentOf = (title: string) => {
      const e = doc.edges.find((edge) => edge.target === byTitle[title]!.id);
      return doc.nodes.find((n) => n.id === e?.source)?.title;
    };
    expect(parentOf('Compare prices')).toBe('Book flights');
    expect(parentOf('Pack')).toBe('Trip');
    // A heading after bullets attaches to the enclosing heading, not the last bullet.
    expect(parentOf('Budget')).toBe('Trip');
    expect(parentOf('Food')).toBe('Budget');
  });

  it('exports tasks to CSV with escaping and formula protection', () => {
    expect(csvCell('=SUM(A1)')).toBe("'=SUM(A1)");
    expect(csvCell('a, "b"')).toBe('"a, ""b"""');
    const csv = tasksToCsv(sampleDoc().nodes);
    expect(csv.split('\r\n')).toHaveLength(2);
    expect(csv).toContain('Write copy,To do');
  });
});
