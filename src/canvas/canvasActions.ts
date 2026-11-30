import type { ReactFlowInstance } from '@xyflow/react';
import { toPng, toSvg } from 'html-to-image';
import type { ID, NodeKind } from '@/types/domain';
import { useDocument, sizeOfNode } from '@/stores/documentStore';
import { estimatedSize } from '@/domain/factories';
import { focusNodeElement } from '@/nodes/nodeTypes';

/**
 * Bridge between non-canvas UI (top bar, command palette, keyboard handler) and the
 * React Flow instance. Only one canvas is mounted at a time.
 */
let instance: ReactFlowInstance | null = null;

export function setFlowInstance(inst: ReactFlowInstance | null) {
  instance = inst;
}

export const getFlowInstance = () => instance;

const duration = () => (document.documentElement.dataset.motion === 'reduce' || matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 220);

/** Centre of the visible canvas in flow coordinates (where keyboard-created nodes appear). */
export function viewportCenter(): { x: number; y: number } {
  const el = document.querySelector('.react-flow');
  if (!instance || !el) return { x: 0, y: 0 };
  const rect = el.getBoundingClientRect();
  return instance.screenToFlowPosition({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
}

/** Add a node centred at the viewport centre (nudged so repeated adds don't stack exactly). */
export function addNodeAtCenter(kind: NodeKind, opts: { edit?: boolean } = { edit: true }): ID {
  const c = viewportCenter();
  const s = useDocument.getState();
  const size = estimatedSize({ kind, width: null, height: null });
  let pos = { x: c.x - size.width / 2, y: c.y - size.height / 2 };
  const taken = (p: { x: number; y: number }) =>
    Object.values(s.nodes).some((n) => Math.abs(n.position.x - p.x) < 12 && Math.abs(n.position.y - p.y) < 12);
  let guard = 0;
  while (taken(pos) && guard++ < 20) pos = { x: pos.x + 24, y: pos.y + 24 };
  const id = s.addNode(kind, pos, {}, opts);
  return id;
}

export function fitView(ids?: ID[]) {
  if (!instance) return;
  void instance.fitView({
    padding: 0.2,
    maxZoom: 1.25,
    duration: duration(),
    nodes: ids?.length ? ids.map((id) => ({ id })) : undefined,
  });
}

export function zoomBy(direction: 'in' | 'out') {
  if (!instance) return;
  void (direction === 'in' ? instance.zoomIn({ duration: duration() }) : instance.zoomOut({ duration: duration() }));
}

export function zoomTo(level: number) {
  void instance?.zoomTo(level, { duration: duration() });
}

/** Select a node, bring it into view and give it keyboard focus. */
export function revealNode(id: ID) {
  const s = useDocument.getState();
  const node = s.nodes[id];
  if (!node) return;
  s.setSelection({ nodes: [id], edges: [] });
  if (instance) {
    const size = sizeOfNode(s, node);
    void instance.setCenter(node.position.x + size.width / 2, node.position.y + size.height / 2, {
      zoom: Math.max(instance.getZoom(), 0.9),
      duration: duration(),
    });
  }
  focusNodeElement(id);
}

/** Render the canvas (or just the selection) to PNG/SVG without app chrome. */
export async function exportCanvasImage(format: 'png' | 'svg', onlySelection = false): Promise<string | null> {
  if (!instance) return null;
  const s = useDocument.getState();
  const ids = onlySelection && s.selection.nodes.length ? s.selection.nodes : Object.keys(s.nodes);
  const nodes = ids.map((id) => s.nodes[id]).filter((n) => !!n);
  if (!nodes.length) return null;
  const bounds = instance.getNodesBounds(nodes.map((n) => n.id));
  const pad = 48;
  const width = Math.min(8000, Math.ceil(bounds.width + pad * 2));
  const height = Math.min(8000, Math.ceil(bounds.height + pad * 2));
  const viewportEl = document.querySelector<HTMLElement>('.react-flow__viewport');
  const flowEl = document.querySelector<HTMLElement>('.react-flow');
  if (!viewportEl || !flowEl) return null;
  const bg = `rgb(${getComputedStyle(document.documentElement).getPropertyValue('--fc-bg').trim()})`;
  flowEl.classList.add('fc-exporting');
  const prevSelection = s.selection;
  s.clearSelection();
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  try {
    const options = {
      backgroundColor: bg,
      width,
      height,
      pixelRatio: format === 'png' ? 2 : 1,
      style: {
        width: `${width}px`,
        height: `${height}px`,
        transform: `translate(${-bounds.x + pad}px, ${-bounds.y + pad}px) scale(1)`,
      },
      filter: (el: HTMLElement) =>
        !(el.classList?.contains('react-flow__handle') || el.classList?.contains('fc-node-affordance') || el.classList?.contains('react-flow__resize-control')),
    };
    return format === 'png' ? await toPng(viewportEl, options) : await toSvg(viewportEl, options);
  } finally {
    flowEl.classList.remove('fc-exporting');
    useDocument.getState().setSelection(prevSelection);
  }
}
