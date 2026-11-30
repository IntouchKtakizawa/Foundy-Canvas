import { useEffect, useRef, useState } from 'react';
import { Workbox } from 'workbox-window';
import { RefreshCw } from 'lucide-react';
import { autosaver } from '@/storage/autosave';
import { Button } from '@/components/ui/Button';

/**
 * Offline support: the service worker (generated at build time, served from the site root)
 * caches the app shell. The app page lives in /app/, so the worker URL and scope are resolved
 * against the parent directory — this keeps the build working on any host path.
 * When a new version is deployed we ask before reloading and flush unsaved work first.
 */
export function UpdatePrompt() {
  const [needRefresh, setNeedRefresh] = useState(false);
  const wb = useRef<Workbox | null>(null);

  useEffect(() => {
    if (import.meta.env.DEV || !('serviceWorker' in navigator)) return;
    const root = new URL('../', window.location.href);
    const workbox = new Workbox(new URL('sw.js', root).href, { scope: root.pathname });
    workbox.addEventListener('waiting', () => setNeedRefresh(true));
    // Another tab accepted the update: save this tab's pending work before reloading it.
    workbox.addEventListener('controlling', () => {
      void autosaver.flush().finally(() => window.location.reload());
    });
    void workbox.register().catch(() => undefined);
    wb.current = workbox;
  }, []);

  if (!needRefresh) return null;
  return (
    <div
      role="status"
      className="fixed bottom-4 right-4 z-[65] flex max-w-sm animate-pop-in items-center gap-3 rounded-lg border border-line bg-elevated px-3 py-2.5 text-sm shadow-pop"
    >
      <RefreshCw size={16} className="shrink-0 text-accent-text" aria-hidden />
      <span className="flex-1">A new version of FoundyCanvas is available.</span>
      <Button size="sm" variant="ghost" onClick={() => setNeedRefresh(false)}>
        Later
      </Button>
      <Button
        size="sm"
        variant="primary"
        onClick={async () => {
          await autosaver.flush();
          // The new worker takes over; the 'controlling' listener reloads the page.
          wb.current?.messageSkipWaiting();
        }}
      >
        Update
      </Button>
    </div>
  );
}
