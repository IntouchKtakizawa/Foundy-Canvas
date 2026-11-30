import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import {
  AlertCircle,
  Archive,
  Check,
  ChevronRight,
  CloudOff,
  Copy,
  Expand,
  Info,
  Keyboard,
  KanbanSquare,
  LayoutTemplate,
  List,
  Loader2,
  MoreHorizontal,
  PanelRight,
  Redo2,
  Search,
  Shrink,
  Spline,
  Undo2,
  Minimize2,
  Maximize2,
} from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { ViewKind } from '@/types/domain';
import { useDocument, currentDocument } from '@/stores/documentStore';
import { useUI } from '@/stores/uiStore';
import { useSaveStatus, autosaver } from '@/storage/autosave';
import { db } from '@/storage/db';
import { IconButton, Button } from '@/components/ui/Button';
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@/components/ui/Menu';
import { Dialog } from '@/components/ui/Dialog';
import { Field } from '@/components/ui/controls';
import { Tip } from '@/components/ui/Tooltip';
import { toast } from '@/components/ui/Toast';
import { NavToggle } from '@/components/layout/PageHeader';
import { formatRelativeTime } from '@/domain/time';
import * as library from '@/services/library';
import { cn } from '@/utilities/cn';
import { ExportMenu } from './ExportMenu';

const VIEWS: Array<{ value: ViewKind; label: string; icon: typeof Spline }> = [
  { value: 'canvas', label: 'Canvas', icon: Spline },
  { value: 'kanban', label: 'Board', icon: KanbanSquare },
  { value: 'list', label: 'List', icon: List },
];

