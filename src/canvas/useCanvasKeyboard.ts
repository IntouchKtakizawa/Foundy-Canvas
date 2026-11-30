import { useEffect, type RefObject } from 'react';
import type { ID } from '@/types/domain';
import { useDocument, sizeOfNode } from '@/stores/documentStore';
import { useUI } from '@/stores/uiStore';
import { usePreferences } from '@/stores/preferencesStore';
import { buildForest, hiddenByCollapse } from '@/domain/tree';
import { isEditableTarget, modKey } from '@/utilities/platform';
import { focusNodeElement } from '@/utilities/focus';
import { addNodeAtCenter, fitView, revealNode, zoomBy, zoomTo } from './canvasActions';
import { copySelection, pasteFromEvent } from './clipboard';
import { toast } from '@/components/ui/Toast';

type Dir = 'left' | 'right' | 'up' | 'down';

/** Nearest visible node in a direction, preferring nodes roughly in line. */
function neighbour(from: ID, dir: Dir): ID | null {
  const s = useDocument.getState();
  const origin = s.nodes[from];
  if (!origin) return null;
  const hidden = hiddenByCollapse(s.nodes, buildForest(Object.values(s.edges)));
  const center = (id: ID) => {
    const n = s.nodes[id]!;
    const size = sizeOfNode(s, n);
    return { x: n.position.x + size.width / 2, y: n.position.y + size.height / 2 };
  };
  const o = center(from);
  let best: ID | null = null;
  let bestScore = Infinity;
  for (const id of Object.keys(s.nodes)) {
    if (id === from || hidden.has(id)) continue;
    const c = center(id);
    const dx = c.x - o.x;
    const dy = c.y - o.y;
    const primary = dir === 'left' ? -dx : dir === 'right' ? dx : dir === 'up' ? -dy : dy;
    const perp = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx);
    if (primary <= 4) continue;
    const score = primary + perp * 2;
    if (score < bestScore) {
      bestScore = score;
      best = id;
    }
  }
  return best;
}

let lastNudge = 0;

function dialogOpen(): boolean {
  return !!document.querySelector('[role="dialog"], [role="menu"]');
}

/**
 * Canvas shortcuts. They only fire when focus is on the canvas (or nowhere in particular),
 * never while typing in a field, and never while a dialog or menu is open.
 */
