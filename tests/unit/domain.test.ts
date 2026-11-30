import { describe, expect, it } from 'vitest';
import { createEdge, createNode, defaultTaskFields } from '@/domain/factories';
import {
  computeStats,
  convertToIdea,
  convertToTask,
  filterTasks,
  isOverdue,
  parseTags,
  sortTasks,
  taskProgress,
  toggleCompletion,
  withStatus,
  type TaskNode,
} from '@/domain/tasks';
import {
  buildForest,
  descendantsOf,
  hiddenByCollapse,
  outline,
  wouldCreateBranchCycle,
} from '@/domain/tree';
import { layoutTrees } from '@/domain/layout';
import { edgeCreatesCycle, prerequisitesMap, unresolvedPrerequisites } from '@/domain/dependencies';
import { fuzzyMatch, highlightSegments } from '@/domain/fuzzy';
import { cloneSubgraph } from '@/domain/subgraph';
import { addDays, daysBetween, describeDue, isValidISODay, todayISODay } from '@/domain/time';

const P = 'project-1';

function task(title: string, overrides: Partial<TaskNode['task']> = {}): TaskNode {
  return createNode(P, 'task', { title, task: defaultTaskFields(overrides) }) as TaskNode;
}

describe('tasks', () => {
  it('derives progress from subtasks, manual value, or completion', () => {
    const t = defaultTaskFields({ progress: 30 });
    expect(taskProgress(t)).toBe(30);
    const withSubs = {
      ...t,
      subtasks: [
        { id: 'a', title: 'a', done: true },
        { id: 'b', title: 'b', done: false },
        { id: 'c', title: 'c', done: false },
      ],
    };
    expect(taskProgress(withSubs)).toBe(33);
    expect(taskProgress(withStatus(withSubs, 'completed'))).toBe(100);
  });

  it('keeps completedAt consistent with status', () => {
    const t = defaultTaskFields();
    const done = toggleCompletion(t);
    expect(done.status).toBe('completed');
    expect(done.completedAt).not.toBeNull();
    const undone = toggleCompletion(done);
    expect(undone.status).toBe('todo');
    expect(undone.completedAt).toBeNull();
  });

  it('converts an idea to a task and back without losing data', () => {
    const idea = createNode(P, 'idea', { title: 'Write intro', tags: ['essay'], color: 'blue' });
    const asTask = convertToTask(idea, { priority: 'high' });
    expect(asTask.kind).toBe('task');
    expect(asTask.task?.priority).toBe('high');
    expect(asTask.tags).toEqual(['essay']);
    expect(asTask.color).toBe('blue');
    const modified = { ...asTask, task: { ...asTask.task!, dueDate: '2030-01-01' } };
    const back = convertToIdea(modified);
    expect(back.kind).toBe('idea');
    // Task fields survive a round trip.
    expect(convertToTask(back).task?.dueDate).toBe('2030-01-01');
  });

  it('flags overdue tasks only when incomplete', () => {
    const today = '2026-11-30';
    expect(isOverdue(defaultTaskFields({ dueDate: '2026-11-29' }), today)).toBe(true);
    expect(isOverdue(defaultTaskFields({ dueDate: '2026-11-30' }), today)).toBe(false);
    expect(
      isOverdue(defaultTaskFields({ dueDate: '2026-11-29', status: 'completed' }), today),
    ).toBe(false);
  });

  it('computes project stats and reports null completion with no tasks', () => {
    expect(computeStats([createNode(P, 'idea')]).completionPercent).toBeNull();
    const nodes = [
      task('a', { status: 'completed' }),
      task('b'),
      task('c', { priority: 'high' }),
      createNode(P, 'idea'),
    ];
    const stats = computeStats(nodes);
    expect(stats.totalTasks).toBe(3);
    expect(stats.completedTasks).toBe(1);
    expect(stats.completionPercent).toBe(33);
    expect(stats.byPriority.high).toBe(1);
    expect(stats.ideaCount).toBe(1);
  });

  it('sorts by priority and keeps undated tasks last when sorting by due date', () => {
    const a = task('a', { priority: 'low', dueDate: null, boardOrder: 1 });
    const b = task('b', { priority: 'urgent', dueDate: '2026-12-05', boardOrder: 2 });
    const c = task('c', { priority: 'medium', dueDate: '2026-12-01', boardOrder: 3 });
    expect(sortTasks([a, b, c], 'priority', 'desc').map((t) => t.title)).toEqual(['b', 'c', 'a']);
    expect(sortTasks([a, b, c], 'dueDate', 'asc').map((t) => t.title)).toEqual(['c', 'b', 'a']);
    expect(sortTasks([a, b, c], 'dueDate', 'desc').map((t) => t.title)).toEqual(['b', 'c', 'a']);
  });

  it('filters by query, priority, tag and completion', () => {
    const a = { ...task('Design login', { priority: 'high' }), tags: ['ui'] };
    const b = task('Write docs', { status: 'completed' });
    const base = { query: '', priority: 'all' as const, tag: 'all', showCompleted: true };
    expect(filterTasks([a, b], { ...base, query: 'login' })).toHaveLength(1);
    expect(filterTasks([a, b], { ...base, showCompleted: false })).toEqual([a]);
    expect(filterTasks([a, b], { ...base, tag: 'ui' })).toEqual([a]);
    expect(filterTasks([a, b], { ...base, priority: 'low' })).toEqual([]);
  });

  it('parses and de-duplicates tags', () => {
    expect(parseTags(' #ui, design ,ui,,  a  b ')).toEqual(['ui', 'design', 'a b']);
  });
});

