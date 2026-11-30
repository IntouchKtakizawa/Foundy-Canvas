import * as RT from '@radix-ui/react-tooltip';
import type { ReactNode } from 'react';
import { shortcutLabel } from '@/utilities/platform';

export const TooltipProvider = RT.Provider;

export function Tip({
  label,
  shortcut,
  side = 'bottom',
  children,
}: {
  label: string;
  shortcut?: string;
  side?: 'top' | 'bottom' | 'left' | 'right';
  children: ReactNode;
}) {
  return (
    <RT.Root>
      <RT.Trigger asChild>{children}</RT.Trigger>
      <RT.Portal>
        <RT.Content
          side={side}
          sideOffset={6}
          className="z-[60] flex items-center gap-2 rounded-md border border-line bg-elevated px-2 py-1 text-xs text-fg shadow-pop animate-fade-in"
        >
          {label}
          {shortcut && <span className="text-muted">{shortcutLabel(shortcut)}</span>}
        </RT.Content>
      </RT.Portal>
    </RT.Root>
  );
}
