import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import * as RD from '@radix-ui/react-dialog';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowRight,
  Clock,
  Download,
  FileUp,
  FolderKanban,
  Home,
  Keyboard,
  KanbanSquare,
  LayoutTemplate,
  Lightbulb,
  List,
  Maximize2,
  Monitor,
  Moon,
  Network,
  Plus,
  Redo2,
  Search,
  Settings,
  Spline,
  SquareCheckBig,
  StickyNote,
  Sun,
  Type,
  Undo2,
} from 'lucide-react';
import { db } from '@/storage/db';
import { useDocument } from '@/stores/documentStore';
import { useUI } from '@/stores/uiStore';
import { usePreferences } from '@/stores/preferencesStore';
import { fuzzyMatch, highlightSegments } from '@/domain/fuzzy';
import { BUILT_IN_TEMPLATES } from '@/templates/builtins';
import * as library from '@/services/library';
import { addNodeAtCenter, revealNode } from '@/canvas/canvasActions';
import { runExport } from '@/features/workspace/ExportMenu';
import { useImport } from '@/dashboard/useImport';
import { cn } from '@/utilities/cn';
import { shortcutLabel } from '@/utilities/platform';

type Kind = 'command' | 'node' | 'project' | 'template';

interface PaletteItem {
  id: string;
  kind: Kind;
  title: string;
  subtitle?: string;
  icon: ReactNode;
  shortcut?: string;
  run: () => void;
}

const FILTERS: Array<{ value: Kind | 'all'; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'command', label: 'Commands' },
  { value: 'node', label: 'Nodes' },
  { value: 'project', label: 'Projects' },
  { value: 'template', label: 'Templates' },
];

const RECENT_KEY = 'foundycanvas:recent-searches';

function loadRecent(): string[] {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') as string[];
  } catch {
    return [];
  }
}

function saveRecent(q: string) {
  const query = q.trim();
  if (!query) return;
  try {
    const next = [query, ...loadRecent().filter((r) => r !== query)].slice(0, 6);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    /* optional */
  }
}

export default function CommandPalette() {
  const open = useUI((s) => s.paletteOpen);
  const setOpen = useUI((s) => s.setPaletteOpen);
  return (
    <RD.Root open={open} onOpenChange={setOpen}>
      <RD.Portal>
        <RD.Overlay className="fixed inset-0 z-50 bg-black/30 animate-fade-in" />
        <RD.Content
          aria-describedby={undefined}
          className="fixed left-1/2 top-[14vh] z-50 w-[calc(100vw-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-xl border border-line bg-elevated shadow-pop animate-pop-in focus:outline-none"
        >
          <RD.Title className="sr-only">Search and commands</RD.Title>
          {open && <PaletteBody close={() => setOpen(false)} />}
        </RD.Content>
      </RD.Portal>
    </RD.Root>
  );
}

