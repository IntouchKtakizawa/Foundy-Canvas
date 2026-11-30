import { useEffect } from 'react';
import { useDocument } from '@/stores/documentStore';
import { useUI } from '@/stores/uiStore';
import { usePreferences } from '@/stores/preferencesStore';
import { isEditableTarget, modKey } from '@/utilities/platform';

/**
 * App-wide shortcuts. Undo/redo defer to the browser's own text undo while typing,
 * so editing a field never rewinds canvas history unexpectedly.
 */
export function useGlobalShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = modKey(e);
      const key = e.key.toLowerCase();
      const ui = useUI.getState();

      if (mod && key === 'k') {
        e.preventDefault();
        ui.setPaletteOpen(!ui.paletteOpen);
        return;
      }
      if (e.defaultPrevented || isEditableTarget(e.target)) return;
      if (document.querySelector('[role="dialog"]')) return;

      if (mod && key === 'z') {
        if (!useDocument.getState().project) return;
        e.preventDefault();
        if (e.shiftKey) useDocument.getState().redo();
        else useDocument.getState().undo();
        return;
      }
      if (mod && key === 'y') {
        if (!useDocument.getState().project) return;
        e.preventDefault();
        useDocument.getState().redo();
        return;
      }
      if (mod && e.shiftKey && key === 'f') {
        e.preventDefault();
        ui.setFocusMode(!ui.focusMode);
        return;
      }
      if (mod && key === '\\') {
        e.preventDefault();
        const p = usePreferences.getState();
        p.set('sidebarCollapsed', !p.prefs.sidebarCollapsed);
        return;
      }
      if (!mod && !e.altKey && e.key === '?') {
        e.preventDefault();
        ui.setShortcutsOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
