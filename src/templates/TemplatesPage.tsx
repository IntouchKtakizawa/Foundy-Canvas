import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { CheckSquare, GitFork, LayoutTemplate, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { EmptyState } from '@/components/ui/controls';
import { toast } from '@/components/ui/Toast';
import { db } from '@/storage/db';
import { deleteTemplate } from '@/storage/repository';
import * as library from '@/services/library';
import type { CustomTemplate } from '@/types/domain';
import {
  BUILT_IN_TEMPLATES,
  CATEGORY_LABELS,
  type BuiltInTemplate,
  type TemplateCategory,
  type TemplateNodeSpec,
} from './builtins';

function countSpec(spec: TemplateNodeSpec): { nodes: number; tasks: number } {
  return (spec.children ?? []).reduce(
    (acc, c) => {
      const sub = countSpec(c);
      return { nodes: acc.nodes + sub.nodes, tasks: acc.tasks + sub.tasks };
    },
    { nodes: 1, tasks: spec.kind === 'task' ? 1 : 0 },
  );
}

export default function TemplatesPage() {
  const navigate = useNavigate();
  const custom =
    useLiveQuery(() => db.templates.orderBy('createdAt').reverse().toArray(), []) ?? [];
  const [busy, setBusy] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<CustomTemplate | null>(null);

  const startFromBuiltIn = async (t: BuiltInTemplate) => {
    setBusy(t.id);
    try {
      const p = await library.createFromBuiltInTemplate(t.id);
      navigate(`/p/${p.id}`);
    } finally {
      setBusy(null);
    }
  };

  const categories = Object.keys(CATEGORY_LABELS) as TemplateCategory[];

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      <PageHeader
        title="Templates"
        subtitle="Real starting structures — branches, tasks and connections you can edit."
      />
      <div className="mx-auto w-full max-w-6xl space-y-10 px-4 py-6 md:px-6">
        <section>
          <h2 className="mb-3 text-sm font-semibold text-fg">My templates</h2>
          {custom.length === 0 ? (
            <EmptyState
              className="rounded-lg border border-dashed border-line py-8"
              icon={<LayoutTemplate />}
              title="No custom templates yet"
              description="Open any project and choose “Save as template…” from its ⋯ menu to reuse its structure."
            />
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-3">
              {custom.map((t) => (
                <article
                  key={t.id}
                  className="flex flex-col rounded-lg border border-line bg-elevated p-4"
                >
                  <h3 className="text-sm font-semibold text-fg">{t.name}</h3>
                  {t.description && (
                    <p className="mt-1 line-clamp-2 text-xs text-muted">{t.description}</p>
                  )}
                  <p className="mt-2 text-2xs text-subtle">
                    {t.nodes.length} items · {t.edges.length} connections
                  </p>
                  <div className="mt-auto flex gap-2 pt-3">
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={async () => {
                        const p = await library.createFromCustomTemplate(t);
                        navigate(`/p/${p.id}`);
                      }}
                    >
                      Use template
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={<Trash2 size={13} />}
                      aria-label={`Delete template ${t.name}`}
                      onClick={() => setToDelete(t)}
                    />
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {categories.map((cat) => (
          <section key={cat}>
            <h2 className="mb-3 text-sm font-semibold text-fg">{CATEGORY_LABELS[cat]}</h2>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-3">
              {BUILT_IN_TEMPLATES.filter((t) => t.category === cat).map((t) => {
                const counts = countSpec(t.root);
                return (
                  <article
                    key={t.id}
                    className="flex flex-col rounded-lg border border-line bg-elevated p-4 transition-colors hover:border-line-strong"
                  >
                    <h3 className="text-sm font-semibold text-fg">{t.name}</h3>
                    <p className="mt-1 text-xs text-muted">{t.description}</p>
                    <ul
                      className="mt-3 space-y-1 border-l border-line pl-3 text-xs text-muted"
                      aria-label="Main branches"
                    >
                      {(t.root.children ?? []).slice(0, 5).map((c, i) => (
                        <li key={i} className="truncate">
                          {c.title}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-3 flex items-center gap-3 text-2xs text-subtle">
                      <span className="inline-flex items-center gap-1">
                        <GitFork size={11} aria-hidden /> {counts.nodes} nodes
                      </span>
                      {counts.tasks > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <CheckSquare size={11} aria-hidden /> {counts.tasks} tasks
                        </span>
                      )}
                    </p>
                    <div className="mt-auto pt-3">
                      <Button
                        size="sm"
                        variant="primary"
                        disabled={busy === t.id}
                        onClick={() => void startFromBuiltIn(t)}
                      >
                        Use template
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ))}
      </div>
      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title={`Delete template “${toDelete?.name ?? ''}”?`}
        description="Projects created from it are not affected. This cannot be undone."
        confirmLabel="Delete template"
        danger
        onConfirm={async () => {
          if (toDelete) await deleteTemplate(toDelete.id);
          toast.info('Template deleted');
        }}
      />
    </div>
  );
}
