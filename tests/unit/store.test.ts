import { beforeEach, describe, expect, it } from 'vitest';
import { createNode, createProject } from '@/domain/factories';
import { useDocument } from '@/stores/documentStore';
import { buildForest } from '@/domain/tree';

const store = () => useDocument.getState();

beforeEach(() => {
  const project = createProject({ name: 'Test' });
  const root = createNode(project.id, 'idea', { title: 'Central idea' });
  store().load({ project, nodes: [root], edges: [] });
});

const rootId = () => Object.keys(store().nodes)[0]!;

describe('document store', () => {
  it('creates children and siblings connected by branch edges', () => {
    const child = store().addChild(rootId())!;
    const sibling = store().addSibling(child)!;
    const forest = buildForest(Object.values(store().edges), store().nodes);
    expect(forest.parentOf.get(child)).toBe(rootId());
    expect(forest.parentOf.get(sibling)).toBe(rootId());
    expect(store().nodes[sibling]!.position.y).toBeGreaterThan(store().nodes[child]!.position.y);
    expect(store().editingNodeId).toBe(sibling);
  });

  it('undoes and redoes task completion', () => {
    const id = rootId();
    store().convertNodesToTasks([id]);
    expect(store().nodes[id]!.kind).toBe('task');
    store().toggleTaskComplete(id);
    expect(store().nodes[id]!.task!.status).toBe('completed');
    store().undo();
    expect(store().nodes[id]!.task!.status).toBe('todo');
    store().redo();
    expect(store().nodes[id]!.task!.status).toBe('completed');
    store().undo();
    store().undo();
    expect(store().nodes[id]!.kind).toBe('idea');
  });

  it('coalesces rapid edits to the same field into one history entry', () => {
    const id = rootId();
    const before = store().past.length;
    store().updateNode(id, { title: 'C' }, 'title');
    store().updateNode(id, { title: 'Ce' }, 'title');
    store().updateNode(id, { title: 'Cen' }, 'title');
    expect(store().past.length).toBe(before + 1);
    store().undo();
    expect(store().nodes[id]!.title).toBe('Central idea');
  });

  it('deletes nodes together with their connections, undoably', () => {
    const child = store().addChild(rootId())!;
    expect(Object.keys(store().edges)).toHaveLength(1);
    store().deleteElements([child], []);
    expect(store().nodes[child]).toBeUndefined();
    expect(Object.keys(store().edges)).toHaveLength(0);
    store().undo();
    expect(store().nodes[child]).toBeDefined();
    expect(Object.keys(store().edges)).toHaveLength(1);
  });

  it('rejects self-connections, duplicates and circular dependencies', () => {
    const a = rootId();
    const b = store().addNode('task', { x: 300, y: 0 });
    store().convertNodesToTasks([a]);
    expect(store().connect({ source: a, target: a }).ok).toBe(false);
    expect(store().connect({ source: a, target: b, relationship: 'depends_on' }).ok).toBe(true);
    expect(store().connect({ source: b, target: a }).ok).toBe(false);
    const c = store().addNode('task', { x: 600, y: 0 });
    expect(store().connect({ source: b, target: c, relationship: 'depends_on' }).ok).toBe(true);
    // c -> a would close the loop a -> b -> c -> a
    expect(store().connect({ source: c, target: a, relationship: 'depends_on' }).ok).toBe(false);
  });

  it('moves a task between statuses and records the change in history', () => {
    const id = store().createTaskQuick('Ship it', 'todo');
    store().setTaskStatus(id, 'in_progress', 5);
    expect(store().nodes[id]!.task).toMatchObject({ status: 'in_progress', boardOrder: 5 });
    store().undo();
    expect(store().nodes[id]!.task!.status).toBe('todo');
  });

  it('auto layout is a single undoable step', () => {
    const c1 = store().addChild(rootId())!;
    store().addChild(rootId());
    store().setPositions({ [c1]: { x: 5000, y: 5000 } });
    const pastBefore = store().past.length;
    expect(store().autoLayout('horizontal')).toBe(2);
    expect(store().past.length).toBe(pastBefore + 1);
    expect(store().nodes[c1]!.position.x).toBeLessThan(5000);
    store().undo();
    expect(store().nodes[c1]!.position).toEqual({ x: 5000, y: 5000 });
  });

  it('duplicates selected nodes with fresh ids and internal edges', () => {
    const child = store().addChild(rootId())!;
    const ids = store().duplicate([rootId(), child]);
    expect(ids).toHaveLength(2);
    expect(ids).not.toContain(child);
    expect(Object.keys(store().edges)).toHaveLength(2);
  });

  it('collapses a branch and expands it when a child is added', () => {
    const id = rootId();
    store().addChild(id);
    store().toggleCollapse(id);
    expect(store().nodes[id]!.collapsed).toBe(true);
    store().addChild(id);
    expect(store().nodes[id]!.collapsed).toBe(false);
  });

  it('changing colour of several nodes keeps positions moved since the panel rendered', () => {
    const a = rootId();
    const b = store().addNode('idea', { x: 300, y: 0 });
    store().checkpoint('Move');
    store().setPositions({ [a]: { x: 999, y: 999 }, [b]: { x: 500, y: 500 } });
    store().setNodesColor([a, b], 'blue');
    expect(store().nodes[a]).toMatchObject({ color: 'blue', position: { x: 999, y: 999 } });
    expect(store().nodes[b]).toMatchObject({ color: 'blue', position: { x: 500, y: 500 } });
  });

  it('drops a drag checkpoint when nothing actually moved', () => {
    const before = store().past.length;
    store().checkpoint('Move');
    store().discardEmptyCheckpoint();
    expect(store().past.length).toBe(before);
    store().checkpoint('Move');
    store().setPositions({ [rootId()]: { x: 10, y: 10 } });
    store().discardEmptyCheckpoint();
    expect(store().past.length).toBe(before + 1);
  });
});
