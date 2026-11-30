import { useCallback, useEffect, useRef } from 'react';
import '@xyflow/react/dist/base.css';
import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  MiniMap,
  ReactFlow,
  SelectionMode,
  useReactFlow,
  type Connection,
  type EdgeChange,
  type NodeChange,
  type Viewport,
} from '@xyflow/react';
import { Lightbulb, MousePointerClick } from 'lucide-react';
import type { ID } from '@/types/domain';
import { useDocument } from '@/stores/documentStore';
import { useUI } from '@/stores/uiStore';
import { usePreferences } from '@/stores/preferencesStore';
import { NODE_TYPES } from '@/nodes/nodeTypes';
import { EDGE_TYPES } from '@/edges/FCEdge';
import { toast } from '@/components/ui/Toast';
import { Button } from '@/components/ui/Button';
import { Kbd } from '@/components/ui/controls';
import { cn } from '@/utilities/cn';
import { useFlowElements } from './useFlowElements';
import { useCanvasKeyboard } from './useCanvasKeyboard';
import { FloatingToolbar } from './FloatingToolbar';
import { CanvasControls } from './CanvasControls';
import { CanvasContextMenu } from './CanvasContextMenu';
import { addNodeAtCenter, fitView, setFlowInstance } from './canvasActions';

const LARGE_CANVAS = 300;

export function CanvasView() {
  const containerRef = useRef<HTMLDivElement>(null);
  const rf = useReactFlow();
  const project = useDocument((s) => s.project);
  const nodeCount = useDocument((s) => Object.keys(s.nodes).length);
  const { rfNodes, rfEdges } = useFlowElements();
  const tool = useUI((s) => s.tool);
  const locked = useUI((s) => s.canvasLocked);
  const focusNodeId = useUI((s) => s.focusNodeId);
  const minimapOverride = useUI((s) => s.minimapOpen);
  const prefs = usePreferences((s) => s.prefs);
  const minimap = minimapOverride ?? prefs.showMinimap;

  useCanvasKeyboard(containerRef, true);

  useEffect(() => {
    setFlowInstance(rf);
    return () => setFlowInstance(null);
  }, [rf]);

  // Zoom to the isolated branch when entering focus mode.
  useEffect(() => {
    if (!focusNodeId) return;
    const s = useDocument.getState();
    const ids = rfNodes.filter((n) => !n.className?.includes('fc-dimmed')).map((n) => n.id);
    if (s.nodes[focusNodeId]) requestAnimationFrame(() => fitView(ids));
    // Only when the focused node changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusNodeId]);

  const onNodesChange = useCallback((changes: NodeChange[]) => {
    const s = useDocument.getState();
    const positions: Record<ID, { x: number; y: number }> = {};
    const sizes: Record<ID, { width: number; height: number }> = {};
    let selectionChanged = false;
    const selected = new Set(s.selection.nodes);
    for (const c of changes) {
      if (c.type === 'position' && c.position) positions[c.id] = c.position;
      else if (c.type === 'dimensions' && c.dimensions) {
        if (c.setAttributes) s.setSize(c.id, c.dimensions);
        sizes[c.id] = c.dimensions;
      } else if (c.type === 'select') {
        selectionChanged = true;
        if (c.selected) selected.add(c.id);
        else selected.delete(c.id);
      }
      // 'remove' is ignored: deletions go through the store so they are undoable.
    }
    if (Object.keys(positions).length) s.setPositions(positions);
    if (Object.keys(sizes).length) s.setMeasured(sizes);
    if (selectionChanged) s.setSelection({ nodes: [...selected] });
  }, []);

  const onEdgesChange = useCallback((changes: EdgeChange[]) => {
    const s = useDocument.getState();
    const selected = new Set(s.selection.edges);
    let changed = false;
    for (const c of changes) {
      if (c.type === 'select') {
        changed = true;
        if (c.selected) selected.add(c.id);
        else selected.delete(c.id);
      }
    }
    if (changed) s.setSelection({ edges: [...selected] });
  }, []);

  const onConnect = useCallback((c: Connection) => {
    const result = useDocument.getState().connect({
      source: c.source,
      target: c.target,
      sourceHandle: c.sourceHandle,
      targetHandle: c.targetHandle,
    });
    if (!result.ok) toast.error('Could not connect', result.reason);
    else useDocument.getState().setSelection({ nodes: [], edges: [result.id] });
  }, []);

  const onMoveEnd = useCallback((_: unknown, viewport: Viewport) => {
    const s = useDocument.getState();
    if (!s.project) return;
    s.updateProject({ view: { ...s.project.view, viewport } });
  }, []);

  const onDoubleClick = (e: React.MouseEvent) => {
    if (locked) return;
    const target = e.target as HTMLElement;
    if (!target.classList.contains('react-flow__pane')) return;
    const p = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY });
    useDocument.getState().addNode('idea', { x: p.x - 90, y: p.y - 22 }, {}, { edit: true });
  };

  if (!project) return null;
  const viewport = project.view.viewport;

  return (
    <div ref={containerRef} className="relative h-full w-full" onDoubleClick={onDoubleClick}>
      <CanvasContextMenu>
        <div className="h-full w-full">
          <ReactFlow
            nodes={rfNodes}
            edges={rfEdges}
            nodeTypes={NODE_TYPES}
            edgeTypes={EDGE_TYPES}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeDragStart={() => useDocument.getState().checkpoint('Move')}
            onSelectionDragStart={() => useDocument.getState().checkpoint('Move')}
              onNodeDragStop={() => useDocument.getState().discardEmptyCheckpoint()}
              onSelectionDragStop={() => useDocument.getState().discardEmptyCheckpoint()}
            onNodeDoubleClick={(_, n) => !locked && useDocument.getState().setEditing(n.id)}
            onMoveEnd={onMoveEnd}
            defaultViewport={viewport ?? { x: 0, y: 0, zoom: 1 }}
            fitView={!viewport && nodeCount > 0}
            fitViewOptions={{ padding: 0.25, maxZoom: 1 }}
            minZoom={0.08}
            maxZoom={2.5}
            deleteKeyCode={null}
            selectionKeyCode={null}
            multiSelectionKeyCode={['Meta', 'Control', 'Shift']}
            panActivationKeyCode="Space"
            selectionOnDrag={tool === 'select'}
            selectionMode={SelectionMode.Partial}
            panOnDrag={tool === 'hand' ? true : [1, 2]}
            panOnScroll={prefs.scrollBehavior === 'pan'}
            zoomOnScroll={prefs.scrollBehavior === 'zoom'}
            zoomOnPinch
            zoomOnDoubleClick={false}
            nodesDraggable={!locked && tool === 'select'}
            nodesConnectable={!locked}
            elementsSelectable
            snapToGrid={prefs.snapToGrid}
            snapGrid={[prefs.gridGap, prefs.gridGap]}
            connectionMode={ConnectionMode.Loose}
            connectionRadius={28}
            onlyRenderVisibleElements={nodeCount > LARGE_CANVAS}
            elevateEdgesOnSelect
            proOptions={{ hideAttribution: true }}
            className={cn(tool === 'hand' && '[&_.react-flow__pane]:cursor-grab')}
            aria-label="Canvas"
          >
            {prefs.grid !== 'none' && (
              <Background
                variant={prefs.grid === 'lines' ? BackgroundVariant.Lines : BackgroundVariant.Dots}
                gap={prefs.gridGap}
                size={prefs.grid === 'lines' ? 1 : 1.3}
                color={`rgb(var(--fc-grid) / ${prefs.grid === 'lines' ? 0.06 : 'var(--fc-grid-alpha)'})`}
              />
            )}
            {minimap && (
              <MiniMap
                pannable
                zoomable
                position="bottom-right"
                ariaLabel="Minimap"
                nodeBorderRadius={6}
                className="!bottom-3 !right-3 !m-0 hidden sm:block"
              />
            )}
          </ReactFlow>
        </div>
      </CanvasContextMenu>

      <FloatingToolbar />
      <CanvasControls />
      {focusNodeId && <FocusBanner />}
      {nodeCount === 0 && <EmptyCanvas />}
    </div>
  );
}