describe('mind-map tree', () => {
  const root = createNode(P, 'idea', { title: 'root', position: { x: 0, y: 0 } });
  const a = createNode(P, 'idea', { title: 'a', position: { x: 200, y: 50 } });
  const b = createNode(P, 'idea', { title: 'b', position: { x: 200, y: -50 } });
  const a1 = createNode(P, 'idea', { title: 'a1', position: { x: 400, y: 50 } });
  const nodes = Object.fromEntries([root, a, b, a1].map((n) => [n.id, n]));
  const edges = [
    createEdge(P, root.id, a.id, { kind: 'branch' }),
    createEdge(P, root.id, b.id, { kind: 'branch' }),
    createEdge(P, a.id, a1.id, { kind: 'branch' }),
    createEdge(P, b.id, a1.id, { kind: 'relation' }),
  ];

  it('builds parent/children maps from branch edges only, ordered by position', () => {
    const forest = buildForest(edges, nodes);
    expect(forest.parentOf.get(a1.id)).toBe(a.id);
    expect(forest.childrenOf.get(root.id)).toEqual([b.id, a.id]);
    expect(descendantsOf(forest, root.id).sort()).toEqual([a.id, b.id, a1.id].sort());
  });

  it('detects branch cycles and hides collapsed descendants', () => {
    const forest = buildForest(edges, nodes);
    expect(wouldCreateBranchCycle(forest, a1.id, root.id)).toBe(true);
    expect(wouldCreateBranchCycle(forest, b.id, a1.id)).toBe(false);
    const hidden = hiddenByCollapse({ ...nodes, [a.id]: { ...a, collapsed: true } }, forest);
    expect([...hidden]).toEqual([a1.id]);
  });

  it('produces a depth-first outline', () => {
    const items = outline(nodes, buildForest(edges, nodes));
    expect(items.map((i) => [nodes[i.id]!.title, i.depth])).toEqual([
      ['root', 0],
      ['b', 1],
      ['a', 1],
      ['a1', 2],
    ]);
  });

  it('lays out a horizontal tree without overlap and keeps the root fixed', () => {
    const forest = buildForest(edges, nodes);
    const size = { width: 100, height: 40 };
    const positions = layoutTrees({
      forest,
      roots: [root.id],
      direction: 'horizontal',
      positionOf: (id) => nodes[id]!.position,
      sizeOf: () => size,
    });
    expect(positions.has(root.id)).toBe(false);
    const pa = positions.get(a.id)!;
    const pb = positions.get(b.id)!;
    expect(pa.x).toBeGreaterThan(root.position.x + size.width);
    expect(Math.abs(pa.y - pb.y)).toBeGreaterThanOrEqual(size.height);
    expect(positions.get(a1.id)!.x).toBeGreaterThan(pa.x);
  });

  it('supports radial and vertical layouts', () => {
    const forest = buildForest(edges, nodes);
    const common = {
      forest,
      roots: [root.id],
      positionOf: (id: string) => nodes[id]!.position,
      sizeOf: () => ({ width: 100, height: 40 }),
    };
    const v = layoutTrees({ ...common, direction: 'vertical' });
    expect(v.get(a.id)!.y).toBeGreaterThan(root.position.y);
    const r = layoutTrees({ ...common, direction: 'radial' });
    expect(r.size).toBe(3);
  });
});

