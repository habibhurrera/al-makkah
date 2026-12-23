'use client';

import { cn } from '@/lib/cn';
import { useShortlist } from '@/lib/shortlist';

export function BookmarkIcon({ filled, className }: { filled: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className={cn('size-5', className)}>
      <path
        d="M5 2.750h10v14.500l-5-3.700-5 3.700z"
        fill={filled ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ShortlistButton({
  refNo,
  title,
  variant = 'icon',
}: {
  refNo: string;
  title: string;
  variant?: 'icon' | 'full';
}) {
  const { refs, toggle } = useShortlist();
  const saved = refs.includes(refNo);

  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={variant === 'icon' ? `Shortlist ${title}` : undefined}
      onClick={() => toggle(refNo)}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-md bg-surface text-sm font-semibold transition-colors duration-150',
        variant === 'icon'
          ? 'size-11 text-ink-800 hover:text-accent'
          : 'h-11 px-4 border border-border-strong hover:border-ink-800',
        saved && 'text-accent',
      )}
    >
      <BookmarkIcon filled={saved} />
      {variant === 'full' && (saved ? 'Shortlisted' : 'Shortlist')}
    </button>
  );
}