function FocusBanner() {
  const setFocusNode = useUI((s) => s.setFocusNode);
  const title = useDocument((s) => {
    const id = useUI.getState().focusNodeId;
    return id ? s.nodes[id]?.title : '';
  });
  return (
    <div className="pointer-events-auto absolute left-1/2 top-16 z-10 flex -translate-x-1/2 items-center gap-2 rounded-full border border-line bg-elevated px-3 py-1.5 text-xs shadow-pop">
      <span className="text-muted">Focusing on</span>
      <span className="max-w-[200px] truncate font-medium text-fg">{title || 'branch'}</span>
      <button
        className="rounded px-1.5 py-0.5 font-medium text-accent-text hover:bg-hover"
        onClick={() => setFocusNode(null)}
      >
        Show all
      </button>
    </div>
  );
}

function EmptyCanvas() {
  const locked = useUI((s) => s.canvasLocked);
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
      <div className="pointer-events-auto max-w-sm rounded-xl border border-line bg-elevated/95 p-6 text-center shadow-pop">
        <MousePointerClick size={22} className="mx-auto mb-3 text-subtle" aria-hidden />
        <h2 className="text-sm font-semibold text-fg">Start with a central idea</h2>
        <p className="mt-1 text-sm text-muted">
          Then press <Kbd>Tab</Kbd> to branch and <Kbd>Enter</Kbd> for a sibling. Double-click
          anywhere to add more.
        </p>
        <Button
          variant="primary"
          className="mt-4"
          icon={<Lightbulb size={15} />}
          disabled={locked}
          onClick={() => addNodeAtCenter('idea')}
        >
          Add central idea
        </Button>
      </div>
    </div>
  );
}
