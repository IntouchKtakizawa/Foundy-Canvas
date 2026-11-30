import { useCallback, useMemo, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Archive,
  ChevronRight,
  Folder as FolderIcon,
  FolderPlus,
  Home,
  LayoutGrid,
  LayoutTemplate,
  Monitor,
  Moon,
  MoreHorizontal,
  PanelLeftClose,
  Plus,
  Search,
  Settings,
  Star,
  Sun,
} from 'lucide-react';
import { db } from '@/storage/db';
import type { Folder, Project } from '@/types/domain';
import { usePreferences } from '@/stores/preferencesStore';
import { useUI } from '@/stores/uiStore';
import { useDocument } from '@/stores/documentStore';
import { cn } from '@/utilities/cn';
import { MOD } from '@/utilities/platform';
import { IconButton } from '@/components/ui/Button';
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@/components/ui/Menu';
import { ConfirmDialog, PromptDialog } from '@/components/ui/Dialog';
import { toast } from '@/components/ui/Toast';
import * as library from '@/services/library';
import { Wordmark } from './Logo';

const NAV = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/projects', label: 'All projects', icon: LayoutGrid },
  { to: '/favorites', label: 'Favorites', icon: Star },
  { to: '/templates', label: 'Templates', icon: LayoutTemplate },
  { to: '/archived', label: 'Archived', icon: Archive },
];

const navItem = ({ isActive }: { isActive: boolean }) =>
  cn(
    'flex h-8 items-center gap-2.5 rounded-md px-2 text-sm transition-colors',
    isActive ? 'bg-hover font-medium text-fg' : 'text-muted hover:bg-hover hover:text-fg',
  );

export function Sidebar({ mobile, onNavigate }: { mobile?: boolean; onNavigate?: () => void }) {
  const navigate = useNavigate();
  const width = usePreferences((s) => s.prefs.sidebarWidth);
  const setPref = usePreferences((s) => s.set);
  const theme = usePreferences((s) => s.prefs.theme);
  const setPaletteOpen = useUI((s) => s.setPaletteOpen);
  const projects = useLiveQuery(() => db.projects.toArray(), []) ?? [];
  const folders = useLiveQuery(() => db.folders.toArray(), []) ?? [];
  const [newFolderOpen, setNewFolderOpen] = useState(false);

  const active = projects.filter((p) => !p.archived);
  const recent = useMemo(
    () =>
      [...active]
        .filter((p) => p.lastOpenedAt)
        .sort((a, b) => (b.lastOpenedAt ?? '').localeCompare(a.lastOpenedAt ?? ''))
        .slice(0, 5),
    [active],
  );

  const createProject = async () => {
    const p = await library.createBlankProject();
    onNavigate?.();
    navigate(`/p/${p.id}`);
  };

  // Drag-to-resize (desktop only).
  const dragging = useRef(false);
  const onResizeStart = useCallback(
    (e: React.PointerEvent) => {
      dragging.current = true;
      const startX = e.clientX;
      const startW = width;
      const move = (ev: PointerEvent) => {
        if (!dragging.current) return;
        setPref('sidebarWidth', Math.max(200, Math.min(420, startW + ev.clientX - startX)));
      };
      const up = () => {
        dragging.current = false;
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
    },
    [setPref, width],
  );

  const cycleTheme = () =>
    setPref('theme', theme === 'system' ? 'light' : theme === 'light' ? 'dark' : 'system');
  const ThemeIcon = theme === 'system' ? Monitor : theme === 'light' ? Sun : Moon;

  return (
    <nav
      aria-label="Primary"
      className="relative flex h-full shrink-0 flex-col border-r border-line bg-surface"
      style={{ width: mobile ? 280 : width }}
    >
      <div className="flex h-12 items-center justify-between gap-2 px-3">
        <NavLink
          to="/"
          onClick={onNavigate}
          className="min-w-0 rounded-md focus-visible:outline-offset-4"
        >
          <Wordmark />
        </NavLink>
        {!mobile && (
          <IconButton
            label="Collapse sidebar"
            size="sm"
            onClick={() => setPref('sidebarCollapsed', true)}
            tooltipSide="right"
          >
            <PanelLeftClose size={16} />
          </IconButton>
        )}
      </div>

      <div className="flex flex-col gap-1 px-2 pb-2">
        <button
          onClick={createProject}
          className="flex h-8 items-center gap-2 rounded-md bg-accent-fill px-2.5 text-sm font-medium text-accent-on shadow-sm transition-colors hover:bg-accent-fill/90"
        >
          <Plus size={16} /> New project
        </button>
        <button
          onClick={() => {
            onNavigate?.();
            setPaletteOpen(true);
          }}
          className="flex h-8 items-center gap-2 rounded-md border border-line bg-elevated px-2.5 text-sm text-muted transition-colors hover:text-fg"
        >
          <Search size={15} />
          <span className="flex-1 text-left">Search</span>
          <kbd className="fc-kbd">{MOD} K</kbd>
        </button>
      </div>

      <div className="scrollbar-thin flex-1 overflow-y-auto px-2 pb-2">
        <ul className="space-y-0.5">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink to={to} end={end} className={navItem} onClick={onNavigate}>
                <Icon size={16} aria-hidden />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>

        {recent.length > 0 && (
          <Section title="Recent">
            {recent.map((p) => (
              <ProjectLink key={p.id} project={p} onNavigate={onNavigate} />
            ))}
          </Section>
        )}

        <Section
          title="Folders"
          action={
            <IconButton
              label="New folder"
              size="sm"
              onClick={() => setNewFolderOpen(true)}
              tooltipSide="right"
            >
              <FolderPlus size={14} />
            </IconButton>
          }
        >
          {folders.length === 0 && <p className="px-2 py-1 text-xs text-subtle">No folders yet.</p>}
          {[...folders]
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((f) => (
              <FolderTree
                key={f.id}
                folder={f}
                projects={active.filter((p) => p.folderId === f.id)}
                onNavigate={onNavigate}
              />
            ))}
        </Section>
      </div>

      <div className="flex items-center gap-1 border-t border-line px-2 py-2">
        <NavLink to="/settings" className={(s) => cn(navItem(s), 'flex-1')} onClick={onNavigate}>
          <Settings size={16} aria-hidden />
          Settings
        </NavLink>
        <IconButton label={`Theme: ${theme}`} onClick={cycleTheme} tooltipSide="top">
          <ThemeIcon size={16} />
        </IconButton>
      </div>

      {!mobile && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize sidebar"
          onPointerDown={onResizeStart}
          className="absolute inset-y-0 -right-1 w-2 cursor-col-resize hover:bg-accent/20"
        />
      )}

      <PromptDialog
        open={newFolderOpen}
        onOpenChange={setNewFolderOpen}
        title="New folder"
        label="Folder name"
        confirmLabel="Create"
        onSubmit={(name) => void library.createNewFolder(name)}
      />
    </nav>
  );
}

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="mt-4">
      <div className="flex h-7 items-center justify-between px-2">
        <h2 className="text-2xs font-semibold uppercase tracking-wide text-subtle">{title}</h2>
        {action}
      </div>
      <ul className="space-y-0.5">{children}</ul>
    </div>
  );
}

