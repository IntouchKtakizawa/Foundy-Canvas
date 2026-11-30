import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import {
  Database,
  Download,
  ExternalLink,
  FileUp,
  HardDrive,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { LogoMark } from '@/components/layout/Logo';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { Field, Segmented, Select, Switch } from '@/components/ui/controls';
import { toast } from '@/components/ui/Toast';
import {
  usePreferences,
  type AccentColor,
  type Density,
  type GridStyle,
  type MotionPreference,
  type ThemePreference,
} from '@/stores/preferencesStore';
import { useDocument } from '@/stores/documentStore';
import { autosaver } from '@/storage/autosave';
import {
  clearAllData,
  requestPersistentStorage,
  storageInfo,
  type StorageInfo,
} from '@/storage/repository';
import { exportBackup } from '@/services/library';
import { useImport } from '@/dashboard/useImport';
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  type EdgeShape,
  type TaskPriority,
  type TaskStatus,
} from '@/types/domain';
import { PRIORITY_LABELS, STATUS_LABELS } from '@/domain/tasks';
import { formatDay, todayISODay, type DateFormat } from '@/domain/time';
import { formatBytes } from '@/utilities/download';
import { cn } from '@/utilities/cn';

export const REPO_URL = 'https://github.com/IntouchKtakizawa/Foundy-Canvas';

const SECTIONS = [
  { id: 'appearance', label: 'Appearance' },
  { id: 'canvas', label: 'Canvas' },
  { id: 'planner', label: 'Planner' },
  { id: 'data', label: 'Data' },
  { id: 'about', label: 'About' },
];

const ACCENTS: Array<{ value: AccentColor; label: string; swatch: string }> = [
  { value: 'orange', label: 'Orange', swatch: '#f97316' },
  { value: 'blue', label: 'Blue', swatch: '#3b82f6' },
  { value: 'violet', label: 'Violet', swatch: '#8b5cf6' },
  { value: 'green', label: 'Green', swatch: '#22c55e' },
  { value: 'rose', label: 'Rose', swatch: '#f43f5e' },
];

