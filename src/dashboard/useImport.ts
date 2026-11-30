import { useNavigate } from 'react-router';
import { importFromFile } from '@/services/library';
import { ImportError } from '@/services/projectFile';
import { pickFile } from '@/utilities/download';
import { toast } from '@/components/ui/Toast';

export const IMPORT_ACCEPT = '.foundycanvas,.json,.md,.markdown,.txt,application/json,text/markdown';

/** Shared "Import…" action: validates the file, creates new workspaces, reports warnings honestly. */
export function useImport() {
  const navigate = useNavigate();
  return async (file?: File | null) => {
    const picked = file ?? (await pickFile(IMPORT_ACCEPT));
    if (!picked) return;
    try {
      const { projects, warnings } = await importFromFile(picked);
      if (warnings.length) {
        toast.info(
          `Imported with ${warnings.length} item${warnings.length === 1 ? '' : 's'} skipped`,
          warnings.slice(0, 3).join(' ') + (warnings.length > 3 ? ' …' : ''),
        );
      } else {
        toast.success(projects.length === 1 ? `Imported “${projects[0]!.name}”` : `Imported ${projects.length} projects`);
      }
      if (projects.length === 1) navigate(`/p/${projects[0]!.id}`);
    } catch (e) {
      toast.error('Import failed', e instanceof ImportError || e instanceof Error ? e.message : 'Unknown error.');
    }
  };
}
