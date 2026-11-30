import { create } from 'zustand';
import type { EdgeShape, TaskPriority, TaskStatus } from '@/types/domain';
import type { DateFormat } from '@/domain/time';
import { getSetting, putSetting } from '@/storage/repository';

export type ThemePreference = 'system' | 'light' | 'dark';
export type AccentColor = 'orange' | 'blue' | 'violet' | 'green' | 'rose';
export type MotionPreference = 'system' | 'reduce' | 'full';
export type Density = 'comfortable' | 'compact';
export type GridStyle = 'dots' | 'lines' | 'none';
export type ScrollBehavior = 'pan' | 'zoom';

export interface Preferences {
  theme: ThemePreference;
  accent: AccentColor;
  motion: MotionPreference;
  density: Density;
  grid: GridStyle;
  gridGap: number;
  snapToGrid: boolean;
  showMinimap: boolean;
  scrollBehavior: ScrollBehavior;
  defaultEdgeShape: EdgeShape;
  defaultLayout: 'horizontal' | 'vertical';
  defaultTaskStatus: TaskStatus;
  defaultTaskPriority: TaskPriority;
  dateFormat: DateFormat;
  sidebarWidth: number;
  sidebarCollapsed: boolean;
}

export const DEFAULT_PREFERENCES: Preferences = {
  theme: 'system',
  accent: 'orange',
  motion: 'system',
  density: 'comfortable',
  grid: 'dots',
  gridGap: 20,
  snapToGrid: false,
  showMinimap: false,
  scrollBehavior: 'pan',
  defaultEdgeShape: 'curved',
  defaultLayout: 'horizontal',
  defaultTaskStatus: 'todo',
  defaultTaskPriority: 'none',
  dateFormat: 'locale',
  sidebarWidth: 248,
  sidebarCollapsed: false,
};

const STORAGE_KEY = 'preferences';
/** Mirrored to localStorage so the theme can be applied before React renders (no flash). */
const THEME_MIRROR_KEY = 'foundycanvas:theme';

interface PreferencesState {
  prefs: Preferences;
  loaded: boolean;
  load: () => Promise<void>;
  set: <K extends keyof Preferences>(key: K, value: Preferences[K]) => void;
  reset: () => void;
}

let saveTimer: ReturnType<typeof setTimeout> | undefined;
function persist(prefs: Preferences) {
  try {
    localStorage.setItem(
      THEME_MIRROR_KEY,
      JSON.stringify({ theme: prefs.theme, accent: prefs.accent }),
    );
  } catch {
    /* localStorage can be unavailable; IndexedDB remains the source of truth */
  }
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    void putSetting(STORAGE_KEY, prefs).catch(() => undefined);
  }, 250);
}

export const usePreferences = create<PreferencesState>((set, get) => ({
  prefs: DEFAULT_PREFERENCES,
  loaded: false,
  load: async () => {
    try {
      const stored = await getSetting<Partial<Preferences>>(STORAGE_KEY);
      set({ prefs: { ...DEFAULT_PREFERENCES, ...(stored ?? {}) }, loaded: true });
    } catch {
      set({ loaded: true });
    }
  },
  set: (key, value) => {
    const prefs = { ...get().prefs, [key]: value };
    set({ prefs });
    persist(prefs);
  },
  reset: () => {
    const keepLayout = {
      sidebarWidth: get().prefs.sidebarWidth,
      sidebarCollapsed: get().prefs.sidebarCollapsed,
    };
    const prefs = { ...DEFAULT_PREFERENCES, ...keepLayout };
    set({ prefs });
    persist(prefs);
  },
}));

export const prefs = () => usePreferences.getState().prefs;
