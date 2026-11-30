/**
 * FoundyCanvas mark: three connected nodes rising into an arrow —
 * a thought (left) branching and resolving into action (top right).
 */
export function LogoMark({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden
      className={className}
    >
      <rect width="32" height="32" rx="8" fill="rgb(var(--fc-accent-fill))" />
      <path
        d="M9.5 21.5 L15.5 15.5 M15.5 15.5 L22 9.5 M15.5 15.5 L21.5 21.5"
        stroke="rgb(var(--fc-on-accent))"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="9.5" cy="21.5" r="2.6" fill="rgb(var(--fc-on-accent))" />
      <circle cx="21.5" cy="21.5" r="2.1" fill="rgb(var(--fc-on-accent))" opacity="0.7" />
      <path
        d="M18.2 9.2 H22.4 V13.4"
        stroke="rgb(var(--fc-on-accent))"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Wordmark() {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <LogoMark size={24} />
      <div className="min-w-0 leading-tight">
        <div className="truncate text-[13px] font-semibold tracking-tight text-fg">
          FoundyCanvas
        </div>
        <div className="truncate text-2xs text-muted">by DevFoundy</div>
      </div>
    </div>
  );
}
