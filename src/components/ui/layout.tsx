import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** Standard page gutter and max width. Every section uses this. */
export function Container({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn('mx-auto w-full max-w-[84rem] px-5 md:px-8', className)}>
      {children}
    </div>
  );
}

/** Vertical rhythm between homepage sections. */
export function Section({
  className,
  tone = 'default',
  children,
}: {
  className?: string;
  tone?: 'default' | 'sunken' | 'inverse';
  children: ReactNode;
}) {
  return (
    <section
      className={cn(
        'py-14 md:py-24',
        tone === 'sunken' && 'bg-surface-sunken',
        tone === 'inverse' && 'on-dark bg-surface-inverse text-text-inverse',
        className,
      )}
    >
      {children}
    </section>
  );
}

export function SectionHeading({
  title,
  description,
  as: Heading = 'h2',
  className,
}: {
  title: string;
  description?: string;
  /** The page's own title is an h1; everything after it is an h2. */
  as?: 'h1' | 'h2';
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col gap-3 max-w-[56ch]', className)}>
      <Heading className="font-display text-3xl md:text-4xl text-balance">{title}</Heading>
      {description && (
        <p className="text-text-muted text-lg text-pretty">{description}</p>
      )}
    </div>
  );
}