export default function SettingsPage() {
  const prefs = usePreferences((s) => s.prefs);
  const set = usePreferences((s) => s.set);
  const reset = usePreferences((s) => s.reset);
  const runImport = useImport();
  const [info, setInfo] = useState<StorageInfo | null>(null);
  const [clearOpen, setClearOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);

  const refreshInfo = () => void storageInfo().then(setInfo);
  useEffect(refreshInfo, []);

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      <PageHeader title="Settings" subtitle="Preferences are stored in this browser." />
      <div className="mx-auto flex w-full max-w-5xl gap-10 px-4 py-6 md:px-6">
        <nav
          aria-label="Settings sections"
          className="sticky top-6 hidden h-fit w-40 shrink-0 md:block"
        >
          <ul className="space-y-0.5">
            {SECTIONS.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    document
                      .getElementById(s.id)
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="block rounded-md px-2 py-1.5 text-sm text-muted hover:bg-hover hover:text-fg"
                >
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0 flex-1 space-y-10">
          <Group id="appearance" title="Appearance">
            <Row label="Theme">
              <Segmented<ThemePreference>
                label="Theme"
                value={prefs.theme}
                onChange={(v) => set('theme', v)}
                options={[
                  { value: 'system', label: 'System' },
                  { value: 'light', label: 'Light' },
                  { value: 'dark', label: 'Dark' },
                ]}
              />
            </Row>
            <Row label="Accent colour">
              <div role="radiogroup" aria-label="Accent colour" className="flex gap-2">
                {ACCENTS.map((a) => (
                  <button
                    key={a.value}
                    role="radio"
                    aria-checked={prefs.accent === a.value}
                    aria-label={a.label}
                    title={a.label}
                    onClick={() => set('accent', a.value)}
                    className={cn(
                      'h-7 w-7 rounded-full border-2 transition-transform hover:scale-110',
                      prefs.accent === a.value ? 'border-fg' : 'border-transparent',
                    )}
                    style={{ background: a.swatch }}
                  />
                ))}
              </div>
            </Row>
            <Row label="Interface density">
              <Segmented<Density>
                label="Interface density"
                value={prefs.density}
                onChange={(v) => set('density', v)}
                options={[
                  { value: 'comfortable', label: 'Comfortable' },
                  { value: 'compact', label: 'Compact' },
                ]}
              />
            </Row>
            <Row
              label="Motion"
              hint="“System” follows your operating system’s reduced-motion setting."
            >
              <Segmented<MotionPreference>
                label="Motion"
                value={prefs.motion}
                onChange={(v) => set('motion', v)}
                options={[
                  { value: 'system', label: 'System' },
                  { value: 'reduce', label: 'Reduced' },
                  { value: 'full', label: 'Full' },
                ]}
              />
            </Row>
          </Group>

          <Group id="canvas" title="Canvas">
            <Row label="Grid">
              <Segmented<GridStyle>
                label="Grid"
                value={prefs.grid}
                onChange={(v) => set('grid', v)}
                options={[
                  { value: 'dots', label: 'Dots' },
                  { value: 'lines', label: 'Lines' },
                  { value: 'none', label: 'None' },
                ]}
              />
            </Row>
            <Row label="Grid density">
              <Segmented<string>
                label="Grid density"
                value={String(prefs.gridGap)}
                onChange={(v) => set('gridGap', Number(v))}
                options={[
                  { value: '16', label: 'Fine' },
                  { value: '20', label: 'Normal' },
                  { value: '32', label: 'Wide' },
                ]}
              />
            </Row>
            <Row label="Mouse wheel / trackpad scroll">
              <Segmented<'pan' | 'zoom'>
                label="Scroll behaviour"
                value={prefs.scrollBehavior}
                onChange={(v) => set('scrollBehavior', v)}
                options={[
                  { value: 'pan', label: 'Pan (pinch to zoom)' },
                  { value: 'zoom', label: 'Zoom' },
                ]}
              />
            </Row>
            <Row label="Default connection style">
              <Segmented<EdgeShape>
                label="Default connection style"
                value={prefs.defaultEdgeShape}
                onChange={(v) => set('defaultEdgeShape', v)}
                options={[
                  { value: 'curved', label: 'Curved' },
                  { value: 'straight', label: 'Straight' },
                  { value: 'orthogonal', label: 'Elbow' },
                ]}
              />
            </Row>
            <Row
              label="Mind-map direction"
              hint="Where new child ideas appear and the default for auto layout."
            >
              <Segmented<'horizontal' | 'vertical'>
                label="Mind-map direction"
                value={prefs.defaultLayout}
                onChange={(v) => set('defaultLayout', v)}
                options={[
                  { value: 'horizontal', label: 'Left to right' },
                  { value: 'vertical', label: 'Top to bottom' },
                ]}
              />
            </Row>
            <Switch
              checked={prefs.snapToGrid}
              onChange={(v) => set('snapToGrid', v)}
              label="Snap to grid"
              description="Align items to the grid while dragging."
            />
            <Switch
              checked={prefs.showMinimap}
              onChange={(v) => set('showMinimap', v)}
              label="Show minimap by default"
            />
          </Group>

          <Group id="planner" title="Planner">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Default status for new tasks">
                <Select
                  value={prefs.defaultTaskStatus}
                  onChange={(e) => set('defaultTaskStatus', e.target.value as TaskStatus)}
                >
                  {TASK_STATUSES.filter((s) => s !== 'completed').map((s) => (
                    <option key={s} value={s}>
                      {STATUS_LABELS[s]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Default priority">
                <Select
                  value={prefs.defaultTaskPriority}
                  onChange={(e) => set('defaultTaskPriority', e.target.value as TaskPriority)}
                >
                  {TASK_PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {PRIORITY_LABELS[p]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field
                label="Date format"
                hint={`Today: ${formatDay(todayISODay(), prefs.dateFormat)}`}
              >
                <Select
                  value={prefs.dateFormat}
                  onChange={(e) => set('dateFormat', e.target.value as DateFormat)}
                >
                  <option value="locale">Browser language</option>
                  <option value="iso">2026-12-31</option>
                  <option value="dmy">31/12/2026</option>
                  <option value="mdy">12/31/2026</option>
                </Select>
              </Field>
            </div>
          </Group>

          <Group id="data" title="Data">
            <div className="flex gap-3 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm">
              <HardDrive size={18} className="mt-0.5 shrink-0 text-warning" aria-hidden />
              <p className="text-fg">
                FoundyCanvas stores everything locally in this browser (IndexedDB). It is{' '}
                <strong>not a cloud backup</strong>: clearing site data, using private browsing or
                uninstalling the browser can remove your projects. Export a backup regularly.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Stat label="Projects" value={info ? String(info.projects) : '—'} />
              <Stat label="Canvas items" value={info ? String(info.nodes) : '—'} />
              <Stat
                label="Storage used"
                value={info?.usage != null ? formatBytes(info.usage) : '—'}
                hint={
                  info?.quota ? `of ~${formatBytes(info.quota)} available to this site` : undefined
                }
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                icon={<Download size={15} />}
                onClick={async () => {
                  await autosaver.flush();
                  const n = await exportBackup();
                  toast.success(`Backup of ${n} project${n === 1 ? '' : 's'} downloaded`);
                }}
              >
                Export all projects (backup)
              </Button>
              <Button icon={<FileUp size={15} />} onClick={() => void runImport()}>
                Import backup or project
              </Button>
              <Button
                icon={<ShieldCheck size={15} />}
                disabled={info?.persisted === true}
                onClick={async () => {
                  const ok = await requestPersistentStorage();
                  refreshInfo();
                  if (ok)
                    toast.success(
                      'Persistent storage granted',
                      'The browser will not clear your data automatically under storage pressure.',
                    );
                  else
                    toast.info(
                      'Not granted',
                      'Your browser decided not to grant persistent storage. Keep exporting backups.',
                    );
                }}
              >
                {info?.persisted ? 'Storage is persistent' : 'Ask browser to keep data'}
              </Button>
            </div>
            <p className="text-sm text-muted">
              Archived projects live in{' '}
              <Link to="/archived" className="underline hover:text-fg">
                Archived
              </Link>
              . Imports always create new projects; nothing existing is overwritten.
            </p>
            <div className="flex flex-wrap gap-2 border-t border-line pt-4">
              <Button icon={<RotateCcw size={15} />} onClick={() => setResetOpen(true)}>
                Reset preferences
              </Button>
              <Button
                variant="danger"
                icon={<Trash2 size={15} />}
                onClick={() => setClearOpen(true)}
              >
                Clear all local data…
              </Button>
            </div>
          </Group>

          <Group id="about" title="About">
            <div className="flex items-start gap-4">
              <LogoMark size={44} />
              <div className="space-y-1 text-sm">
                <p className="text-base font-semibold text-fg">FoundyCanvas</p>
                <p className="text-muted">From thought to action.</p>
                <p className="text-muted">
                  Version {__APP_VERSION__} · Made by DevFoundy · MIT License
                </p>
              </div>
            </div>
            <ul className="grid gap-2 text-sm sm:grid-cols-2">
              <ExtLink href={REPO_URL}>Source code on GitHub</ExtLink>
              <ExtLink href={`${REPO_URL}/blob/main/CHANGELOG.md`}>Changelog</ExtLink>
              <ExtLink href={`${REPO_URL}/issues/new?labels=bug`}>Report an issue</ExtLink>
              <ExtLink href={`${REPO_URL}/issues/new?labels=enhancement`}>
                Suggest a feature
              </ExtLink>
              <ExtLink href={`${REPO_URL}/blob/main/LICENSE`}>License (MIT)</ExtLink>
              <ExtLink href={`${REPO_URL}/blob/main/SECURITY.md`}>Security policy</ExtLink>
            </ul>
            <div className="text-sm text-muted">
              <p className="mb-1 font-medium text-fg">Privacy</p>
              <p>
                No account, no analytics, no trackers, no ads. Nothing you create leaves this device
                unless you export it yourself.
              </p>
            </div>
            <div className="text-sm text-muted">
              <p className="mb-1 font-medium text-fg">Built with open source</p>
              <p>
                React, React Flow (xyflow), Zustand, Dexie.js, Radix UI, dnd-kit, Motion, Lucide
                icons, Zod, html-to-image, Tailwind CSS, Vite and the Inter typeface. Thank you to
                their maintainers.
              </p>
            </div>
          </Group>
        </div>
      </div>

      <ConfirmDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="Reset preferences?"
        description="Appearance, canvas and planner settings return to their defaults. Your projects are not affected."
        confirmLabel="Reset"
        onConfirm={() => {
          reset();
          toast.success('Preferences reset');
        }}
      />
      <ConfirmDialog
        open={clearOpen}
        onOpenChange={setClearOpen}
        title="Delete all local data?"
        description="This permanently deletes every project, folder, template and preference stored by FoundyCanvas in this browser. It cannot be undone. Export a backup first if you want to keep anything."
        confirmLabel="Delete everything"
        danger
        requireText="DELETE"
        onConfirm={async () => {
          autosaver.untrack();
          useDocument.getState().unload();
          await clearAllData();
          try {
            localStorage.removeItem('foundycanvas:theme');
            localStorage.removeItem('foundycanvas:recent-searches');
          } catch {
            /* ignore */
          }
          reset();
          refreshInfo();
          toast.success('All local data deleted');
        }}
      />
    </div>
  );
}

function Group({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-6 space-y-4">
      <h2
        id={`${id}-title`}
        className="flex items-center gap-2 border-b border-line pb-2 text-base font-semibold text-fg"
      >
        {id === 'data' && <Database size={16} className="text-muted" aria-hidden />}
        {title}
      </h2>
      {children}
    </section>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-sm text-fg">{label}</p>
        {hint && <p className="text-xs text-muted">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-lg border border-line bg-elevated p-3">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-0.5 text-lg font-semibold tabular-nums text-fg">{value}</p>
      {hint && <p className="text-2xs text-subtle">{hint}</p>}
    </div>
  );
}

function ExtLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <li>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 text-fg hover:text-accent-text"
      >
        {children}
        <ExternalLink size={12} className="text-subtle" aria-hidden />
      </a>
    </li>
  );
}
