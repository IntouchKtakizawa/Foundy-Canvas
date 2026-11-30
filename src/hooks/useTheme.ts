import { useEffect, useSyncExternalStore } from 'react';
import { usePreferences } from '@/stores/preferencesStore';

const darkQuery =
  typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)') : null;

function subscribe(cb: () => void) {
  darkQuery?.addEventListener('change', cb);
  return () => darkQuery?.removeEventListener('change', cb);
}

export function useSystemDark(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => !!darkQuery?.matches,
    () => false,
  );
}

export function useResolvedTheme(): 'light' | 'dark' {
  const theme = usePreferences((s) => s.prefs.theme);
  const systemDark = useSystemDark();
  return theme === 'system' ? (systemDark ? 'dark' : 'light') : theme;
}

/** Applies theme, accent, density and motion preferences to <html>. */
export function useApplyAppearance() {
  const resolved = useResolvedTheme();
  const accent = usePreferences((s) => s.prefs.accent);
  const motion = usePreferences((s) => s.prefs.motion);
  const density = usePreferences((s) => s.prefs.density);
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', resolved === 'dark');
    root.dataset.accent = accent;
    root.dataset.density = density;
    if (motion === 'system') delete root.dataset.motion;
    else root.dataset.motion = motion;
    const meta = document.querySelector('meta[name="theme-color"]');
    meta?.setAttribute('content', resolved === 'dark' ? '#101010' : '#fafafa');
  }, [resolved, accent, motion, density]);
}

/** Whether animations should be minimised (OS setting or explicit preference). */
export function useReducedMotionPref(): boolean {
  const motion = usePreferences((s) => s.prefs.motion);
  const systemReduce = useSyncExternalStore(
    (cb) => {
      const q = window.matchMedia('(prefers-reduced-motion: reduce)');
      q.addEventListener('change', cb);
      return () => q.removeEventListener('change', cb);
    },
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    () => false,
  );
  return motion === 'reduce' || (motion === 'system' && systemReduce);
}
