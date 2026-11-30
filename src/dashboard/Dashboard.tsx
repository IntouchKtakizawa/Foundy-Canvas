import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router';
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  FileUp,
  HardDrive,
  LayoutTemplate,
  Plus,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';

import { PageHeader } from '@/components/layout/PageHeader';
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@/components/ui/Menu';
import { describeDue, todayISODay, daysBetween } from '@/domain/time';
import { PRIORITY_LABELS } from '@/domain/tasks';
import { BUILT_IN_TEMPLATES } from '@/templates/builtins';
import * as library from '@/services/library';
import { cn } from '@/utilities/cn';
import { ProjectCard } from './ProjectCard';
import { useLibrary } from './useLibrary';
import { useImport } from './useImport';

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

const FEATURED_TEMPLATES = [
  'product-roadmap',
  'igcse-revision',
  'game-dev-roadmap',
  'weekly-planning',
];

export function Dashboard() {
  const navigate = useNavigate();
  const runImport = useImport();
  const { loading, projects, folders, summaries, tasks } = useLibrary();
  const active = projects.filter((p) => !p.archived);

  const recent = useMemo(
    () =>
      [...active]
        .filter((p) => p.lastOpenedAt)
        .sort((a, b) => (b.lastOpenedAt ?? '').localeCompare(a.lastOpenedAt ?? ''))
        .slice(0, 4),
    [active],
  );
  const modified = useMemo(
    () => [...active].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 8),
    [active],
  );
  const favorites = active.filter((p) => p.favorite);

  const today = todayISODay();
  const deadlines = useMemo(
    () =>
      tasks
        .filter(
          ({ task }) =>
            task.task.status !== 'completed' &&
            task.task.dueDate &&
            daysBetween(today, task.task.dueDate) <= 14,
        )
        .sort((a, b) => a.task.task.dueDate!.localeCompare(b.task.task.dueDate!))
        .slice(0, 8),
    [tasks, today],
  );

  const newBlank = async () => {
    const p = await library.createBlankProject();
    navigate(`/p/${p.id}`);
  };

  const actions = (
    <>
      <Button variant="secondary" icon={<FileUp size={15} />} onClick={() => void runImport()}>
        Import
      </Button>
      <Menu>
        <MenuTrigger asChild>
          <Button variant="primary" icon={<Plus size={16} />}>
            New
          </Button>
        </MenuTrigger>
        <MenuContent align="end">
          <MenuItem icon={<Plus />} onSelect={() => void newBlank()}>
            Blank project
          </MenuItem>
          <MenuItem icon={<LayoutTemplate />} onSelect={() => navigate('/templates')}>
            From a template…
          </MenuItem>
          <MenuSeparator />
          <MenuItem
            icon={<Sparkles />}
            onSelect={async () => {
              const p = await library.createSampleProject();
              navigate(`/p/${p.id}`);
            }}
          >
            Sample project
          </MenuItem>
        </MenuContent>
      </Menu>
    </>
  );

  if (!loading && projects.length === 0) {
    return (
      <div className="flex h-full flex-col overflow-y-auto">
        <PageHeader title={greeting()} subtitle="From thought to action." actions={actions} />
        <div className="mx-auto w-full max-w-3xl px-4 py-10 md:px-6">
          <div className="rounded-xl border border-line bg-elevated p-6 md:p-8">
            <h2 className="text-base font-semibold text-fg">Start your first workspace</h2>
            <p className="mt-1 max-w-prose text-sm text-muted">
              Brainstorm on an infinite canvas, branch ideas into a mind map, then turn them into
              tasks you can track on a board or list — all in one place.
            </p>
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <StartCard
                icon={<Plus size={18} />}
                title="Blank project"
                text="An empty canvas."
                onClick={() => void newBlank()}
              />
              <StartCard
                icon={<LayoutTemplate size={18} />}
                title="Use a template"
                text="Roadmaps, revision, stories…"
                onClick={() => navigate('/templates')}
              />
              <StartCard
                icon={<Sparkles size={18} />}
                title="Open a sample"
                text="Labelled sample content you can delete."
                onClick={async () => {
                  const p = await library.createSampleProject();
                  navigate(`/p/${p.id}`);
                }}
              />
            </div>
          </div>
          <StorageNote />
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      <PageHeader title={greeting()} subtitle="From thought to action." actions={actions} />
      <div className="mx-auto w-full max-w-6xl space-y-10 px-4 py-6 md:px-6">
        {recent.length > 0 && (
          <Section title="Continue where you left off">
            <CardGrid>
              {recent.map((p) => (
                <ProjectCard
                  key={p.id}
                  project={p}
                  summary={summaries.get(p.id)}
                  folders={folders}
                />
              ))}
            </CardGrid>
          </Section>
        )}

        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-10">
            {favorites.length > 0 && (
              <Section title="Favorites" link={{ to: '/favorites', label: 'View all' }}>
                <CardGrid narrow>
                  {favorites.slice(0, 4).map((p) => (
                    <ProjectCard
                      key={p.id}
                      project={p}
                      summary={summaries.get(p.id)}
                      folders={folders}
                    />
                  ))}
                </CardGrid>
              </Section>
            )}
            <Section title="Recently modified" link={{ to: '/projects', label: 'All projects' }}>
              {modified.length ? (
                <CardGrid narrow>
                  {modified.map((p) => (
                    <ProjectCard
                      key={p.id}
                      project={p}
                      summary={summaries.get(p.id)}
                      folders={folders}
                    />
                  ))}
                </CardGrid>
              ) : (
                <p className="text-sm text-muted">Every project is archived.</p>
              )}
            </Section>
          </div>

          <aside className="space-y-10">
            <Section title="Upcoming deadlines">
              {deadlines.length === 0 ? (
                <div className="rounded-lg border border-dashed border-line px-4 py-6 text-center">
                  <CalendarClock size={20} className="mx-auto mb-2 text-subtle" aria-hidden />
                  <p className="text-sm text-muted">Nothing due in the next two weeks.</p>
                  <p className="mt-1 text-xs text-subtle">
                    Give tasks a due date to see them here.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-elevated">
                  {deadlines.map(({ project, task }) => {
                    const overdue = daysBetween(today, task.task.dueDate!) < 0;
                    return (
                      <li key={task.id}>
                        <Link
                          to={`/p/${project.id}?node=${task.id}`}
                          className="flex items-start gap-3 px-3 py-2.5 transition-colors hover:bg-hover"
                        >
                          {overdue ? (
                            <AlertCircle
                              size={15}
                              className="mt-0.5 shrink-0 text-danger"
                              aria-label="Overdue"
                            />
                          ) : (
                            <CalendarClock
                              size={15}
                              className="mt-0.5 shrink-0 text-muted"
                              aria-hidden
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm text-fg">
                              {task.title || 'Untitled task'}
                            </p>
                            <p className="truncate text-xs text-muted">
                              {project.name}
                              {task.task.priority !== 'none' &&
                                ` · ${PRIORITY_LABELS[task.task.priority]}`}
                            </p>
                          </div>
                          <span
                            className={cn(
                              'shrink-0 text-xs',
                              overdue ? 'font-medium text-danger' : 'text-muted',
                            )}
                          >
                            {describeDue(task.task.dueDate!, today)}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Section>

            <Section title="Start from a template" link={{ to: '/templates', label: 'Browse' }}>
              <ul className="space-y-1.5">
                {FEATURED_TEMPLATES.map((id) => {
                  const tpl = BUILT_IN_TEMPLATES.find((t) => t.id === id)!;
                  return (
                    <li key={id}>
                      <button
                        className="group flex w-full items-center gap-3 rounded-lg border border-line bg-elevated px-3 py-2.5 text-left transition-colors hover:border-line-strong"
                        onClick={async () => {
                          const p = await library.createFromBuiltInTemplate(id);
                          navigate(`/p/${p.id}`);
                        }}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-fg">{tpl.name}</p>
                          <p className="truncate text-xs text-muted">{tpl.description}</p>
                        </div>
                        <ArrowRight
                          size={15}
                          className="shrink-0 text-subtle transition-transform group-hover:translate-x-0.5"
                        />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </Section>
          </aside>
        </div>
        <StorageNote />
      </div>
    </div>
  );
}

function Section({
  title,
  link,
  children,
}: {
  title: string;
  link?: { to: string; label: string };
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-sm font-semibold text-fg">{title}</h2>
        {link && (
          <Link to={link.to} className="text-xs text-muted hover:text-fg">
            {link.label}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

function CardGrid({ children, narrow }: { children: React.ReactNode; narrow?: boolean }) {
  return (
    <div
      className={cn(
        'grid gap-3',
        narrow
          ? 'grid-cols-[repeat(auto-fill,minmax(220px,1fr))]'
          : 'grid-cols-[repeat(auto-fill,minmax(240px,1fr))]',
      )}
    >
      {children}
    </div>
  );
}

function StartCard({
  icon,
  title,
  text,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex flex-col items-start gap-2 rounded-lg border border-line bg-surface p-4 text-left transition-colors hover:border-accent/60"
    >
      <span className="text-accent-text">{icon}</span>
      <span className="text-sm font-medium text-fg">{title}</span>
      <span className="text-xs text-muted">{text}</span>
    </button>
  );
}

function StorageNote() {
  return (
    <p className="mt-8 flex items-start gap-2 text-xs text-subtle">
      <HardDrive size={14} className="mt-px shrink-0" aria-hidden />
      <span>
        Your projects are stored only in this browser — no account, no cloud. Clearing site data
        removes them, so export a backup from{' '}
        <Link to="/settings" className="underline hover:text-fg">
          Settings → Data
        </Link>{' '}
        regularly.
      </span>
    </p>
  );
}