function ProjectLink({
  project,
  onNavigate,
  indent,
}: {
  project: Project;
  onNavigate?: () => void;
  indent?: boolean;
}) {
  return (
    <li>
      <NavLink
        to={`/p/${project.id}`}
        onClick={onNavigate}
        className={(s) => cn(navItem(s), indent && 'pl-7')}
        title={project.name}
      >
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-line-strong" aria-hidden />
        <span className="truncate">{project.name}</span>
      </NavLink>
    </li>
  );
}

function FolderTree({
  folder,
  projects,
  onNavigate,
}: {
  folder: Folder;
  projects: Project[];
  onNavigate?: () => void;
}) {
  const navigate = useNavigate();
  const [renameOpen, setRenameOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  return (
    <li>
      <div className="group flex items-center">
        <button
          className="flex h-8 min-w-0 flex-1 items-center gap-1.5 rounded-md px-1.5 text-sm text-muted hover:bg-hover hover:text-fg"
          aria-expanded={!folder.collapsed}
          onClick={() => void library.toggleFolder(folder)}
        >
          <ChevronRight
            size={14}
            className={cn('shrink-0 transition-transform', !folder.collapsed && 'rotate-90')}
          />
          <FolderIcon size={15} className="shrink-0" aria-hidden />
          <span className="truncate">{folder.name}</span>
          <span className="ml-auto text-2xs text-subtle">{projects.length}</span>
        </button>
        <Menu>
          <MenuTrigger asChild>
            <button
              aria-label={`Folder actions for ${folder.name}`}
              className="ml-0.5 inline-flex h-7 w-7 items-center justify-center rounded-md text-muted opacity-0 hover:bg-hover hover:text-fg focus-visible:opacity-100 group-hover:opacity-100 data-[state=open]:opacity-100"
            >
              <MoreHorizontal size={14} />
            </button>
          </MenuTrigger>
          <MenuContent align="start">
            <MenuItem
              icon={<Plus />}
              onSelect={async () => {
                const p = await library.createBlankProject('Untitled project', folder.id);
                onNavigate?.();
                navigate(`/p/${p.id}`);
              }}
            >
              New project in folder
            </MenuItem>
            <MenuItem icon={<LayoutGrid />} onSelect={() => navigate(`/folder/${folder.id}`)}>
              Open folder
            </MenuItem>
            <MenuItem onSelect={() => setRenameOpen(true)}>Rename…</MenuItem>
            <MenuItem danger onSelect={() => setDeleteOpen(true)}>
              Delete folder…
            </MenuItem>
          </MenuContent>
        </Menu>
      </div>
      {!folder.collapsed && (
        <ul className="space-y-0.5">
          {projects.length === 0 && <li className="py-1 pl-8 text-xs text-subtle">Empty</li>}
          {projects.map((p) => (
            <ProjectLink key={p.id} project={p} onNavigate={onNavigate} indent />
          ))}
        </ul>
      )}
      <PromptDialog
        open={renameOpen}
        onOpenChange={setRenameOpen}
        title="Rename folder"
        label="Folder name"
        initialValue={folder.name}
        onSubmit={(name) => void library.renameFolder(folder, name)}
      />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={`Delete “${folder.name}”?`}
        description="The folder is removed. Projects inside it are kept and moved to the top level."
        confirmLabel="Delete folder"
        danger
        onConfirm={async () => {
          await library.deleteFolder(folder.id);
          // The open project's in-memory record is what autosave writes, so update it too.
          const open = useDocument.getState().project;
          if (open?.folderId === folder.id) useDocument.getState().updateProject({ folderId: null });
          toast.info('Folder deleted', 'Its projects were moved to the top level.');
        }}
      />
    </li>
  );
}
