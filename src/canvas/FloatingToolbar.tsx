import {
  Hand,
  Lightbulb,
  MousePointer2,
  StickyNote,
  SquareCheckBig,
  Type,
  Network,
} from 'lucide-react';
import { IconButton } from '@/components/ui/Button';
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@/components/ui/Menu';
import { useUI } from '@/stores/uiStore';
import { useDocument } from '@/stores/documentStore';
import { toast } from '@/components/ui/Toast';
import { addNodeAtCenter, fitView } from './canvasActions';

/** Compact tool palette. Only tools that work in this version are shown. */
export function FloatingToolbar() {
  const tool = useUI((s) => s.tool);
  const setTool = useUI((s) => s.setTool);
  const locked = useUI((s) => s.canvasLocked);
  const autoLayout = useDocument((s) => s.autoLayout);
  const selection = useDocument((s) => s.selection.nodes);

  const layout = (dir: 'horizontal' | 'vertical' | 'radial') => {
    const moved = autoLayout(dir, selection.length ? selection : undefined);
    if (!moved)
      toast.info(
        'Nothing to arrange',
        'Auto layout arranges mind-map branches. Select an idea and press Tab to add one.',
      );
    else requestAnimationFrame(() => fitView());
  };

  return (
    <div
      role="toolbar"
      aria-label="Canvas tools"
      aria-orientation="horizontal"
      className="pointer-events-auto absolute left-1/2 top-3 z-10 flex -translate-x-1/2 items-center gap-0.5 rounded-xl border border-line bg-elevated/95 p-1 shadow-pop backdrop-blur-sm"
    >
      <IconButton
        label="Select"
        shortcut="V"
        active={tool === 'select'}
        onClick={() => setTool('select')}
      >
        <MousePointer2 size={17} />
      </IconButton>
      <IconButton
        label="Hand (pan) — or hold Space"
        shortcut="H"
        active={tool === 'hand'}
        onClick={() => setTool('hand')}
      >
        <Hand size={17} />
      </IconButton>
      <div className="mx-1 h-5 w-px bg-line" aria-hidden />
      <IconButton
        label="Add idea"
        shortcut="I"
        disabled={locked}
        onClick={() => addNodeAtCenter('idea')}
      >
        <Lightbulb size={17} />
      </IconButton>
      <IconButton
        label="Add task"
        shortcut="T"
        disabled={locked}
        onClick={() => addNodeAtCenter('task')}
      >
        <SquareCheckBig size={17} />
      </IconButton>
      <IconButton
        label="Add sticky note"
        shortcut="N"
        disabled={locked}
        onClick={() => addNodeAtCenter('sticky')}
      >
        <StickyNote size={17} />
      </IconButton>
      <IconButton
        label="Add text"
        shortcut="X"
        disabled={locked}
        onClick={() => addNodeAtCenter('text')}
      >
        <Type size={17} />
      </IconButton>
      <div className="mx-1 h-5 w-px bg-line" aria-hidden />
      <Menu>
        <MenuTrigger asChild>
          <IconButton label="Auto layout" shortcut="Mod+Shift+L" disabled={locked}>
            <Network size={17} />
          </IconButton>
        </MenuTrigger>
        <MenuContent align="center">
          <MenuItem onSelect={() => layout('horizontal')}>Horizontal tree</MenuItem>
          <MenuItem onSelect={() => layout('vertical')}>Vertical tree</MenuItem>
          <MenuItem onSelect={() => layout('radial')}>Radial</MenuItem>
        </MenuContent>
      </Menu>
    </div>
  );
}
