import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Archive, FileUp, FolderOpen, LayoutGrid, Plus, Search, Star } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { EmptyState, Select } from '@/components/ui/controls';
import { fuzzyMatch } from '@/domain/fuzzy';
import * as library from '@/services/library';
import { ProjectCard } from './ProjectCard';
import { useLibrary } from './useLibrary';
import { useImport } from './useImport';

type Filter = 'all' | 'favorites' | 'archived' | 'folder';
type Sort = 'updated' | 'name' | 'created' | 'opened';

export function ProjectsPage({ filter }: { filter: Filter }) {
  const navigate = useNavigate();
  const { folderId } = useParams();
  const runImport = useImport();
  const { loading, projects, folders, summaries } = useLibrary();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('updated');
  const folder = folders.find((f) => f.id === folderId);

  const list = useMemo(() => {
    let items = projects.filter((p) => {
      if (filter === 'archived') return p.archived;
      if (p.archived) return false;
      if (filter === 'favorites') return p.favorite;
      if (filter === 'folder') return p.folderId === folderId;
      return true;
    });
    if (query.trim()) {
      items = items
        .map((p) => ({ p, m: fuzzyMatch(query, `${p.name} ${p.description}`) }))
        .filter((x) => x.m)
        .sort((a, b) => b.m!.score - a.m!.score)
        .map((x) => x.p);
      return items;
    }
    return [...items].sort((a, b) => {
      if (sort === 'name') return a.name.localeCompare(b.name);
      if (sort === 'created') return b.createdAt.localeCompare(a.createdAt);
      if (sort === 'opened') return (b.lastOpenedAt ?? '').localeCompare(a.lastOpenedAt ?? '');
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [projects, filter, folderId, query, sort]);

  const meta = {
    all: {
      title: 'All projects',
      icon: <LayoutGrid />,
      empty: 'No projects yet',
      hint: 'Create a project or import a .foundycanvas file.',
    },
    favorites: {
      title: 'Favorites',
      icon: <Star />,
      empty: 'No favorites yet',
      hint: 'Star a project to pin it here.',
    },
    archived: {
      title: 'Archived',
      icon: <Archive />,
      empty: 'Nothing archived',
      hint: 'Archived projects are hidden from Home but kept safely. Restore them any time.',
    },
    folder: {
      title: folder?.name ?? 'Folder',
      icon: <FolderOpen />,
      empty: 'This folder is empty',
      hint: 'Move projects here from their “…” menu.',
    },
  }[filter];

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      <PageHeader
        title={meta.title}
        subtitle={loading ? ' ' : `${list.length} project${list.length === 1 ? '' : 's'}`}
        actions={
          filter !== 'archived' && (
            <>
              <Button
                variant="secondary"
                icon={<FileUp size={15} />}
                onClick={() => void runImport()}
              >
                Import
              </Button>
              <Button
                variant="primary"
                icon={<Plus size={16} />}
                onClick={async () => {
                  const p = await library.createBlankProject(
                    'Untitled project',
                    filter === 'folder' ? (folderId ?? null) : null,
                  );
                  navigate(`/p/${p.id}`);
                }}
              >
                New project
              </Button>
            </>
          )
        }
      />
      <div className="mx-auto w-full max-w-6xl px-4 py-5 md:px-6">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search
              size={15}
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-subtle"
            />
            <input
              className="fc-input pl-8"
              placeholder="Filter projects"
              aria-label="Filter projects"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <Select
            aria-label="Sort projects"
            value={sort}
            onChange={(e) => setSort(e.target.value as Sort)}
            className="w-44"
            disabled={!!query}
          >
            <option value="updated">Last modified</option>
            <option value="opened">Last opened</option>
            <option value="created">Newest first</option>
            <option value="name">Name</option>
          </Select>
        </div>
        {!loading && list.length === 0 ? (
          <EmptyState
            icon={meta.icon}
            title={query ? 'No matching projects' : meta.empty}
            description={query ? 'Try a different search.' : meta.hint}
          />
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3">
            {list.map((p) => (
              <ProjectCard key={p.id} project={p} summary={summaries.get(p.id)} folders={folders} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
