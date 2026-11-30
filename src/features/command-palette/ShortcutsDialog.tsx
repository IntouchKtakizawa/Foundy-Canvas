import { Dialog } from '@/components/ui/Dialog';
import { useUI } from '@/stores/uiStore';
import { shortcutLabel } from '@/utilities/platform';

export const SHORTCUT_GROUPS: Array<{ title: string; items: Array<[string, string]> }> = [
  {
    title: 'General',
    items: [
      ['Mod+K', 'Search & command palette'],
      ['Mod+Z', 'Undo'],
      ['Mod+Shift+Z', 'Redo'],
      ['Mod+Shift+F', 'Distraction-free mode'],
      ['Mod+\\', 'Toggle sidebar'],
      ['?', 'Show keyboard shortcuts'],
    ],
  },
  {
    title: 'Mind mapping',
    items: [
      ['Tab', 'Add child to selected idea'],
      ['Enter', 'Add sibling (or edit a central idea)'],
      ['Shift+Tab', 'Select parent'],
      ['F2', 'Edit text (or double-click)'],
      ['Esc', 'Finish editing / clear selection'],
      ['C', 'Collapse or expand branch'],
      ['F', 'Focus on selected branch'],
      ['Mod+Shift+L', 'Auto layout'],
    ],
  },
  {
    title: 'Canvas',
    items: [
      ['V', 'Select tool'],
      ['H', 'Hand tool (or hold Space and drag)'],
      ['I / T / N / X', 'Add idea / task / sticky note / text'],
      ['Arrow keys', 'Move selection to the nearest item'],
      ['Shift+Arrow keys', 'Nudge selected items'],
      ['Delete', 'Delete selection'],
      ['Mod+D', 'Duplicate'],
      ['Mod+C / Mod+V', 'Copy / paste (plain text pastes as ideas)'],
      ['Mod+A', 'Select all'],
      ['Mod+Enter', 'Toggle task completion'],
      ['Shift+1 / Shift+2', 'Fit all / fit selection'],
      ['Mod+= / Mod+-', 'Zoom in / out'],
    ],
  },
];

export function ShortcutsDialog() {
  const open = useUI((s) => s.shortcutsOpen);
  const setOpen = useUI((s) => s.setShortcutsOpen);
  return (
    <Dialog open={open} onOpenChange={setOpen} title="Keyboard shortcuts" width="max-w-2xl">
      <div className="grid max-h-[60vh] gap-6 overflow-y-auto pb-4 md:grid-cols-2">
        {SHORTCUT_GROUPS.map((g) => (
          <section key={g.title}>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
              {g.title}
            </h3>
            <dl className="space-y-1.5">
              {g.items.map(([keys, desc]) => (
                <div key={keys} className="flex items-center justify-between gap-4 text-sm">
                  <dt className="text-fg">{desc}</dt>
                  <dd>
                    <kbd className="fc-kbd whitespace-nowrap px-1.5">{shortcutLabel(keys)}</kbd>
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </Dialog>
  );
}
