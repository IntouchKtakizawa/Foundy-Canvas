import { useStore as useFlowStore } from '@xyflow/react';
import { Lock, Map as MapIcon, Maximize, Minus, Plus, Settings2, Unlock } from 'lucide-react';
import * as Popover from '@radix-ui/react-popover';
import { IconButton } from '@/components/ui/Button';
import { Segmented, Switch } from '@/components/ui/controls';
import { useUI } from '@/stores/uiStore';
import { usePreferences, type GridStyle, type ScrollBehavior } from '@/stores/preferencesStore';
import { fitView, zoomBy, zoomTo } from './canvasActions';

export function CanvasControls() {
  const zoom = useFlowStore((s) => s.transform[2]);
  const locked = useUI((s) => s.canvasLocked);
  const setLocked = useUI((s) => s.setCanvasLocked);
  const minimapPref = usePreferences((s) => s.prefs.showMinimap);
  const minimapOverride = useUI((s) => s.minimapOpen);
  const setMinimap = useUI((s) => s.setMinimapOpen);
  const minimap = minimapOverride ?? minimapPref;

  return (
    <div
      role="toolbar"
      aria-label="Zoom and view controls"
      className="pointer-events-auto absolute bottom-3 left-3 z-10 flex items-center gap-0.5 rounded-lg border border-line bg-elevated/95 p-1 shadow-pop backdrop-blur-sm"
    >
      <IconButton
        label="Zoom out"
        shortcut="Mod+-"
        size="sm"
        tooltipSide="top"
        onClick={() => zoomBy('out')}
      >
        <Minus size={15} />
      </IconButton>
      <button
        className="h-7 w-12 rounded-md text-xs font-medium tabular-nums text-muted hover:bg-hover hover:text-fg"
        onClick={() => zoomTo(1)}
        aria-label={`Zoom ${Math.round(zoom * 100)}%. Reset to 100%`}
        title="Reset to 100%"
      >
        {Math.round(zoom * 100)}%
      </button>
      <IconButton
        label="Zoom in"
        shortcut="Mod+="
        size="sm"
        tooltipSide="top"
        onClick={() => zoomBy('in')}
      >
        <Plus size={15} />
      </IconButton>
      <div className="mx-0.5 h-4 w-px bg-line" aria-hidden />
      <IconButton
        label="Fit to view"
        shortcut="Shift+1"
        size="sm"
        tooltipSide="top"
        onClick={() => fitView()}
      >
        <Maximize size={14} />
      </IconButton>
      <IconButton
        label={minimap ? 'Hide minimap' : 'Show minimap'}
        size="sm"
        tooltipSide="top"
        active={minimap}
        onClick={() => setMinimap(!minimap)}
      >
        <MapIcon size={14} />
      </IconButton>
      <IconButton
        label={locked ? 'Unlock canvas' : 'Lock canvas (prevent edits)'}
        size="sm"
        tooltipSide="top"
        active={locked}
        onClick={() => setLocked(!locked)}
      >
        {locked ? <Lock size={14} /> : <Unlock size={14} />}
      </IconButton>
      <CanvasSettings />
    </div>
  );
}

function CanvasSettings() {
  const prefs = usePreferences((s) => s.prefs);
  const set = usePreferences((s) => s.set);
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <IconButton label="Canvas settings" size="sm" tooltipSide="top">
          <Settings2 size={14} />
        </IconButton>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="top"
          align="start"
          sideOffset={8}
          className="fc-panel z-50 w-72 p-3 animate-pop-in"
        >
          <h3 className="mb-2 text-xs font-semibold text-fg">Canvas</h3>
          <div className="space-y-3">
            <div>
              <span className="fc-label">Background</span>
              <Segmented<GridStyle>
                label="Background grid"
                size="sm"
                value={prefs.grid}
                onChange={(v) => set('grid', v)}
                options={[
                  { value: 'dots', label: 'Dots' },
                  { value: 'lines', label: 'Lines' },
                  { value: 'none', label: 'None' },
                ]}
              />
            </div>
            <div>
              <span className="fc-label">Scroll wheel</span>
              <Segmented<ScrollBehavior>
                label="Scroll wheel behaviour"
                size="sm"
                value={prefs.scrollBehavior}
                onChange={(v) => set('scrollBehavior', v)}
                options={[
                  { value: 'pan', label: 'Pan' },
                  { value: 'zoom', label: 'Zoom' },
                ]}
              />
            </div>
            <Switch
              checked={prefs.snapToGrid}
              onChange={(v) => set('snapToGrid', v)}
              label="Snap to grid"
            />
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
