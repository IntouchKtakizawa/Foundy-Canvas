import { create } from 'zustand';
import type { CanvasEdge, CanvasNode, ID, Project } from '@/types/domain';
import { nowISO } from '@/domain/time';
import { useDocument } from '@/stores/documentStore';
import { applyChanges, type DocumentChanges } from './repository';
import { describeStorageError } from './db';

export type SaveStatus = 'idle' | 'unsaved' | 'saving' | 'saved' | 'error';

interface SaveState {
  status: SaveStatus;
  error: string | null;
  lastSavedAt: string | null;
}

export const useSaveStatus = create<SaveState>(() => ({
  status: 'idle',
  error: null,
  lastSavedAt: null,
}));

const DEBOUNCE_MS = 400;
const MAX_WAIT_MS = 2500;

interface Baseline {
  projectId: ID;
  project: Project;
  nodes: Record<ID, CanvasNode>;
  edges: Record<ID, CanvasEdge>;
}

/**
 * Debounced, diff-based autosave.
 *
 * Instead of logging operations, every flush compares the live document with the last
 * successfully saved snapshot *by reference*. Because the store never mutates records in
 * place, any changed/added record has a new identity and any removed id is missing.
 * That makes undo, redo, paste and import persist correctly without special cases.
 */
class Autosaver {
  private baseline: Baseline | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private firstPendingAt = 0;
  private inflight: Promise<void> | null = null;
  private unsubscribe: (() => void) | null = null;
  private suppress = false;

  start() {
    if (this.unsubscribe) return;
    this.unsubscribe = useDocument.subscribe((state, prev) => {
      if (this.suppress || !state.project) return;
      if (!this.baseline || this.baseline.projectId !== state.project.id) return;
      if (
        state.nodes === prev.nodes &&
        state.edges === prev.edges &&
        state.project === prev.project
      )
        return;
      this.schedule();
    });
    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', this.flushNow);
      window.addEventListener('beforeunload', this.onBeforeUnload);
      document.addEventListener('visibilitychange', this.onVisibility);
    }
  }

  stop() {
    this.unsubscribe?.();
    this.unsubscribe = null;
    if (typeof window !== 'undefined') {
      window.removeEventListener('pagehide', this.flushNow);
      window.removeEventListener('beforeunload', this.onBeforeUnload);
      document.removeEventListener('visibilitychange', this.onVisibility);
    }
  }

  /** Call right after loading a document into the store: it is the saved baseline. */
  track() {
    const s = useDocument.getState();
    if (!s.project) {
      this.baseline = null;
      return;
    }
    this.baseline = { projectId: s.project.id, project: s.project, nodes: s.nodes, edges: s.edges };
    useSaveStatus.setState({ status: 'saved', error: null });
  }

  untrack() {
    this.baseline = null;
    clearTimeout(this.timer);
    useSaveStatus.setState({ status: 'idle', error: null });
  }

  hasPendingChanges(): boolean {
    const st = useSaveStatus.getState().status;
    return st === 'unsaved' || st === 'saving' || st === 'error';
  }

  private onVisibility = () => {
    if (document.visibilityState === 'hidden') void this.flush();
  };

  /**
   * IndexedDB writes started during unload aren't guaranteed to finish. If anything is still
   * pending, start saving and ask the browser to confirm leaving; staying gives the save time
   * to complete (the save indicator then shows "Saved").
   */
  private onBeforeUnload = (e: BeforeUnloadEvent) => {
    if (!this.hasPendingChanges()) return;
    void this.flush();
    e.preventDefault();
    e.returnValue = '';
  };

  private flushNow = () => {
    void this.flush();
  };

  private schedule() {
    useSaveStatus.setState({ status: 'unsaved' });
    const now = Date.now();
    if (!this.firstPendingAt) this.firstPendingAt = now;
    clearTimeout(this.timer);
    const wait = now - this.firstPendingAt > MAX_WAIT_MS ? 0 : DEBOUNCE_MS;
    this.timer = setTimeout(() => void this.flush(), wait);
  }

  async flush(): Promise<void> {
    clearTimeout(this.timer);
    if (this.inflight) {
      await this.inflight;
    }
    const base = this.baseline;
    const s = useDocument.getState();
    if (!base || !s.project || s.project.id !== base.projectId) return;

    const changes: DocumentChanges = {
      putNodes: [],
      deleteNodes: [],
      putEdges: [],
      deleteEdges: [],
    };
    for (const [id, node] of Object.entries(s.nodes))
      if (base.nodes[id] !== node) changes.putNodes.push(node);
    for (const id of Object.keys(base.nodes)) if (!s.nodes[id]) changes.deleteNodes.push(id);
    for (const [id, edge] of Object.entries(s.edges))
      if (base.edges[id] !== edge) changes.putEdges.push(edge);
    for (const id of Object.keys(base.edges)) if (!s.edges[id]) changes.deleteEdges.push(id);

    const contentChanged =
      changes.putNodes.length +
        changes.deleteNodes.length +
        changes.putEdges.length +
        changes.deleteEdges.length >
      0;
    let project = s.project;
    if (contentChanged) {
      project = { ...project, updatedAt: nowISO() };
      // Update silently: the reference change is recorded in the new baseline below.
      this.suppress = true;
      useDocument.setState({ project });
      this.suppress = false;
    }
    if (!contentChanged && project === base.project) {
      this.firstPendingAt = 0;
      useSaveStatus.setState({ status: 'saved' });
      return;
    }
    changes.project = project;

    const snapshot: Baseline = { projectId: project.id, project, nodes: s.nodes, edges: s.edges };
    useSaveStatus.setState({ status: 'saving' });
    this.inflight = applyChanges(changes)
      .then(() => {
        // Only advance the baseline if we are still tracking the same project.
        if (this.baseline?.projectId === snapshot.projectId) this.baseline = snapshot;
        this.firstPendingAt = 0;
        const latest = useDocument.getState();
        const stillDirty =
          latest.nodes !== snapshot.nodes ||
          latest.edges !== snapshot.edges ||
          latest.project !== snapshot.project;
        useSaveStatus.setState({
          status: stillDirty ? 'unsaved' : 'saved',
          error: null,
          lastSavedAt: nowISO(),
        });
        if (stillDirty) this.schedule();
      })
      .catch((error: unknown) => {
        // Keep the old baseline so the next attempt retries every unsaved change.
        useSaveStatus.setState({ status: 'error', error: describeStorageError(error) });
      })
      .finally(() => {
        this.inflight = null;
      });
    await this.inflight;
  }
}

export const autosaver = new Autosaver();
