import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'verified';

const tones: Record<Tone, string> = {
  neutral: 'bg-ink-100 text-ink-700',
  accent: 'bg-brand-50 text-brand-700',
  success: 'bg-success-50 text-success-500',
  warning: 'bg-warning-50 text-warning-500',
  danger: 'bg-danger-50 text-danger-500',
  verified: 'bg-glaze-50 text-glaze-700',
};

export function Badge({
  tone = 'neutral',
  className,
  children,
}: {
  tone?: Tone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        // self-start so the badge never stretches inside a flex column.
        'inline-flex self-start items-center gap-1.5 rounded-sm px-2 py-1',
        'text-xs font-medium whitespace-nowrap',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** The seal: an eight-pointed tile with a tick. */
export function VerifiedMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cn('shrink-0', className)}>
      <path
        fill="currentColor"
        d="M12 1l3.200 3.300H19.700v4.500L23 12l-3.300 3.200v4.500h-4.500L12 23l-3.200-3.300H4.300v-4.500L1 12l3.300-3.200V4.300h4.500z"
      />
      <path d="M7.800 12.200l2.900 2.900 5.500-5.900" fill="none" stroke="#fff" strokeWidth="2" />
    </svg>
  );
}

/**
 * The verification badge.
 *
 * It takes a boolean that must originate from Property.verificationStatus in
 * the database. It renders NOTHING when false - there is deliberately no way
 * to show this badge without a backing verification record.
 */
export function VerifiedBadge({ isVerified }: { isVerified: boolean }) {
  if (!isVerified) return null;
  return (
    <Badge tone="verified">
      <VerifiedMark className="size-4" />
      Verified
    </Badge>
  );
}

/** Marks a demonstration listing. See src/lib/samples.ts. */
export function SampleBadge({ isSample }: { isSample: boolean }) {
  if (!isSample) return null;
  return <Badge tone="warning">Sample listing</Badge>;
}
