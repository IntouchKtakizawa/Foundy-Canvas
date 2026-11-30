import { lazy, Suspense, useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { ReactFlowProvider } from '@xyflow/react';
import { FileQuestion } from 'lucide-react';
import { useDocument } from '@/stores/documentStore';
import { useUI } from '@/stores/uiStore';
import { autosaver } from '@/storage/autosave';
import { loadDocument } from '@/storage/repository';
import { describeStorageError } from '@/storage/db';
import { nowISO } from '@/domain/time';
import { CanvasView } from '@/canvas/CanvasView';
import { revealNode } from '@/canvas/canvasActions';
import { EmptyState } from '@/components/ui/controls';
import { Button } from '@/components/ui/Button';
import { Inspector } from '@/features/inspector/Inspector';
import { TopBar } from './TopBar';

const KanbanView = lazy(() => import('@/kanban/KanbanView'));
const ListView = lazy(() => import('@/planner/ListView'));

/** Increments on every load so a stale cleanup never unloads a newer project (e.g. under StrictMode). */
let loadGeneration = 0;

type LoadState =
  | { status: 'loading' }
  | { status: 'ready' }
  | { status: 'missing' }
  | { status: 'error'; message: string };

export default function WorkspacePage() {
  const { projectId } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const activeView = useDocument((s) => s.project?.view.activeView ?? 'canvas');

  useEffect(() => {
    if (!projectId) return;
    const generation = ++loadGeneration;
    let cancelled = false;
    setState({ status: 'loading' });
    (async () => {
      try {
        // Make sure the previous project's pending edits are on disk before switching.
        await autosaver.flush();
        const doc = await loadDocument(projectId);
        if (cancelled) return;
        if (!doc) {
          setState({ status: 'missing' });
          return;
        }
        useUI.getState().setFocusNode(null);
        useDocument.getState().load(doc);
        autosaver.track();
        // Recorded on the in-memory project so autosave (which writes this record) keeps it.
        useDocument.getState().updateProject({ lastOpenedAt: nowISO() });
        setState({ status: 'ready' });
      } catch (e) {
        if (!cancelled) setState({ status: 'error', message: describeStorageError(e) });
      }
    })();
    return () => {
      cancelled = true;
      void autosaver.flush().then(() => {
        // Only unload if no other load started in the meantime.
        if (generation === loadGeneration) {
          autosaver.untrack();
          useDocument.getState().unload();
        }
      });
    };
  }, [projectId]);

  // Deep link to a node (from dashboard deadlines or search): select it and bring it into view.
  const nodeParam = params.get('node');
  useEffect(() => {
    if (state.status !== 'ready' || !nodeParam) return;
    const s = useDocument.getState();
    if (s.nodes[nodeParam]) {
      if (s.project && s.project.view.activeView !== 'canvas') {
        s.updateProject({ view: { ...s.project.view, activeView: 'canvas' } });
      }
      setTimeout(() => revealNode(nodeParam), 120);
    }
    setParams(
      (p) => {
        p.delete('node');
        return p;
      },
      { replace: true },
    );
  }, [state.status, nodeParam, setParams]);

  if (state.status === 'missing') {
    return (
      <EmptyState
        className="h-full"
        icon={<FileQuestion />}
        title="Project not found"
        description="It may have been deleted, or it belongs to a different browser profile."
        action={<Button onClick={() => navigate('/')}>Back to Home</Button>}
      />
    );
  }
  if (state.status === 'error') {
    return (
      <EmptyState
        className="h-full"
        icon={<FileQuestion />}
        title="Could not open this project"
        description={state.message}
        action={<Button onClick={() => window.location.reload()}>Reload</Button>}
      />
    );
  }
  if (state.status === 'loading') {
    return (
      <div className="flex h-full flex-col" aria-busy="true">
        <div className="h-12 border-b border-line" />
        <div className="flex flex-1 items-center justify-center">
          <div className="h-1 w-24 overflow-hidden rounded-full bg-line">
            <div className="h-full w-1/3 animate-pulse rounded-full bg-accent" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <ReactFlowProvider>
      <div className="flex h-full min-h-0 flex-col">
        <TopBar />
        <div className="relative flex min-h-0 flex-1">
          {/* Views swap instantly; a short CSS fade signals the change without delaying it. */}
          <div key={activeView} className="relative min-w-0 flex-1 animate-fade-in">
            {activeView === 'canvas' && <CanvasView />}
            {activeView !== 'canvas' && (
              <Suspense fallback={null}>
                {activeView === 'kanban' ? <KanbanView /> : <ListView />}
              </Suspense>
            )}
          </div>
          <Inspector />
        </div>
      </div>
    </ReactFlowProvider>
  );
}
