import { useRegisterSW } from 'virtual:pwa-register/react';
import { RefreshCw } from 'lucide-react';
import { autosaver } from '@/storage/autosave';
import { Button } from '@/components/ui/Button';

/**
 * Offline support: the service worker caches the app shell. When a new version is
 * deployed we ask before reloading, and flush unsaved work first so nothing is lost.
 */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (!needRefresh) return null;
  return (
    <div
      role="status"
      className="fixed bottom-4 right-4 z-[65] flex max-w-sm items-center gap-3 rounded-lg border border-line bg-elevated px-3 py-2.5 text-sm shadow-pop animate-pop-in"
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
          await updateServiceWorker(true);
        }}
      >
        Update
      </Button>
    </div>
  );
}
