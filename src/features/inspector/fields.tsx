import { useMemo, useRef, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import type { NodeIcon, Subtask } from '@/types/domain';
import { NODE_ICONS } from '@/types/domain';
import { newId } from '@/domain/factories';
import { normalizeTag } from '@/domain/tasks';
import { useDocument } from '@/stores/documentStore';
import { NodeIconGlyph } from '@/nodes/icons';
import { cn } from '@/utilities/cn';

/** Textarea that grows with content and commits on every change (coalesced into one undo step). */
export function AutoTextarea({
  value,
  onChange,
  placeholder,
  ariaLabel,
  minRows = 1,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  ariaLabel: string;
  minRows?: number;
  className?: string;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const resize = (el: HTMLTextAreaElement | null) => {
    if (!el) return;
    el.style.height = '0px';
    el.style.height = `${Math.max(el.scrollHeight, minRows * 20 + 16)}px`;
  };
  return (
    <textarea
      ref={(el) => {
        ref.current = el;
        resize(el);
      }}
      aria-label={ariaLabel}
      value={value}
      placeholder={placeholder}
      rows={minRows}
      onChange={(e) => {
        onChange(e.target.value);
        resize(e.target);
      }}
      className={cn('fc-textarea overflow-hidden', className)}
    />
  );
}

export function TagInput({
  tags,
  onChange,
}: {
  tags: string[];
  onChange: (tags: string[]) => void;
}) {
  const [draft, setDraft] = useState('');
  // Suggestions are gathered when the field gets focus instead of on every canvas change.
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const loadSuggestions = () => {
    const set = new Set<string>();
    for (const n of Object.values(useDocument.getState().nodes)) for (const t of n.tags) set.add(t);
    setSuggestions([...set].filter((t) => !tags.includes(t)).sort());
  };
  const add = (raw: string) => {
    const tag = normalizeTag(raw);
    if (tag && !tags.includes(tag) && tags.length < 50) onChange([...tags, tag]);
    setDraft('');
  };
  const listId = useMemo(() => `tags-${newId()}`, []);
  return (
    <div className="flex min-h-8 flex-wrap items-center gap-1 rounded-md border border-line bg-elevated px-1.5 py-1 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/25">
      {tags.map((t) => (
        <span
          key={t}
          className="inline-flex items-center gap-0.5 rounded bg-surface py-0.5 pl-1.5 pr-0.5 text-xs text-fg"
        >
          #{t}
          <button
            aria-label={`Remove tag ${t}`}
            onClick={() => onChange(tags.filter((x) => x !== t))}
            className="rounded p-0.5 text-muted hover:bg-hover hover:text-fg"
          >
            <X size={11} />
          </button>
        </span>
      ))}
      <input
        aria-label="Add tag"
        list={listId}
        value={draft}
        placeholder={tags.length ? '' : 'Add tags…'}
        onChange={(e) => {
          const v = e.target.value;
          if (v.endsWith(',')) add(v.slice(0, -1));
          else setDraft(v);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            add(draft);
          } else if (e.key === 'Backspace' && !draft && tags.length) {
            onChange(tags.slice(0, -1));
          }
        }}
        onFocus={loadSuggestions}
        onBlur={() => draft.trim() && add(draft)}
        className="h-6 min-w-[80px] flex-1 bg-transparent px-1 text-sm outline-none placeholder:text-subtle focus-visible:outline-none"
      />
      <datalist id={listId}>
        {suggestions.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
    </div>
  );
}

export function SubtaskList({
  subtasks,
  onChange,
}: {
  subtasks: Subtask[];
  onChange: (s: Subtask[], coalesce?: string) => void;
}) {
  const [draft, setDraft] = useState('');
  const add = () => {
    const title = draft.trim();
    if (!title) return;
    onChange([...subtasks, { id: newId(), title: title.slice(0, 500), done: false }]);
    setDraft('');
  };
  return (
    <div className="space-y-1">
      {subtasks.map((s) => (
        <div key={s.id} className="group flex items-center gap-2">
          <input
            type="checkbox"
            aria-label={`Subtask done: ${s.title}`}
            checked={s.done}
            onChange={() =>
              onChange(subtasks.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)))
            }
            className="h-4 w-4 shrink-0 cursor-pointer accent-[rgb(var(--fc-accent))]"
          />
          <input
            aria-label="Subtask title"
            value={s.title}
            onChange={(e) =>
              onChange(
                subtasks.map((x) =>
                  x.id === s.id ? { ...x, title: e.target.value.slice(0, 500) } : x,
                ),
                `subtask-${s.id}`,
              )
            }
            className={cn(
              'h-7 min-w-0 flex-1 rounded border border-transparent bg-transparent px-1 text-sm hover:border-line focus:border-accent focus:outline-none focus-visible:outline-none',
              s.done && 'text-muted line-through',
            )}
          />
          <button
            aria-label={`Delete subtask ${s.title}`}
            onClick={() => onChange(subtasks.filter((x) => x.id !== s.id))}
            className="rounded p-1 text-muted opacity-0 hover:bg-hover hover:text-danger focus-visible:opacity-100 group-hover:opacity-100"
          >
            <Trash2 size={13} />
          </button>
        </div>
      ))}
      <div className="flex items-center gap-2">
        <Plus size={14} className="ml-0.5 shrink-0 text-subtle" aria-hidden />
        <input
          aria-label="New subtask"
          value={draft}
          placeholder="Add subtask"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
          onBlur={add}
          className="h-7 min-w-0 flex-1 rounded border border-transparent bg-transparent px-1 text-sm placeholder:text-subtle hover:border-line focus:border-accent focus:outline-none focus-visible:outline-none"
        />
      </div>
    </div>
  );
}

export function IconPicker({
  value,
  onChange,
}: {
  value: NodeIcon;
  onChange: (icon: NodeIcon) => void;
}) {
  return (
    <div role="radiogroup" aria-label="Icon" className="grid grid-cols-8 gap-1">
      {NODE_ICONS.map((icon) => (
        <button
          key={icon}
          role="radio"
          aria-checked={value === icon}
          aria-label={icon === 'none' ? 'No icon' : icon}
          title={icon === 'none' ? 'No icon' : icon}
          onClick={() => onChange(icon)}
          className={cn(
            'flex h-7 w-7 items-center justify-center rounded-md border text-muted transition-colors hover:text-fg',
            value === icon
              ? 'border-accent bg-accent/10 text-fg'
              : 'border-transparent hover:bg-hover',
          )}
        >
          {icon === 'none' ? <X size={13} /> : <NodeIconGlyph icon={icon} size={15} />}
        </button>
      ))}
    </div>
  );
}

export function Section({
  title,
  children,
  action,
}: {
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <section className="border-t border-line px-4 py-3 first:border-t-0">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-2xs font-semibold uppercase tracking-wide text-muted">{title}</h3>
        {action}
      </div>
      <div className="space-y-3">{children}</div>
    </section>
  );
}
