import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { create } from 'zustand';
import { cn } from '@/utilities/cn';

type ToastTone = 'info' | 'success' | 'error';

interface ToastItem {
  id: number;
  message: string;
  detail?: string;
  tone: ToastTone;
  action?: { label: string; run: () => void };
}

interface ToastState {
  toasts: ToastItem[];
  push: (t: Omit<ToastItem, 'id'>, durationMs?: number) => void;
  dismiss: (id: number) => void;
}

let counter = 0;

export const useToasts = create<ToastState>((set, get) => ({
  toasts: [],
  push: (t, durationMs = t.tone === 'error' ? 8000 : 3500) => {
    const id = ++counter;
    set({ toasts: [...get().toasts.slice(-3), { ...t, id }] });
    if (durationMs > 0) setTimeout(() => get().dismiss(id), durationMs);
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
}));

export const toast = {
  info: (message: string, detail?: string) => useToasts.getState().push({ message, detail, tone: 'info' }),
  success: (message: string, detail?: string) => useToasts.getState().push({ message, detail, tone: 'success' }),
  error: (message: string, detail?: string) => useToasts.getState().push({ message, detail, tone: 'error' }),
  action: (message: string, action: { label: string; run: () => void }) =>
    useToasts.getState().push({ message, tone: 'info', action }, 6000),
};

const ICONS = { info: Info, success: CheckCircle2, error: AlertTriangle };

export function Toaster() {
  const toasts = useToasts((s) => s.toasts);
  const dismiss = useToasts((s) => s.dismiss);
  return (
    <div
      className="pointer-events-none fixed bottom-4 left-1/2 z-[70] flex w-[min(420px,calc(100vw-2rem))] -translate-x-1/2 flex-col gap-2"
      role="region"
      aria-label="Notifications"
    >
      <AnimatePresence initial={false}>
        {toasts.map((t) => {
          const Icon = ICONS[t.tone];
          return (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.98 }}
              transition={{ duration: 0.14 }}
              role={t.tone === 'error' ? 'alert' : 'status'}
              className="pointer-events-auto flex items-start gap-2.5 rounded-lg border border-line bg-elevated px-3 py-2.5 text-sm shadow-pop"
            >
              <Icon
                size={16}
                className={cn(
                  'mt-0.5 shrink-0',
                  t.tone === 'error' ? 'text-danger' : t.tone === 'success' ? 'text-success' : 'text-muted',
                )}
                aria-hidden
              />
              <div className="min-w-0 flex-1">
                <p className="text-fg">{t.message}</p>
                {t.detail && <p className="mt-0.5 text-xs text-muted">{t.detail}</p>}
              </div>
              {t.action && (
                <button
                  className="rounded px-1.5 py-0.5 text-xs font-medium text-accent-text hover:bg-hover"
                  onClick={() => {
                    t.action!.run();
                    dismiss(t.id);
                  }}
                >
                  {t.action.label}
                </button>
              )}
              <button
                aria-label="Dismiss notification"
                className="-mr-1 rounded p-0.5 text-muted hover:bg-hover hover:text-fg"
                onClick={() => dismiss(t.id)}
              >
                <X size={14} />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