export function TopBar() {
  const navigate = useNavigate();
  const project = useDocument((s) => s.project)!;
  const updateProject = useDocument((s) => s.updateProject);
  const canUndo = useDocument((s) => s.past.length > 0);
  const canRedo = useDocument((s) => s.future.length > 0);
  const undo = useDocument((s) => s.undo);
  const redo = useDocument((s) => s.redo);
  const focusMode = useUI((s) => s.focusMode);
  const setFocusMode = useUI((s) => s.setFocusMode);
  const inspectorOpen = useUI((s) => s.inspectorOpen);
  const setInspectorOpen = useUI((s) => s.setInspectorOpen);
  const setPaletteOpen = useUI((s) => s.setPaletteOpen);
  const setShortcutsOpen = useUI((s) => s.setShortcutsOpen);
  const folder = useLiveQuery(
    () => (project.folderId ? db.folders.get(project.folderId) : undefined),
    [project.folderId],
  );
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const fullscreen = useFullscreen();

  const setView = (v: ViewKind) => updateProject({ view: { ...project.view, activeView: v } });

  return (
    <header className="flex h-12 shrink-0 items-center gap-1 border-b border-line bg-canvas px-2 md:gap-2 md:px-3">
      {!focusMode && <NavToggle />}

      <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1 text-sm">
        <Link to="/projects" className="hidden shrink-0 text-muted hover:text-fg lg:inline">
          Projects
        </Link>
        {folder && (
          <>
            <ChevronRight size={14} className="hidden shrink-0 text-subtle lg:block" aria-hidden />
            <Link
              to={`/folder/${folder.id}`}
              className="hidden max-w-[140px] truncate text-muted hover:text-fg lg:inline"
            >
              {folder.name}
            </Link>
          </>
        )}
        <ChevronRight size={14} className="hidden shrink-0 text-subtle lg:block" aria-hidden />
        <ProjectTitle name={project.name} onRename={(name) => updateProject({ name })} />
        {project.isSample && (
          <span className="hidden shrink-0 rounded bg-info/15 px-1.5 py-0.5 text-2xs font-medium text-info sm:inline">
            Sample
          </span>
        )}
      </nav>

      <SaveIndicator />

      <div className="ml-1 hidden items-center sm:flex">
        <IconButton label="Undo" shortcut="Mod+Z" disabled={!canUndo} onClick={undo}>
          <Undo2 size={16} />
        </IconButton>
        <IconButton label="Redo" shortcut="Mod+Shift+Z" disabled={!canRedo} onClick={redo}>
          <Redo2 size={16} />
        </IconButton>
      </div>

      <div className="flex-1" />

      <div
        role="tablist"
        aria-label="View"
        className="flex rounded-md border border-line bg-surface p-0.5"
      >
        {VIEWS.map(({ value, label, icon: Icon }) => (
          <Tip key={value} label={`${label} view`}>
            <button
              role="tab"
              aria-selected={project.view.activeView === value}
              aria-label={`${label} view`}
              onClick={() => setView(value)}
              className={cn(
                'flex h-7 items-center gap-1.5 rounded px-2 text-sm font-medium transition-colors',
                project.view.activeView === value
                  ? 'bg-elevated text-fg shadow-sm'
                  : 'text-muted hover:text-fg',
              )}
            >
              <Icon size={15} aria-hidden />
              <span className="hidden md:inline">{label}</span>
            </button>
          </Tip>
        ))}
      </div>

      <div className="flex-1" />

      <IconButton label="Search & commands" shortcut="Mod+K" onClick={() => setPaletteOpen(true)}>
        <Search size={16} />
      </IconButton>
      <ExportMenu />
      <IconButton
        label={focusMode ? 'Exit distraction-free mode' : 'Distraction-free mode'}
        shortcut="Mod+Shift+F"
        active={focusMode}
        className="hidden sm:inline-flex"
        onClick={() => setFocusMode(!focusMode)}
      >
        {focusMode ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
      </IconButton>
      <IconButton
        label={inspectorOpen ? 'Hide details panel' : 'Show details panel'}
        active={inspectorOpen}
        onClick={() => setInspectorOpen(!inspectorOpen)}
      >
        <PanelRight size={16} />
      </IconButton>
      <Menu>
        <MenuTrigger asChild>
          <IconButton label="Project options">
            <MoreHorizontal size={16} />
          </IconButton>
        </MenuTrigger>
        <MenuContent align="end">
          <MenuItem icon={<Info />} onSelect={() => setDetailsOpen(true)}>
            Project details…
          </MenuItem>
          <MenuItem icon={<LayoutTemplate />} onSelect={() => setTemplateOpen(true)}>
            Save as template…
          </MenuItem>
          <MenuItem
            icon={<Copy />}
            onSelect={async () => {
              await autosaver.flush();
              const copy = await library.duplicateProject(project.id);
              if (copy) {
                toast.success('Project duplicated');
                navigate(`/p/${copy.id}`);
              }
            }}
          >
            Duplicate project
          </MenuItem>
          <MenuItem
            icon={fullscreen.active ? <Shrink /> : <Expand />}
            onSelect={fullscreen.toggle}
            disabled={!fullscreen.supported}
          >
            {fullscreen.active ? 'Exit full screen' : 'Full screen'}
          </MenuItem>
          <MenuItem icon={<Keyboard />} shortcut="?" onSelect={() => setShortcutsOpen(true)}>
            Keyboard shortcuts
          </MenuItem>
          <MenuSeparator />
          <MenuItem
            icon={<Archive />}
            onSelect={async () => {
              await autosaver.flush();
              await library.setArchived(project.id, true);
              toast.action('Project archived', {
                label: 'Undo',
                run: () => void library.setArchived(project.id, false),
              });
              navigate('/');
            }}
          >
            Archive project
          </MenuItem>
        </MenuContent>
      </Menu>

      <ProjectDetailsDialog open={detailsOpen} onOpenChange={setDetailsOpen} />
      <SaveTemplateDialog open={templateOpen} onOpenChange={setTemplateOpen} />
    </header>
  );
}

function ProjectTitle({ name, onRename }: { name: string; onRename: (name: string) => void }) {
  const [value, setValue] = useState(name);
  const [lastName, setLastName] = useState(name);
  if (name !== lastName) {
    setLastName(name);
    setValue(name);
  }
  const commit = () => {
    const trimmed = value.trim();
    if (!trimmed) setValue(name);
    else if (trimmed !== name) onRename(trimmed.slice(0, 200));
  };
  return (
    <input
      aria-label="Project name"
      value={value}
      size={Math.max(8, Math.min(40, value.length + 1))}
      onChange={(e) => setValue(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key === 'Escape') {
          setValue(name);
          e.currentTarget.blur();
        }
      }}
      className="min-w-[5.5rem] max-w-[40vw] truncate rounded-md border border-transparent bg-transparent px-1.5 py-1 text-sm font-semibold text-fg hover:border-line focus:border-accent focus:outline-none focus-visible:outline-none"
    />
  );
}

