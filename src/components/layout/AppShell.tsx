import { Outlet } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { Sidebar } from './Sidebar';
import { useUI } from '@/stores/uiStore';
import { usePreferences } from '@/stores/preferencesStore';
import { CommandPalette } from '@/features/command-palette/CommandPalette';
import { ShortcutsDialog } from '@/features/command-palette/ShortcutsDialog';
import { useGlobalShortcuts } from '@/hooks/useGlobalShortcuts';
import { cn } from '@/utilities/cn';

export function AppShell() {
  const focusMode = useUI((s) => s.focusMode);
  const mobileNavOpen = useUI((s) => s.mobileNavOpen);
  const setMobileNavOpen = useUI((s) => s.setMobileNavOpen);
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
      <AnimatePresence>
        {mobileNavOpen && (
          <>
            <motion.div
              className="fixed inset-0 z-40 bg-black/40 md:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileNavOpen(false)}
            />
            <motion.div
              className="fixed inset-y-0 left-0 z-50 flex md:hidden"
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'tween', duration: 0.18 }}
            >
              <Sidebar mobile onNavigate={() => setMobileNavOpen(false)} />
            </motion.div>
          </>
        )}
      </AnimatePresence>
      <main id="main" className="relative flex min-w-0 flex-1 flex-col">
        <Outlet />
      </main>
      <CommandPalette />
      <ShortcutsDialog />
    </div>
  );
}