export function useCanvasKeyboard(container: RefObject<HTMLElement | null>, enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;

    const focusIsCanvasLike = () => {
      const active = document.activeElement;
      return !active || active === document.body || !!container.current?.contains(active);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || isEditableTarget(e.target) || dialogOpen()) return;
      if (!focusIsCanvasLike()) return;
      const s = useDocument.getState();
      const ui = useUI.getState();
      const locked = ui.canvasLocked;
      const sel = s.selection.nodes;
      const single = sel.length === 1 ? sel[0]! : null;
      const mod = modKey(e);
      const key = e.key;

      const run = (fn: () => void) => {
        e.preventDefault();
        e.stopPropagation();
        fn();
      };

      // Zoom / view
      if (mod && (key === '=' || key === '+')) return run(() => zoomBy('in'));
      if (mod && key === '-') return run(() => zoomBy('out'));
      if (mod && key === '0') return run(() => zoomTo(1));
      if (e.shiftKey && e.code === 'Digit1') return run(() => fitView());
      if (e.shiftKey && e.code === 'Digit2') return run(() => fitView(sel));

      // An inline editor is about to take focus: don't let keystrokes trigger canvas commands.
      if (s.editingNodeId && key !== 'Escape') return;

      if (mod && key.toLowerCase() === 'a') return run(() => s.selectAll());
      if (key === 'Escape') {
        if (ui.focusNodeId) return run(() => ui.setFocusNode(null));
        if (sel.length || s.selection.edges.length) return run(() => s.clearSelection());
        return;
      }
      if (locked) return;

      if (key === 'Delete' || key === 'Backspace') {
        if (sel.length || s.selection.edges.length)
          return run(() => s.deleteElements(sel, s.selection.edges));
        return;
      }
      if (mod && key.toLowerCase() === 'd') return run(() => sel.length && s.duplicate(sel));
      if (mod && key === 'Enter') {
        return run(() => {
          const tasks = sel.filter((id) => s.nodes[id]?.kind === 'task');
          tasks.forEach((id) => useDocument.getState().toggleTaskComplete(id));
        });
      }
      if (mod && e.shiftKey && key.toLowerCase() === 'l') {
        return run(() => {
          const moved = s.autoLayout(
            usePreferences.getState().prefs.defaultLayout,
            sel.length ? sel : undefined,
          );
          if (!moved)
            toast.info(
              'Nothing to arrange',
              'Auto layout arranges mind-map branches. Press Tab on an idea to add one.',
            );
        });
      }
      if (mod || e.altKey) {
        // Fall through for other modifier combos (browser shortcuts stay intact).
        return;
      }

      if (key === 'Tab' && single) {
        if (e.shiftKey) {
          const parent = buildForest(Object.values(s.edges)).parentOf.get(single);
          if (parent) return run(() => revealNode(parent));
          return;
        }
        return run(() => s.addChild(single));
      }
      if (key === 'Enter' && single) {
        return run(() => {
          const parent = buildForest(Object.values(s.edges)).parentOf.get(single);
          if (parent && !e.shiftKey) s.addSibling(single);
          else s.setEditing(single);
        });
      }
      if (key === 'F2' && single) return run(() => s.setEditing(single));

      if (key.startsWith('Arrow')) {
        const dir = key.slice(5).toLowerCase() as Dir;
        if (e.shiftKey && sel.length) {
          return run(() => {
            const now = Date.now();
            if (now - lastNudge > 800) s.checkpoint('Move');
            lastNudge = now;
            const step = 10;
            const dx = dir === 'left' ? -step : dir === 'right' ? step : 0;
            const dy = dir === 'up' ? -step : dir === 'down' ? step : 0;
            const positions: Record<ID, { x: number; y: number }> = {};
            for (const id of sel) {
              const n = s.nodes[id];
              if (n) positions[id] = { x: n.position.x + dx, y: n.position.y + dy };
            }
            s.setPositions(positions);
          });
        }
        const from = single ?? sel[0];
        if (from) {
          const next = neighbour(from, dir);
          if (next) return run(() => revealNode(next));
          return;
        }
        const first = Object.keys(s.nodes)[0];
        if (first) return run(() => revealNode(first));
        return;
      }

      if (e.shiftKey) return;
      switch (key.toLowerCase()) {
        case 'v':
          return run(() => ui.setTool('select'));
        case 'h':
          return run(() => ui.setTool('hand'));
        case 'i':
          return run(() => void addNodeAtCenter('idea'));
        case 't':
          return run(() => void addNodeAtCenter('task'));
        case 'n':
          return run(() => void addNodeAtCenter('sticky'));
        case 'x':
          return run(() => void addNodeAtCenter('text'));
        case 'c':
          if (single) return run(() => s.toggleCollapse(single));
          return;
        case 'f':
          if (single) return run(() => ui.setFocusNode(ui.focusNodeId === single ? null : single));
          return;
      }
    };

    const onCopy = (e: ClipboardEvent) => {
      if (isEditableTarget(e.target) || dialogOpen() || !focusIsCanvasLike()) return;
      copySelection(e);
    };
    const onCut = (e: ClipboardEvent) => {
      if (
        isEditableTarget(e.target) ||
        dialogOpen() ||
        !focusIsCanvasLike() ||
        useUI.getState().canvasLocked
      )
        return;
      copySelection(e, true);
    };
    const onPaste = (e: ClipboardEvent) => {
      if (
        isEditableTarget(e.target) ||
        dialogOpen() ||
        !focusIsCanvasLike() ||
        useUI.getState().canvasLocked
      )
        return;
      if (pasteFromEvent(e)) {
        const first = useDocument.getState().selection.nodes[0];
        if (first) focusNodeElement(first);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('copy', onCopy);
    window.addEventListener('cut', onCut);
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('copy', onCopy);
      window.removeEventListener('cut', onCut);
      window.removeEventListener('paste', onPaste);
    };
  }, [container, enabled]);
}
