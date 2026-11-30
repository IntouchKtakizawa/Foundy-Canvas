import { toPng, toSvg } from 'html-to-image';
import { useDocument } from '@/stores/documentStore';
import { getFlowInstance } from './canvasActions';

/** Render the canvas (or just the selection) to PNG/SVG without app chrome. */
export async function exportCanvasImage(
  format: 'png' | 'svg',
  onlySelection = false,
): Promise<string | null> {
  const instance = getFlowInstance();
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
        !(
          el.classList?.contains('react-flow__handle') ||
          el.classList?.contains('fc-node-affordance') ||
          el.classList?.contains('react-flow__resize-control')
        ),
    };
    return format === 'png' ? await toPng(viewportEl, options) : await toSvg(viewportEl, options);
  } finally {
    flowEl.classList.remove('fc-exporting');
    useDocument.getState().setSelection(prevSelection);
  }
}
