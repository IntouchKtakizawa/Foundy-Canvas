import { Download, FileCode2, FileImage, FileJson, FileSpreadsheet, FileText } from 'lucide-react';
import { IconButton } from '@/components/ui/Button';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuLabel,
  MenuSeparator,
  MenuTrigger,
} from '@/components/ui/Menu';
import { toast } from '@/components/ui/Toast';
import { useDocument, currentDocument } from '@/stores/documentStore';
import { projectFilename } from '@/services/library';
import { downloadDataUrl, downloadText } from '@/utilities/download';

/** Byte-order mark so Excel opens UTF-8 CSV correctly. */
const BOM = String.fromCharCode(0xfeff);

export async function runExport(
  kind: 'foundy' | 'json' | 'markdown' | 'csv' | 'png' | 'svg',
  selectionOnly = false,
) {
  const doc = currentDocument();
  if (!doc) return;
  const name = doc.project.name;
  try {
    // Exporters load on demand so they don't weigh down the initial app bundle.
    const [{ serializeDocument }, { documentToMarkdown, tasksToCsv }] = await Promise.all([
      import('@/services/projectFile'),
      import('@/services/textFormats'),
    ]);
    switch (kind) {
      case 'foundy':
        downloadText(
          serializeDocument(doc, __APP_VERSION__),
          projectFilename(name, '.foundycanvas'),
        );
        break;
      case 'json':
        downloadText(serializeDocument(doc, __APP_VERSION__), projectFilename(name, '.json'));
        break;
      case 'markdown':
        downloadText(documentToMarkdown(doc), projectFilename(name, '.md'), 'text/markdown');
        break;
      case 'csv': {
        const tasks = doc.nodes.filter((n) => n.kind === 'task');
        if (!tasks.length) {
          toast.info('No tasks to export', 'Convert ideas to tasks first.');
          return;
        }
        downloadText(
          `${BOM}${tasksToCsv(doc.nodes)}`,
          projectFilename(`${name}-tasks`, '.csv'),
          'text/csv',
        );
        break;
      }
      case 'png':
      case 'svg': {
        const { exportCanvasImage } = await import('@/canvas/exportImage');
        const url = await exportCanvasImage(kind, selectionOnly);
        if (!url) {
          toast.info('Nothing to export', 'Open the Canvas view with at least one item.');
          return;
        }
        downloadDataUrl(
          url,
          projectFilename(selectionOnly ? `${name}-selection` : name, `.${kind}`),
        );
        break;
      }
    }
    toast.success('Export ready', 'Saved to your downloads. Nothing was uploaded.');
  } catch (e) {
    toast.error('Export failed', e instanceof Error ? e.message : undefined);
  }
}

export function ExportMenu() {
  const onCanvas = useDocument((s) => s.project?.view.activeView === 'canvas');
  const hasSelection = useDocument((s) => s.selection.nodes.length > 0);
  return (
    <Menu>
      <MenuTrigger asChild>
        <IconButton label="Export">
          <Download size={16} />
        </IconButton>
      </MenuTrigger>
      <MenuContent align="end">
        <MenuLabel>Project</MenuLabel>
        <MenuItem icon={<FileCode2 />} onSelect={() => void runExport('foundy')}>
          FoundyCanvas file (.foundycanvas)
        </MenuItem>
        <MenuItem icon={<FileJson />} onSelect={() => void runExport('json')}>
          JSON
        </MenuItem>
        <MenuItem icon={<FileText />} onSelect={() => void runExport('markdown')}>
          Markdown outline
        </MenuItem>
        <MenuItem icon={<FileSpreadsheet />} onSelect={() => void runExport('csv')}>
          Tasks as CSV
        </MenuItem>
        <MenuSeparator />
        <MenuLabel>Image {onCanvas ? '' : '(Canvas view only)'}</MenuLabel>
        <MenuItem icon={<FileImage />} disabled={!onCanvas} onSelect={() => void runExport('png')}>
          PNG image
        </MenuItem>
        <MenuItem icon={<FileImage />} disabled={!onCanvas} onSelect={() => void runExport('svg')}>
          SVG image
        </MenuItem>
        {hasSelection && (
          <MenuItem
            icon={<FileImage />}
            disabled={!onCanvas}
            onSelect={() => void runExport('png', true)}
          >
            Selected items as PNG
          </MenuItem>
        )}
      </MenuContent>
    </Menu>
  );
}
