import { memo, useState } from 'react';
import { Link } from 'react-router';
import {
  Archive,
  ArchiveRestore,
  Copy,
  Download,
  Folder as FolderIcon,
  FolderOutput,
  MoreHorizontal,
  Pencil,
  Star,
  Trash2,
} from 'lucide-react';
import type { Folder, Project } from '@/types/domain';
import { formatRelativeTime } from '@/domain/time';
import { cn } from '@/utilities/cn';
import { ProgressBar } from '@/components/ui/controls';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuSub,
  MenuTrigger,
} from '@/components/ui/Menu';
import { ConfirmDialog, PromptDialog } from '@/components/ui/Dialog';
import { toast } from '@/components/ui/Toast';
import * as library from '@/services/library';
import { loadDocument } from '@/storage/repository';
import { downloadText } from '@/utilities/download';
import type { ProjectSummary } from './useLibrary';

export const ProjectCard = memo(function ProjectCard({
  project,
  summary,
  folders,
}: {
  project: Project;
  summary?: ProjectSummary;
  folders: Folder[];
}) {
  const [renameOpen, setRenameOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const stats = summary?.stats;

  const exportProject = async () => {
    const [doc, { serializeDocument }] = await Promise.all([
      loadDocument(project.id),
      import('@/services/projectFile'),
    ]);
    if (!doc) return;
    downloadText(
      serializeDocument(doc, __APP_VERSION__),
      library.projectFilename(project.name, '.foundycanvas'),
    );
  };

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-lg border border-line bg-elevated transition-colors hover:border-line-strong">
      <Link
        to={`/p/${project.id}`}
        className="absolute inset-0 z-0 rounded-lg focus-visible:outline-offset-[-2px]"
        aria-label={`Open ${project.name}`}
      />
      <div className="pointer-events-none h-28 border-b border-line bg-canvas">
        <Thumbnail summary={summary} />
      </div>
      <div className="pointer-events-none flex flex-1 flex-col gap-2 p-3">
        <div className="flex items-start gap-2">
          <h3 className="min-w-0 flex-1 truncate text-sm font-semibold text-fg">{project.name}</h3>
          {project.isSample && (
            <span className="rounded bg-info/15 px-1.5 py-0.5 text-2xs font-medium text-info">
              Sample
            </span>
          )}
        </div>
        {project.description && (
          <p className="line-clamp-2 text-xs text-muted">{project.description}</p>
        )}
        <div className="mt-auto space-y-1.5 pt-1">
          {stats && stats.totalTasks > 0 ? (
            <>
              <div className="flex justify-between text-2xs text-muted">
                <span>
                  {stats.completedTasks}/{stats.totalTasks} tasks
                  {stats.overdueTasks > 0 && (
                    <span className="text-danger"> · {stats.overdueTasks} overdue</span>
                  )}
                </span>
                <span>{stats.completionPercent}%</span>
              </div>
              <ProgressBar
                value={stats.completionPercent ?? 0}
                label={`${project.name} progress`}
              />
            </>
          ) : (
            <p className="text-2xs text-subtle">
              {summary?.nodeCount ? `${summary.nodeCount} items · no tasks` : 'Empty canvas'}
            </p>
          )}
          <p className="text-2xs text-subtle">Edited {formatRelativeTime(project.updatedAt)}</p>
        </div>
      </div>

      <div className="absolute right-2 top-2 z-10 flex gap-1">
        <button
          aria-label={project.favorite ? 'Remove from favorites' : 'Add to favorites'}
          aria-pressed={project.favorite}
          onClick={() => void library.setFavorite(project.id, !project.favorite)}
          className={cn(
            'inline-flex h-7 w-7 items-center justify-center rounded-md border border-line bg-elevated/90 transition-opacity hover:text-fg',
            project.favorite
              ? 'text-warning opacity-100'
              : 'text-muted opacity-0 focus-visible:opacity-100 group-hover:opacity-100',
          )}
        >
          <Star size={14} fill={project.favorite ? 'currentColor' : 'none'} />
        </button>
        <Menu>
          <MenuTrigger asChild>
            <button
              aria-label={`Actions for ${project.name}`}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-line bg-elevated/90 text-muted opacity-0 transition-opacity hover:text-fg focus-visible:opacity-100 group-hover:opacity-100 data-[state=open]:opacity-100"
            >
              <MoreHorizontal size={14} />
            </button>
          </MenuTrigger>
          <MenuContent align="end">
            <MenuItem icon={<Pencil />} onSelect={() => setRenameOpen(true)}>
              Rename…
            </MenuItem>
            <MenuItem
              icon={<Copy />}
              onSelect={async () => {
                const copy = await library.duplicateProject(project.id);
                if (copy) toast.success('Project duplicated', copy.name);
              }}
            >
              Duplicate
            </MenuItem>
            <MenuSub label="Move to folder" icon={<FolderOutput />}>
              <MenuItem
                onSelect={() => void library.moveToFolder(project.id, null)}
                disabled={!project.folderId}
              >
                No folder
              </MenuItem>
              {folders.map((f) => (
                <MenuItem
                  key={f.id}
                  icon={<FolderIcon />}
                  disabled={project.folderId === f.id}
                  onSelect={() => void library.moveToFolder(project.id, f.id)}
                >
                  {f.name}
                </MenuItem>
              ))}
            </MenuSub>
            <MenuItem icon={<Download />} onSelect={() => void exportProject()}>
              Export file
            </MenuItem>
            <MenuSeparator />
            {project.archived ? (
              <MenuItem
                icon={<ArchiveRestore />}
                onSelect={async () => {
                  await library.setArchived(project.id, false);
                  toast.success('Project restored');
                }}
              >
                Restore
              </MenuItem>
            ) : (
              <MenuItem
                icon={<Archive />}
                onSelect={async () => {
                  await library.setArchived(project.id, true);
                  toast.action('Project archived', {
                    label: 'Undo',
                    run: () => void library.setArchived(project.id, false),
                  });
                }}
              >
                Archive
              </MenuItem>
            )}
            <MenuItem icon={<Trash2 />} danger onSelect={() => setDeleteOpen(true)}>
              Delete…
            </MenuItem>
          </MenuContent>
        </Menu>
      </div>

      <PromptDialog
        open={renameOpen}
        onOpenChange={setRenameOpen}
        title="Rename project"
        label="Project name"
        initialValue={project.name}
        onSubmit={(name) => void library.renameProject(project.id, name)}
      />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={`Delete “${project.name}”?`}
        description="This permanently removes the project and everything on its canvas from this browser. It cannot be undone. Export it first if you might need it again."
        confirmLabel="Delete permanently"
        danger
        onConfirm={async () => {
          await library.deleteProject(project.id);
          toast.info('Project deleted');
        }}
      />
    </article>
  );
});

