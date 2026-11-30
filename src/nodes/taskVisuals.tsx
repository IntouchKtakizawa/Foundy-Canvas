import {
  ArrowDown,
  ArrowUp,
  ChevronsUp,
  Circle,
  CircleDashed,
  CircleDot,
  CheckCircle2,
  Eye,
  Minus,
  OctagonAlert,
  type LucideIcon,
} from 'lucide-react';
import type { TaskPriority, TaskStatus } from '@/types/domain';
import { PRIORITY_LABELS, STATUS_LABELS } from '@/domain/tasks';
import { cn } from '@/utilities/cn';

/** Status & priority always pair an icon and text with colour, so meaning never relies on colour alone. */
export const STATUS_ICON: Record<TaskStatus, LucideIcon> = {
  backlog: CircleDashed,
  todo: Circle,
  in_progress: CircleDot,
  in_review: Eye,
  completed: CheckCircle2,
  blocked: OctagonAlert,
};

export const STATUS_TONE: Record<TaskStatus, string> = {
  backlog: 'text-subtle',
  todo: 'text-muted',
  in_progress: 'text-info',
  in_review: 'text-warning',
  completed: 'text-success',
  blocked: 'text-danger',
};

export const PRIORITY_ICON: Record<TaskPriority, LucideIcon> = {
  none: Minus,
  low: ArrowDown,
  medium: ArrowUp,
  high: ChevronsUp,
  urgent: OctagonAlert,
};

export const PRIORITY_TONE: Record<TaskPriority, string> = {
  none: 'text-subtle',
  low: 'text-muted',
  medium: 'text-info',
  high: 'text-warning',
  urgent: 'text-danger',
};

export function StatusBadge({ status, compact }: { status: TaskStatus; compact?: boolean }) {
  const Icon = STATUS_ICON[status];
  return (
    <span
      className={cn('inline-flex items-center gap-1 text-2xs font-medium', STATUS_TONE[status])}
    >
      <Icon size={12} aria-hidden />
      {compact ? <span className="sr-only">{STATUS_LABELS[status]}</span> : STATUS_LABELS[status]}
    </span>
  );
}

export function PriorityBadge({
  priority,
  compact,
}: {
  priority: TaskPriority;
  compact?: boolean;
}) {
  if (priority === 'none') return null;
  const Icon = PRIORITY_ICON[priority];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 text-2xs font-medium',
        PRIORITY_TONE[priority],
      )}
      title={PRIORITY_LABELS[priority]}
    >
      <Icon size={12} aria-hidden />
      {compact ? (
        <span className="sr-only">{PRIORITY_LABELS[priority]} priority</span>
      ) : (
        PRIORITY_LABELS[priority]
      )}
    </span>
  );
}
