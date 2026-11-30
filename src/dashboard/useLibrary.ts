import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/storage/db';
import type { CanvasNode, Folder, ID, Project } from '@/types/domain';
import { computeStats, isTask, type ProjectStats, type TaskNode } from '@/domain/tasks';
import { estimatedSize } from '@/domain/factories';

export interface ProjectSummary {
  stats: ProjectStats;
  nodeCount: number;
  thumbnail: Array<{
    x: number;
    y: number;
    w: number;
    h: number;
    kind: CanvasNode['kind'];
    color: string;
    done: boolean;
  }>;
}

export interface LibraryData {
  loading: boolean;
  projects: Project[];
  folders: Folder[];
  summaries: Map<ID, ProjectSummary>;
  tasks: Array<{ project: Project; task: TaskNode }>;
}

/** Live, read-only view of every project for dashboards. Recomputes when IndexedDB changes. */
export function useLibrary(): LibraryData {
  const projects = useLiveQuery(() => db.projects.toArray(), []);
  const folders = useLiveQuery(() => db.folders.toArray(), []);
  const nodes = useLiveQuery(() => db.nodes.toArray(), []);

  return useMemo(() => {
    const summaries = new Map<ID, ProjectSummary>();
    const byProject = new Map<ID, CanvasNode[]>();
    for (const n of nodes ?? []) {
      const list = byProject.get(n.projectId);
      if (list) list.push(n);
      else byProject.set(n.projectId, [n]);
    }
    const projectById = new Map((projects ?? []).map((p) => [p.id, p]));
    const tasks: LibraryData['tasks'] = [];
    for (const [pid, list] of byProject) {
      const project = projectById.get(pid);
      if (!project) continue;
      summaries.set(pid, {
        stats: computeStats(list),
        nodeCount: list.length,
        thumbnail: list.slice(0, 80).map((n) => {
          const size = estimatedSize(n);
          return {
            x: n.position.x,
            y: n.position.y,
            w: size.width,
            h: size.height,
            kind: n.kind,
            color: n.color,
            done: isTask(n) && n.task.status === 'completed',
          };
        }),
      });
      if (!project.archived) for (const n of list) if (isTask(n)) tasks.push({ project, task: n });
    }
    return {
      loading: projects === undefined || nodes === undefined,
      projects: projects ?? [],
      folders: folders ?? [],
      summaries,
      tasks,
    };
  }, [projects, folders, nodes]);
}
