import { lazy, Suspense } from 'react';
import { Outlet } from 'react-router';
import { Sidebar } from './Sidebar';
import { useUI } from '@/stores/uiStore';
import { usePreferences } from '@/stores/preferencesStore';
// The palette pulls in search, exporters and canvas helpers, so load it on first use.
const CommandPalette = lazy(() => import('@/features/command-palette/CommandPalette'));
import { ShortcutsDialog } from '@/features/command-palette/ShortcutsDialog';
import { useGlobalShortcuts } from '@/hooks/useGlobalShortcuts';
import { cn } from '@/utilities/cn';

export function AppShell() {
  const focusMode = useUI((s) => s.focusMode);
  const mobileNavOpen = useUI((s) => s.mobileNavOpen);
  const setMobileNavOpen = useUI((s) => s.setMobileNavOpen);
  const paletteOpen = useUI((s) => s.paletteOpen);
  const collapsed = usePreferences((s) => s.prefs.sidebarCollapsed);
  useGlobalShortcuts();

  return (
    <div className="flex h-full w-full overflow-hidden bg-canvas">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[80] focus:rounded-md focus:bg-elevated focus:px-3 focus:py-2 focus:shadow-pop"
      >
        Skip to content
      </a>
      {/* Desktop sidebar */}
      <div className={cn('hidden md:flex', (focusMode || collapsed) && 'md:hidden')}>
        <Sidebar />
      </div>
      {/* Mobile drawer */}
      {mobileNavOpen && (
        <>
          <div
            className="fixed inset-0 z-40 animate-fade-in bg-black/40 md:hidden"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="fixed inset-y-0 left-0 z-50 flex animate-slide-in md:hidden">
            <Sidebar mobile onNavigate={() => setMobileNavOpen(false)} />
          </div>
        </>
      )}
      <main id="main" className="relative flex min-w-0 flex-1 flex-col">
        <Outlet />
      </main>
      {paletteOpen && (
        <Suspense fallback={null}>
          <CommandPalette />
        </Suspense>
      )}
      <ShortcutsDialog />
    </div>
  );
}
