import { create } from 'zustand';
import type { ID } from '@/types/domain';

export type CanvasTool = 'select' | 'hand';

interface UIState {
  tool: CanvasTool;
  inspectorOpen: boolean;
  focusMode: boolean;
  /** Branch isolated in focus mode (null = whole canvas). */
  focusNodeId: ID | null;
  paletteOpen: boolean;
  canvasLocked: boolean;
  minimapOpen: boolean | null;
  mobileNavOpen: boolean;
  shortcutsOpen: boolean;
  setTool: (tool: CanvasTool) => void;
  setInspectorOpen: (open: boolean) => void;
  setFocusMode: (on: boolean) => void;
  setFocusNode: (id: ID | null) => void;
  setPaletteOpen: (open: boolean) => void;
  setCanvasLocked: (locked: boolean) => void;
  setMinimapOpen: (open: boolean) => void;
  setMobileNavOpen: (open: boolean) => void;
  setShortcutsOpen: (open: boolean) => void;
}

export const useUI = create<UIState>((set) => ({
  tool: 'select',
  inspectorOpen: true,
  focusMode: false,
  focusNodeId: null,
  paletteOpen: false,
  canvasLocked: false,
  minimapOpen: null,
  mobileNavOpen: false,
  shortcutsOpen: false,
  setTool: (tool) => set({ tool }),
  setInspectorOpen: (inspectorOpen) => set({ inspectorOpen }),
  setFocusMode: (focusMode) => set(focusMode ? { focusMode } : { focusMode, focusNodeId: null }),
  setFocusNode: (focusNodeId) => set({ focusNodeId, focusMode: focusNodeId ? true : false }),
  setPaletteOpen: (paletteOpen) => set({ paletteOpen }),
  setCanvasLocked: (canvasLocked) => set({ canvasLocked }),
  setMinimapOpen: (minimapOpen) => set({ minimapOpen }),
  setMobileNavOpen: (mobileNavOpen) => set({ mobileNavOpen }),
  setShortcutsOpen: (shortcutsOpen) => set({ shortcutsOpen }),
}));
