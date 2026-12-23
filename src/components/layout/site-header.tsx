'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { NAV_ITEMS } from '@/lib/navigation';
import { ButtonLink } from '@/components/ui/button';
import { Container } from '@/components/ui/layout';
import { BookmarkIcon } from '@/components/shortlist/shortlist-button';
import { Wordmark } from '@/components/layout/wordmark';
import { useShortlist } from '@/lib/shortlist';
import { cn } from '@/lib/cn';
import { BRAND } from '@/lib/brand';

function ShortlistLink() {
  const { refs } = useShortlist();
  return (
    <Link
      href="/shortlist"
      aria-label={`Shortlist, ${refs.length} saved`}
      className="relative inline-flex h-11 items-center gap-2 px-2.5 text-sm font-medium hover:text-accent"
    >
      <BookmarkIcon filled={refs.length > 0} className={refs.length > 0 ? 'text-accent' : ''} />
      <span className="hidden lg:inline">Shortlist</span>
      {refs.length > 0 && <span className="figures">{refs.length}</span>}
    </Link>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  // While the mobile menu is open: the page behind holds still, and Escape
  // closes the menu and returns to the button that opened it.
  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setIsOpen(false);
      toggleRef.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onKey);
    };
  }, [isOpen]);

  return (
    <header className="sticky top-0 z-50 bg-surface border-b border-border">
      <Container className="flex h-16 md:h-18 items-center gap-8">
        <Link href="/" aria-label={`${BRAND.name}, home`} className="shrink-0">
          <Wordmark />
        </Link>

        <nav aria-label="Main" className="hidden md:flex items-center gap-1 self-stretch">
          {NAV_ITEMS.map((item) => {
            const isActive = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'flex h-full items-center px-3 text-sm font-medium border-b-2 border-t-2 border-t-transparent transition-colors duration-150',
                  isActive
                    ? 'border-b-accent text-text'
                    : 'border-b-transparent text-text-muted hover:text-text',
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <ShortlistLink />
          <ButtonLink href="/contact" size="sm" variant="secondary" className="hidden md:inline-flex">
            Talk to us
          </ButtonLink>
          <button
            ref={toggleRef}
            type="button"
            className="md:hidden -mr-2.5 grid size-11 place-items-center"
            aria-expanded={isOpen}
            aria-controls="mobile-nav"
            aria-label={isOpen ? 'Close menu' : 'Open menu'}
            onClick={() => setIsOpen((open) => !open)}
          >
            <svg viewBox="0 0 24 24" className="size-6" aria-hidden="true">
              <path
                d={isOpen ? 'M6 6l12 12M18 6L6 18' : 'M3 7h18M3 12h18M3 17h18'}
                stroke="currentColor"
                strokeWidth="1.8"
                fill="none"
              />
            </svg>
          </button>
        </div>
      </Container>

      {isOpen && (
        <div
          id="mobile-nav"
          className="md:hidden absolute inset-x-0 top-full h-[calc(100dvh-4rem)] overflow-y-auto border-t border-border bg-surface"
        >
          <Container className="flex flex-col gap-8 py-6">
            <nav aria-label="Mobile" className="flex flex-col">
              {NAV_ITEMS.map((item) => (
                <div key={item.href} className="border-b border-border py-3">
                  <Link
                    href={item.href}
                    onClick={() => setIsOpen(false)}
                    className="block py-1.5 font-display text-2xl"
                  >
                    {item.label}
                  </Link>
                  {item.children && (
                    <div className="flex flex-wrap gap-x-5">
                      {item.children.map((child) => (
                        <Link
                          key={child.href}
                          href={child.href}
                          onClick={() => setIsOpen(false)}
                          className="py-2 text-text-muted"
                        >
                          {child.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </nav>
          </Container>
        </div>
      )}
    </header>
  );
}
