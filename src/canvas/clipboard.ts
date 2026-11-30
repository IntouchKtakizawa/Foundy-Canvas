import type { CanvasEdge, CanvasNode } from '@/types/domain';
import { useDocument } from '@/stores/documentStore';
import { sanitizeFragment } from '@/services/projectFile';
import { viewportCenter } from './canvasActions';

const MIME = 'application/x-foundycanvas';

/** In-memory fallback for browsers that drop custom clipboard types. */
let memory: { nodes: CanvasNode[]; edges: CanvasEdge[]; text: string } | null = null;

export function copySelection(e: ClipboardEvent, cut = false): boolean {
  const s = useDocument.getState();
  const ids = new Set(s.selection.nodes);
  if (!ids.size || !e.clipboardData) return false;
  const nodes = Object.values(s.nodes).filter((n) => ids.has(n.id));
  const edges = Object.values(s.edges).filter((ed) => ids.has(ed.source) && ids.has(ed.target));
  const text = nodes
    .map((n) => (n.kind === 'sticky' ? n.description : n.title))
    .filter(Boolean)
    .join('\n');
  e.clipboardData.setData(MIME, JSON.stringify({ nodes, edges }));
  e.clipboardData.setData('text/plain', text);
  memory = { nodes, edges, text };
  e.preventDefault();
  if (cut) s.deleteElements([...ids], []);
  return true;
}

export function pasteFromEvent(e: ClipboardEvent): boolean {
  const data = e.clipboardData;
  if (!data) return false;
  const s = useDocument.getState();
  const center = viewportCenter();
  const raw = data.getData(MIME);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as { nodes?: unknown; edges?: unknown };
      const { nodes, edges } = sanitizeFragment(parsed.nodes, parsed.edges);
      if (nodes.length) {
        e.preventDefault();
        s.pasteSubgraph(nodes, edges, center);
        return true;
      }
    } catch {
      /* fall through to text */
    }
  }
  const text = data.getData('text/plain');
  if (memory && text && text === memory.text) {
    e.preventDefault();
    s.pasteSubgraph(memory.nodes, memory.edges, center);
    return true;
  }
  if (text.trim()) {
    // Plain text becomes ideas: one per line (up to 50), stacked at the viewport centre.
    e.preventDefault();
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, '').trim())
      .filter(Boolean)
      .slice(0, 50);
    const ids: string[] = [];
    useDocument.getState().checkpoint('Paste text');
    lines.forEach((line, i) => {
      const id = useDocument
        .getState()
        .addNode(
          'idea',
          { x: center.x - 90, y: center.y - 22 + i * 60 },
          { title: line.slice(0, 500) },
        );
      ids.push(id);
    });
    // Collapse the per-line history entries into the single checkpoint above.
    const st = useDocument.getState();
    useDocument.setState({
      past: st.past.slice(0, st.past.length - lines.length),
      selection: { nodes: ids, edges: [] },
    });
    return true;
  }
  return false;
}