function PaletteBody({ close }: { close: () => void }) {
  const navigate = useNavigate();
  const runImport = useImport();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Kind | 'all'>('all');
  const [active, setActive] = useState(0);
  const [recent] = useState(loadRecent);
  const listRef = useRef<HTMLDivElement>(null);
  const projectsQuery = useLiveQuery(() => db.projects.toArray(), []);
  const projects = useMemo(() => projectsQuery ?? [], [projectsQuery]);
  // Nodes of every project, so search works from anywhere (the open project uses live store data instead).
  const storedNodesQuery = useLiveQuery(() => db.nodes.toArray(), []);
  const storedNodes = useMemo(() => storedNodesQuery ?? [], [storedNodesQuery]);
  const doc = useDocument((s) => s.project);
  const nodes = useDocument((s) => s.nodes);
  const setTheme = usePreferences((s) => s.set);

  const items = useMemo<PaletteItem[]>(() => {
    const out: PaletteItem[] = [];
    const cmd = (
      id: string,
      title: string,
      icon: ReactNode,
      run: () => void,
      shortcut?: string,
      subtitle?: string,
    ) => out.push({ id: `cmd:${id}`, kind: 'command', title, icon, run, shortcut, subtitle });

    cmd('new-project', 'New project', <Plus />, async () => {
      const p = await library.createBlankProject();
      navigate(`/p/${p.id}`);
    });
    if (doc) {
      const s = useDocument.getState();
      const setView = (v: 'canvas' | 'kanban' | 'list') =>
        s.updateProject({ view: { ...s.project!.view, activeView: v } });
      const onCanvas = doc.view.activeView === 'canvas';
      if (onCanvas) {
        cmd('add-idea', 'Add idea', <Lightbulb />, () => addNodeAtCenter('idea'), 'I');
        cmd('add-task', 'Add task', <SquareCheckBig />, () => addNodeAtCenter('task'), 'T');
        cmd('add-sticky', 'Add sticky note', <StickyNote />, () => addNodeAtCenter('sticky'), 'N');
        cmd('add-text', 'Add text', <Type />, () => addNodeAtCenter('text'), 'X');
        cmd('layout-h', 'Auto layout: horizontal tree', <Network />, () =>
          s.autoLayout('horizontal'),
        );
        cmd('layout-v', 'Auto layout: vertical tree', <Network />, () => s.autoLayout('vertical'));
        cmd('layout-r', 'Auto layout: radial', <Network />, () => s.autoLayout('radial'));
      }
      cmd('view-canvas', 'Switch to Canvas view', <Spline />, () => setView('canvas'));
      cmd('view-kanban', 'Switch to Board view', <KanbanSquare />, () => setView('kanban'));
      cmd('view-list', 'Switch to List view', <List />, () => setView('list'));
      cmd('undo', 'Undo', <Undo2 />, () => s.undo(), 'Mod+Z');
      cmd('redo', 'Redo', <Redo2 />, () => s.redo(), 'Mod+Shift+Z');
      cmd(
        'export-file',
        'Export project file (.foundycanvas)',
        <Download />,
        () => void runExport('foundy'),
      );
      cmd('export-md', 'Export as Markdown', <Download />, () => void runExport('markdown'));
      cmd('export-csv', 'Export tasks as CSV', <Download />, () => void runExport('csv'));
      if (onCanvas)
        cmd('export-png', 'Export canvas as PNG', <Download />, () => void runExport('png'));
      cmd(
        'focus',
        'Toggle distraction-free mode',
        <Maximize2 />,
        () => useUI.getState().setFocusMode(!useUI.getState().focusMode),
        'Mod+Shift+F',
      );
    }
    cmd('import', 'Import project…', <FileUp />, () => void runImport());
    cmd('theme-light', 'Theme: Light', <Sun />, () => setTheme('theme', 'light'));
    cmd('theme-dark', 'Theme: Dark', <Moon />, () => setTheme('theme', 'dark'));
    cmd('theme-system', 'Theme: System', <Monitor />, () => setTheme('theme', 'system'));
    cmd('home', 'Go to Home', <Home />, () => navigate('/'));
    cmd('templates', 'Browse templates', <LayoutTemplate />, () => navigate('/templates'));
    cmd('settings', 'Open settings', <Settings />, () => navigate('/settings'));
    cmd(
      'shortcuts',
      'Keyboard shortcuts',
      <Keyboard />,
      () => useUI.getState().setShortcutsOpen(true),
      '?',
    );

    if (doc) {
      for (const n of Object.values(nodes)) {
        const title =
          n.kind === 'sticky' ? (n.description.split('\n')[0]?.slice(0, 80) ?? '') : n.title;
        if (!title.trim()) continue;
        out.push({
          id: `node:${n.id}`,
          kind: 'node',
          title,
          subtitle:
            n.kind === 'task'
              ? 'Task'
              : n.kind === 'sticky'
                ? 'Note'
                : n.kind === 'text'
                  ? 'Text'
                  : 'Idea',
          icon:
            n.kind === 'task' ? (
              <SquareCheckBig />
            ) : n.kind === 'sticky' ? (
              <StickyNote />
            ) : n.kind === 'text' ? (
              <Type />
            ) : (
              <Lightbulb />
            ),
          run: () => {
            const s = useDocument.getState();
            if (s.project && s.project.view.activeView !== 'canvas')
              s.updateProject({ view: { ...s.project.view, activeView: 'canvas' } });
            setTimeout(() => revealNode(n.id), 80);
          },
        });
      }
    }
    const projectNames = new Map(projects.filter((p) => !p.archived).map((p) => [p.id, p.name]));
    for (const n of storedNodes) {
      if (n.projectId === doc?.id) continue;
      const projectName = projectNames.get(n.projectId);
      const title =
        n.kind === 'sticky' ? (n.description.split('\n')[0]?.slice(0, 80) ?? '') : n.title;
      if (!projectName || !title.trim()) continue;
      out.push({
        id: `node:${n.id}`,
        kind: 'node',
        title,
        subtitle: projectName,
        icon:
          n.kind === 'task' ? (
            <SquareCheckBig />
          ) : n.kind === 'sticky' ? (
            <StickyNote />
          ) : n.kind === 'text' ? (
            <Type />
          ) : (
            <Lightbulb />
          ),
        run: () => navigate(`/p/${n.projectId}?node=${n.id}`),
      });
    }
    for (const p of projects) {
      if (p.id === doc?.id) continue;
      out.push({
        id: `project:${p.id}`,
        kind: 'project',
        title: p.name,
        subtitle: p.archived ? 'Archived project' : 'Project',
        icon: <FolderKanban />,
        run: () => navigate(`/p/${p.id}`),
      });
    }
    for (const t of BUILT_IN_TEMPLATES) {
      out.push({
        id: `template:${t.id}`,
        kind: 'template',
        title: t.name,
        subtitle: 'New project from template',
        icon: <LayoutTemplate />,
        run: async () => {
          const p = await library.createFromBuiltInTemplate(t.id);
          navigate(`/p/${p.id}`);
        },
      });
    }
    return out;
  }, [doc, nodes, projects, storedNodes, navigate, runImport, setTheme]);

  const results = useMemo(() => {
    const pool = filter === 'all' ? items : items.filter((i) => i.kind === filter);
    if (!query.trim()) {
      // Without a query: commands first, then nodes; keep it short.
      return pool.slice(0, 40).map((item) => ({ item, indices: [] as number[] }));
    }
    return pool
      .map((item) => ({ item, m: fuzzyMatch(query, item.title) }))
      .filter((r) => r.m)
      .sort(
        (a, b) =>
          b.m!.score -
          a.m!.score +
          (a.item.kind === 'command' ? -2 : 0) -
          (b.item.kind === 'command' ? -2 : 0),
      )
      .slice(0, 50)
      .map((r) => ({ item: r.item, indices: r.m!.indices }));
  }, [items, query, filter]);

  useEffect(() => setActive(0), [query, filter]);
  useEffect(() => {
    listRef.current
      ?.querySelector(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const choose = (idx: number) => {
    const r = results[idx];
    if (!r) return;
    saveRecent(query);
    close();
    // Run after the dialog closes so focus can move to the target.
    setTimeout(() => r.item.run(), 0);
  };

  return (
    <div
      onKeyDown={(e) => {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setActive((a) => Math.min(results.length - 1, a + 1));
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          setActive((a) => Math.max(0, a - 1));
        } else if (e.key === 'Enter') {
          e.preventDefault();
          choose(active);
        } else if (e.key === 'Tab') {
          e.preventDefault();
          const idx = FILTERS.findIndex((f) => f.value === filter);
          setFilter(FILTERS[(idx + (e.shiftKey ? FILTERS.length - 1 : 1)) % FILTERS.length]!.value);
        }
      }}
    >
      <div className="flex items-center gap-2 border-b border-line px-3">
        <Search size={16} className="text-muted" aria-hidden />
        <input
          autoFocus
          role="combobox"
          aria-expanded
          aria-controls="palette-results"
          aria-activedescendant={results[active] ? `palette-${active}` : undefined}
          aria-label="Search projects, nodes and commands"
          placeholder="Search projects, nodes and commands…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="h-12 flex-1 bg-transparent text-[15px] outline-none placeholder:text-subtle focus-visible:outline-none"
        />
        <kbd className="fc-kbd">Esc</kbd>
      </div>
      <div
        role="tablist"
        aria-label="Filter results"
        className="flex gap-1 border-b border-line px-2 py-1.5"
      >
        {FILTERS.map((f) => (
          <button
            key={f.value}
            role="tab"
            aria-selected={filter === f.value}
            onClick={() => setFilter(f.value)}
            className={cn(
              'rounded-md px-2 py-1 text-xs font-medium transition-colors',
              filter === f.value ? 'bg-hover text-fg' : 'text-muted hover:text-fg',
            )}
          >
            {f.label}
          </button>
        ))}
        <span className="ml-auto hidden items-center text-2xs text-subtle sm:flex">
          Tab to switch filter
        </span>
      </div>
      {!query && recent.length > 0 && (
        <div className="flex flex-wrap items-center gap-1 border-b border-line px-3 py-2">
          <Clock size={12} className="text-subtle" aria-hidden />
          <span className="mr-1 text-2xs text-subtle">Recent</span>
          {recent.map((r) => (
            <button
              key={r}
              onClick={() => setQuery(r)}
              className="rounded bg-surface px-1.5 py-0.5 text-xs text-muted hover:text-fg"
            >
              {r}
            </button>
          ))}
        </div>
      )}
      <div
        ref={listRef}
        id="palette-results"
        role="listbox"
        aria-label="Results"
        className="scrollbar-thin max-h-[52vh] overflow-y-auto p-1.5"
      >
        {results.length === 0 && (
          <p className="px-3 py-8 text-center text-sm text-muted">No results for “{query}”.</p>
        )}
        {results.map(({ item, indices }, idx) => (
          <div
            key={item.id}
            id={`palette-${idx}`}
            data-index={idx}
            role="option"
            aria-selected={idx === active}
            onMouseMove={() => setActive(idx)}
            onClick={() => choose(idx)}
            className={cn(
              'flex h-10 cursor-default items-center gap-3 rounded-md px-2.5 text-sm',
              idx === active ? 'bg-hover text-fg' : 'text-fg',
            )}
          >
            <span className="flex w-4 justify-center text-muted [&>svg]:h-4 [&>svg]:w-4">
              {item.icon}
            </span>
            <span className="min-w-0 flex-1 truncate">
              {highlightSegments(item.title, indices).map((seg, i) =>
                seg.match ? (
                  <mark key={i} className="rounded-sm bg-accent/20 text-fg">
                    {seg.text}
                  </mark>
                ) : (
                  <span key={i}>{seg.text}</span>
                ),
              )}
            </span>
            {item.subtitle && <span className="shrink-0 text-xs text-subtle">{item.subtitle}</span>}
            {item.shortcut && <kbd className="fc-kbd">{shortcutLabel(item.shortcut)}</kbd>}
            {idx === active && <ArrowRight size={14} className="shrink-0 text-muted" aria-hidden />}
          </div>
        ))}
      </div>
    </div>
  );
}
