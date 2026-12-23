'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { Button, ButtonLink } from '@/components/ui/button';
import { SampleBadge, VerifiedMark } from '@/components/ui/badge';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states';
import { ListingDrawing } from '@/components/property/listing-drawing';
import { ShareButton } from '@/components/property/share-button';
import { cn } from '@/lib/cn';
import { SHORTLIST_LIMIT, useShortlist } from '@/lib/shortlist';
import { convertArea, formatArea, formatPkr, formatRent, pricePerSqYd } from '@/lib/units';
import { PROPERTY_TYPE_LABEL, type PropertyCardData } from '@/types/property';

type Loaded = { key: string; homes: PropertyCardData[] | null };

const ROWS: [label: string, value: (home: PropertyCardData) => ReactNode][] = [
  ['Price', (h) => <strong>{h.purpose === 'RENT' ? formatRent(h.price) : formatPkr(h.price)}</strong>],
  ['Per sq yd', (h) => {
    const rate = h.purpose === 'SALE' ? pricePerSqYd(h.price, h.areaValue, h.areaUnit) : null;
    return rate ? formatPkr(rate) : null;
  }],
  ['Size', (h) => formatArea(h.areaValue, h.areaUnit)],
  ['In sq yd', (h) => Math.round(convertArea(h.areaValue, h.areaUnit, 'SQ_YD')).toLocaleString('en-PK')],
  ['Area', (h) => h.areaName],
  ['Type', (h) => PROPERTY_TYPE_LABEL[h.type]],
  ['Bedrooms', (h) => h.bedrooms || null],
  ['Bathrooms', (h) => h.bathrooms || null],
  ['Floors', (h) => h.floors || null],
  ['Facing', (h) => h.facing],
  ['Verified', (h) =>
    h.isVerified ? (
      <span className="inline-flex items-center gap-1.5">
        <VerifiedMark className="size-4 text-glaze-500" /> Yes
      </span>
    ) : 'Not yet'],
  ['Reference', (h) => h.refNo],
];

/**
 * Saved properties side by side.
 *
 * /shortlist shows the visitor's own list. /shortlist?homes=AMK-1,AMK-2 shows
 * someone else's, so a family can look at the same handful of houses without
 * anyone making an account.
 */
export function ShortlistView() {
  const { refs, toggle, addAll } = useShortlist();
  const homesParam = useSearchParams().get('homes');
  const shared = homesParam?.split(',').filter(Boolean).slice(0, SHORTLIST_LIMIT) ?? null;
  const list = shared ?? refs;
  const key = list.join(',');

  const [loaded, setLoaded] = useState<Loaded>({ key: '', homes: [] });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    fetch(`/api/properties?refs=${encodeURIComponent(key)}`, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
      .then((body) => setLoaded({ key, homes: body.properties }))
      .catch(() => {
        if (!controller.signal.aborted) setLoaded({ key, homes: null });
      });
    return () => controller.abort();
  }, [key, attempt]);

  const title = (
    <h1 className="font-display text-3xl md:text-4xl">
      {shared ? 'A shortlist shared with you' : 'Your shortlist'}
    </h1>
  );

  if (!key) {
    return (
      <>
        {title}
        <EmptyState
          title="Nothing saved yet"
          description="Press the bookmark on any property to keep it here and compare it with others. Your list stays on this device."
          action={
            <div className="flex gap-3 pt-3">
              <ButtonLink href="/buy">For sale</ButtonLink>
              <ButtonLink href="/rent" variant="secondary">To rent</ButtonLink>
            </div>
          }
        />
      </>
    );
  }

  // Removing one home should not blank the table while the rest reload.
  const known = loaded.homes?.filter((home) => list.includes(home.refNo)) ?? [];
  const isCurrent = loaded.key === key;

  if (isCurrent && loaded.homes === null) {
    return (
      <>
        {title}
        <ErrorState
          title="Your shortlist is not loading"
          description="The fault is on our side. Your saved properties are safe on this device."
          action={<Button onClick={() => setAttempt((n) => n + 1)}>Try again</Button>}
        />
      </>
    );
  }
  if (!isCurrent && known.length === 0) {
    return (
      <>
        {title}
        <p role="status" className="sr-only">Loading</p>
        <Skeleton className="h-96" />
      </>
    );
  }

  const missing = isCurrent ? list.filter((ref) => !known.some((home) => home.refNo === ref)) : [];
  const rows = ROWS.filter(([, value]) => known.some((home) => value(home)));

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        {title}
        <div className="flex gap-2">
          {shared && !shared.every((ref) => refs.includes(ref)) && (
            <Button onClick={() => addAll(known.map((home) => home.refNo))}>Save all to mine</Button>
          )}
          {known.length > 0 && (
            <ShareButton
              title="Property shortlist"
              label="Share this list"
              url={`${typeof window === 'undefined' ? '' : window.location.origin}/shortlist?homes=${key}`}
            />
          )}
        </div>
      </div>

      {missing.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md bg-surface-sunken px-4 py-3 text-sm">
          <p>No longer listed: {missing.join(', ')}. It may have been sold or let.</p>
          {!shared && (
            <button
              type="button"
              onClick={() => missing.forEach(toggle)}
              className="min-h-9 font-semibold text-accent underline underline-offset-4"
            >
              Remove from list
            </button>
          )}
        </div>
      )}

      {known.length > 0 && (
        <div tabIndex={0} role="region" aria-label="Comparison" className="overflow-x-auto">
          <table className={cn('figures border-collapse text-left', known.length > 2 && 'w-full')}>
            <thead>
              <tr className="align-top">
                <th scope="col" className="sticky left-0 z-10 w-24 min-w-24 bg-surface md:w-36">
                  <span className="sr-only">Detail</span>
                </th>
                {known.map((home) => (
                  <th key={home.refNo} scope="col" className="w-80 min-w-52 px-3 pb-4 font-normal">
                    <div className="flex flex-col items-start gap-2">
                      <div className="aspect-[4/3] w-full overflow-hidden rounded-lg bg-surface-sunken">
                        {home.imageUrl ? (
                          // Already a small derived file, shown at about its own size.
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={home.thumbnailUrl ?? home.imageUrl} alt="" className="size-full object-cover" />
                        ) : (
                          <ListingDrawing type={home.type} floors={home.floors} refNo={home.refNo} />
                        )}
                      </div>
                      <SampleBadge isSample={home.isSample} />
                      <Link href={`/property/${home.slug}`} className="font-semibold underline underline-offset-4">
                        {home.title}
                      </Link>
                      {!shared && (
                        <button
                          type="button"
                          onClick={() => toggle(home.refNo)}
                          aria-label={`Remove ${home.title}`}
                          className="min-h-9 text-sm text-text-muted underline underline-offset-4 hover:text-text"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, value]) => (
                <tr key={label} className="border-t border-border">
                  <th scope="row" className="sticky left-0 z-10 bg-surface py-3 pr-3 text-sm font-normal text-text-muted">
                    {label}
                  </th>
                  {known.map((home) => (
                    <td key={home.refNo} className="px-3 py-3">
                      {value(home) ?? <span className="text-text-subtle">Not given</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
