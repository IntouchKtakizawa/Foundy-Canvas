import type { ReactNode } from 'react';
import { Menu as MenuIcon, PanelLeftOpen } from 'lucide-react';
import { IconButton } from '@/components/ui/Button';
import { usePreferences } from '@/stores/preferencesStore';
import { useUI } from '@/stores/uiStore';

/** Shows the right control to reopen navigation: a drawer button on mobile, an expand button when collapsed. */
export function NavToggle() {
  const collapsed = usePreferences((s) => s.prefs.sidebarCollapsed);
  const setPref = usePreferences((s) => s.set);
  const focusMode = useUI((s) => s.focusMode);
  const setMobileNavOpen = useUI((s) => s.setMobileNavOpen);
  return (
    <>
      <IconButton
        label="Open navigation"
        className="md:hidden"
        onClick={() => setMobileNavOpen(true)}
      >
        <MenuIcon size={18} />
      </IconButton>
      {collapsed && !focusMode && (
        <IconButton
          label="Expand sidebar"
          className="hidden md:inline-flex"
          onClick={() => setPref('sidebarCollapsed', false)}
        >
          <PanelLeftOpen size={16} />
        </IconButton>
      )}
    </>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3 md:px-6">
      <NavToggle />
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-lg font-semibold tracking-tight text-fg">{title}</h1>
        {subtitle && <p className="truncate text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
