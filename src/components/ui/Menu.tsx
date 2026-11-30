import * as DM from '@radix-ui/react-dropdown-menu';
import { Check, ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/utilities/cn';
import { shortcutLabel } from '@/utilities/platform';

export const Menu = DM.Root;
export const MenuTrigger = DM.Trigger;

export function MenuContent({
  children,
  align = 'start',
  side = 'bottom',
  className,
}: {
  children: ReactNode;
  align?: 'start' | 'center' | 'end';
  side?: 'top' | 'bottom' | 'left' | 'right';
  className?: string;
}) {
  return (
    <DM.Portal>
      <DM.Content align={align} side={side} sideOffset={6} className={cn('fc-menu', className)}>
        {children}
      </DM.Content>
    </DM.Portal>
  );
}

export function MenuItem({
  icon,
  children,
  shortcut,
  onSelect,
  danger,
  disabled,
}: {
  icon?: ReactNode;
  children: ReactNode;
  shortcut?: string;
  onSelect?: () => void;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <DM.Item
      className={cn('fc-menu-item', danger && 'text-danger')}
      onSelect={onSelect}
      disabled={disabled}
    >
      <span className="flex w-4 justify-center text-muted [&>svg]:h-4 [&>svg]:w-4">{icon}</span>
      <span className="flex-1">{children}</span>
      {shortcut && <span className="text-xs text-muted">{shortcutLabel(shortcut)}</span>}
    </DM.Item>
  );
}

export function MenuCheckItem({
  checked,
  children,
  onSelect,
}: {
  checked: boolean;
  children: ReactNode;
  onSelect: () => void;
}) {
  return (
    <DM.CheckboxItem className="fc-menu-item" checked={checked} onSelect={onSelect}>
      <span className="flex w-4 justify-center">{checked && <Check size={14} />}</span>
      <span className="flex-1">{children}</span>
    </DM.CheckboxItem>
  );
}

export function MenuSub({
  label,
  icon,
  children,
}: {
  label: string;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <DM.Sub>
      <DM.SubTrigger className="fc-menu-item data-[state=open]:bg-hover">
        <span className="flex w-4 justify-center text-muted [&>svg]:h-4 [&>svg]:w-4">{icon}</span>
        <span className="flex-1">{label}</span>
        <ChevronRight size={14} className="text-muted" />
      </DM.SubTrigger>
      <DM.Portal>
        <DM.SubContent sideOffset={4} className="fc-menu">
          {children}
        </DM.SubContent>
      </DM.Portal>
    </DM.Sub>
  );
}

export const MenuSeparator = () => <DM.Separator className="fc-menu-sep" />;
export const MenuLabel = ({ children }: { children: ReactNode }) => (
  <DM.Label className="fc-menu-label">{children}</DM.Label>
);