function Thumbnail({ summary }: { summary?: ProjectSummary }) {
  const items = summary?.thumbnail ?? [];
  if (!items.length) {
    return (
      <div
        className="h-full w-full opacity-60"
        style={{
          backgroundImage:
            'radial-gradient(rgb(var(--fc-grid) / var(--fc-grid-alpha)) 1px, transparent 1px)',
          backgroundSize: '12px 12px',
        }}
      />
    );
  }
  const minX = Math.min(...items.map((i) => i.x));
  const minY = Math.min(...items.map((i) => i.y));
  const maxX = Math.max(...items.map((i) => i.x + i.w));
  const maxY = Math.max(...items.map((i) => i.y + i.h));
  const pad = 40;
  const vb = `${minX - pad} ${minY - pad} ${maxX - minX + pad * 2} ${maxY - minY + pad * 2}`;
  return (
    <svg viewBox={vb} preserveAspectRatio="xMidYMid meet" className="h-full w-full" aria-hidden>
      {items.map((it, idx) => (
        <rect
          key={idx}
          x={it.x}
          y={it.y}
          width={it.w}
          height={it.h}
          rx={10}
          className={`nc-${it.color}`}
          style={{
            fill: it.kind === 'sticky' ? 'rgb(var(--nc) / 0.35)' : 'rgb(var(--fc-elevated))',
            stroke: it.color === 'neutral' ? 'rgb(var(--fc-border-strong))' : 'rgb(var(--nc))',
            strokeWidth: 3,
            opacity: it.done ? 0.5 : 1,
          }}
        />
      ))}
    </svg>
  );
}