function SaveIndicator() {
  const { status, error, lastSavedAt } = useSaveStatus();
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, []);
  const content = {
    idle: { icon: <Check size={14} />, text: 'Saved', tone: 'text-subtle' },
    saved: { icon: <Check size={14} />, text: 'Saved', tone: 'text-subtle' },
    unsaved: {
      icon: <Loader2 size={14} className="opacity-60" />,
      text: 'Unsaved',
      tone: 'text-muted',
    },
    saving: {
      icon: <Loader2 size={14} className="animate-spin" />,
      text: 'Saving…',
      tone: 'text-muted',
    },
    error: { icon: <CloudOff size={14} />, text: 'Not saved', tone: 'text-danger' },
  }[status];
  const label =
    status === 'error'
      ? `Changes could not be saved: ${error}`
      : status === 'saved' && lastSavedAt
        ? `Saved to this browser ${formatRelativeTime(lastSavedAt)}`
        : `${content.text} — stored locally in this browser`;
  return (
    <Tip label={label}>
      <button
        type="button"
        aria-live="polite"
        aria-label={label}
        onClick={() => status === 'error' && void autosaver.flush()}
        className={cn(
          'flex h-7 shrink-0 items-center gap-1 rounded-md px-1.5 text-xs',
          content.tone,
          status === 'error' && 'hover:bg-hover',
        )}
      >
        {status === 'error' ? <AlertCircle size={14} /> : content.icon}
        <span className="hidden lg:inline">
          {status === 'error' ? 'Not saved — retry' : content.text}
        </span>
      </button>
    </Tip>
  );
}

function useFullscreen() {
  const [active, setActive] = useState(!!document.fullscreenElement);
  useEffect(() => {
    const on = () => setActive(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);
  return {
    active,
    supported: !!document.documentElement.requestFullscreen,
    toggle: () => {
      if (document.fullscreenElement) void document.exitFullscreen();
      else
        void document.documentElement
          .requestFullscreen?.()
          .catch(() => toast.error('Full screen is not available here.'));
    },
  };
}

function ProjectDetailsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const project = useDocument((s) => s.project)!;
  const updateProject = useDocument((s) => s.updateProject);
  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description);
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (o) {
          setName(project.name);
          setDescription(project.description);
        }
        onOpenChange(o);
      }}
      title="Project details"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={!name.trim()}
            onClick={() => {
              updateProject({
                name: name.trim().slice(0, 200),
                description: description.slice(0, 2000),
              });
              onOpenChange(false);
            }}
          >
            Save
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Name">
          <input
            className="fc-input"
            value={name}
            maxLength={200}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Field label="Description">
          <textarea
            className="fc-textarea"
            rows={4}
            value={description}
            maxLength={2000}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>
        <p className="text-xs text-subtle">
          Created {formatRelativeTime(project.createdAt)} · Last edited{' '}
          {formatRelativeTime(project.updatedAt)}
        </p>
      </div>
    </Dialog>
  );
}

function SaveTemplateDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const project = useDocument((s) => s.project)!;
  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState('');
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (o) {
          setName(project.name);
          setDescription(project.description);
        }
        onOpenChange(o);
      }}
      title="Save as template"
      description="Saves a copy of this canvas to Templates → My templates. Future edits to this project don't change the template."
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={!name.trim()}
            onClick={async () => {
              const doc = currentDocument();
              if (!doc) return;
              await library.saveAsTemplate(
                doc,
                name.trim().slice(0, 120),
                description.slice(0, 500),
              );
              toast.success('Template saved', 'Find it under Templates → My templates.');
              onOpenChange(false);
            }}
          >
            Save template
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Template name">
          <input
            className="fc-input"
            value={name}
            maxLength={120}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Field label="Description">
          <textarea
            className="fc-textarea"
            rows={3}
            value={description}
            maxLength={500}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>
      </div>
    </Dialog>
  );
}
