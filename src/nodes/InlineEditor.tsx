import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/utilities/cn';

/**
 * Text editor rendered inside a node while editing. Changes are committed once on
 * finish (Enter / blur / Escape) so a whole edit is a single undo step.
 */
export function InlineEditor({
  value,
  placeholder,
  multiline,
  className,
  onCommit,
  onCancel,
}: {
  value: string;
  placeholder: string;
  /** Multi-line editors (sticky notes) use Mod+Enter / Escape to finish; Enter adds a line. */
  multiline?: boolean;
  className?: string;
  onCommit: (value: string, via: 'enter' | 'tab' | 'blur' | 'escape') => void;
  onCancel?: () => void;
}) {
  const [text, setText] = useState(value);
  const ref = useRef<HTMLTextAreaElement>(null);
  const done = useRef(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = '0px';
    el.style.height = `${el.scrollHeight}px`;
  }, [text]);

  useEffect(() => {
    // A brand-new node stays `visibility: hidden` until React Flow has measured it, and
    // hidden elements can't take focus. Retry for a few frames until focus sticks.
    let attempts = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tryFocus = () => {
      const el = ref.current;
      if (!el) return;
      el.focus({ preventScroll: true });
      if (document.activeElement === el) {
        el.select();
        return;
      }
      if (attempts++ < 40) timer = setTimeout(tryFocus, 16);
    };
    tryFocus();
    return () => clearTimeout(timer);
  }, []);

  const finish = (via: 'enter' | 'tab' | 'blur' | 'escape') => {
    if (done.current) return;
    done.current = true;
    onCommit(text, via);
  };

  return (
    <textarea
      ref={ref}
      value={text}
      rows={1}
      aria-label="Edit text"
      placeholder={placeholder}
      maxLength={multiline ? 5000 : 500}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => finish('blur')}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape') {
          e.preventDefault();
          if (onCancel && text === value) onCancel();
          finish('escape');
        } else if (e.key === 'Tab') {
          e.preventDefault();
          finish('tab');
        } else if (e.key === 'Enter' && (!multiline ? !e.shiftKey : e.metaKey || e.ctrlKey)) {
          e.preventDefault();
          finish('enter');
        }
      }}
      className={cn(
        'nodrag nopan nowheel block w-full resize-none overflow-hidden bg-transparent p-0 outline-none placeholder:text-subtle focus:outline-none focus-visible:outline-none',
        className,
      )}
    />
  );
}
