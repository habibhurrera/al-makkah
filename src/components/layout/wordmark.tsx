import { BRAND } from '@/lib/brand';

/**
 * PLACEHOLDER WORDMARK. The name comes from src/lib/brand.ts and the mark is a
 * wind catcher in profile. When a client supplies a logo it replaces this
 * component, and the header, footer and mobile menu all follow.
 */
export function Wordmark() {
  return (
    <span className="flex items-center gap-2.5">
      <svg viewBox="0 0 26 28" aria-hidden="true" className="h-7 w-auto shrink-0">
        <path d="M2 27V1l22 13v13z" fill="currentColor" />
        <path d="M6 21V8.500l9 5.300V21z" fill="var(--color-brand-400)" />
      </svg>
      <span className="font-display text-xl leading-none">{BRAND.name}</span>
    </span>
  );
}