describe('dependencies', () => {
  const t1 = task('t1');
  const t2 = task('t2');
  const t3 = task('t3', { status: 'completed' });
  const nodes = Object.fromEntries([t1, t2, t3].map((n) => [n.id, n]));
  const edges = [
    createEdge(P, t1.id, t2.id, { relationship: 'depends_on' }), // t1 depends on t2
    createEdge(P, t3.id, t2.id, { relationship: 'blocks' }), // t2 depends on t3
  ];

  it('maps prerequisites from depends_on and blocks edges', () => {
    const prereqs = prerequisitesMap(edges, nodes);
    expect(prereqs.get(t1.id)).toEqual([t2.id]);
    expect(prereqs.get(t2.id)).toEqual([t3.id]);
    expect(unresolvedPrerequisites(t1.id, prereqs, nodes)).toEqual([t2.id]);
    expect(unresolvedPrerequisites(t2.id, prereqs, nodes)).toEqual([]);
  });

  it('prevents circular dependencies', () => {
    expect(edgeCreatesCycle('depends_on', t3.id, t1.id, edges, nodes)).toBe(true);
    expect(edgeCreatesCycle('blocks', t1.id, t3.id, edges, nodes)).toBe(true);
    expect(edgeCreatesCycle('depends_on', t1.id, t3.id, edges, nodes)).toBe(false);
    expect(edgeCreatesCycle('related', t3.id, t1.id, edges, nodes)).toBe(false);
  });
});

describe('fuzzy search', () => {
  it('matches subsequences and prefers contiguous / word-start matches', () => {
    expect(fuzzyMatch('xyz', 'Product roadmap')).toBeNull();
    const direct = fuzzyMatch('road', 'Product roadmap')!;
    const scattered = fuzzyMatch('prmp', 'Product roadmap')!;
    expect(direct.score).toBeGreaterThan(scattered.score);
    expect(highlightSegments('Product roadmap', direct.indices)).toEqual([
      { text: 'Product ', match: false },
      { text: 'road', match: true },
      { text: 'map', match: false },
    ]);
  });
});

describe('subgraph cloning', () => {
  it('assigns fresh ids and drops edges leaving the copied set', () => {
    const a = createNode(P, 'idea');
    const b = createNode(P, 'idea');
    const c = createNode(P, 'idea');
    const edges = [createEdge(P, a.id, b.id), createEdge(P, b.id, c.id)];
    const out = cloneSubgraph([a, b], edges, { projectId: 'other', offset: { x: 10, y: 0 } });
    expect(out.nodes.map((n) => n.id)).not.toContain(a.id);
    expect(out.nodes.every((n) => n.projectId === 'other')).toBe(true);
    expect(out.edges).toHaveLength(1);
    expect(out.edges[0]!.source).toBe(out.idMap.get(a.id));
    expect(out.nodes[0]!.position.x).toBe(a.position.x + 10);
  });
});

describe('dates', () => {
  it('validates and does arithmetic on calendar days', () => {
    expect(isValidISODay('2026-02-29')).toBe(false);
    expect(isValidISODay('2028-02-29')).toBe(true);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(daysBetween('2026-11-30', '2026-12-03')).toBe(3);
    expect(describeDue(addDays(todayISODay(), -2))).toBe('2 days overdue');
  });
});
