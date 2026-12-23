import Link from 'next/link';
import { Suspense } from 'react';
import { ButtonLink } from '@/components/ui/button';
import { Container } from '@/components/ui/layout';
import { EmptyState, ErrorState, PropertyCardSkeleton } from '@/components/ui/states';
import { PropertyCard } from '@/components/property/property-card';
import { ResultsMap } from '@/components/property/results-map';
import { SearchFilters, SortSelect } from '@/components/property/search-filters';
import { AREAS } from '@/lib/hyderabad-areas';
import { priceLabel, PURPOSE_PATH, TYPE_PLURAL } from '@/lib/search-options';
import { parsePropertySearch, type PropertySearchInput } from '@/lib/validation/public';
import { attempt } from '@/server/attempt';
import { getActiveAreas, getMapPins, searchProperties } from '@/server/queries/properties';
import type { Purpose } from '@/generated/prisma';
import { cn } from '@/lib/cn';

type Params = Record<string, string | string[] | undefined>;

const areaName = (slug: string) => AREAS.find((area) => area.slug === slug)?.name;

/** "Houses for sale in Latifabad Unit 6": the search, said back in words. */
export function searchTitle(filters: PropertySearchInput, extra?: string): string {
  const what = filters.type
    ? filters.type === 'COMMERCIAL' ? 'Commercial property' : TYPE_PLURAL[filters.type]
    : 'Property';
  const where = (filters.area && (areaName(filters.area) ?? extra)) || 'Hyderabad';
  return `${what} ${filters.purpose === 'RENT' ? 'to rent' : 'for sale'} in ${where}`;
}

/** Each applied filter, and the query keys that removing it clears. */
function chipsFor(filters: PropertySearchInput, extraName?: string): { label: string; keys: string[] }[] {
  const chips: { label: string; keys: string[] }[] = [];
  const range = (
    min: number | undefined,
    max: number | undefined,
    keys: string[],
    show: (n: number) => string,
  ) => {
    if (min !== undefined && max !== undefined) chips.push({ label: `${show(min)} to ${show(max)}`, keys });
    else if (min !== undefined) chips.push({ label: `From ${show(min)}`, keys });
    else if (max !== undefined) chips.push({ label: `Up to ${show(max)}`, keys });
  };

  if (filters.type) chips.push({ label: TYPE_PLURAL[filters.type], keys: ['type'] });
  if (filters.area) chips.push({ label: areaName(filters.area) ?? extraName ?? 'Area', keys: ['area'] });
  range(filters.minPrice, filters.maxPrice, ['minPrice', 'maxPrice'], priceLabel);
  range(filters.minAreaSqFt, filters.maxAreaSqFt, ['minAreaSqFt', 'maxAreaSqFt'],
    (n) => `${Math.round(n / 9).toLocaleString('en-PK')} sq yd`);
  if (filters.bedrooms) chips.push({ label: `${filters.bedrooms}+ bedrooms`, keys: ['bedrooms'] });
  if (filters.bathrooms) chips.push({ label: `${filters.bathrooms}+ bathrooms`, keys: ['bathrooms'] });
  if (filters.verifiedOnly) chips.push({ label: 'Verified', keys: ['verifiedOnly'] });
  if (filters.withVideo) chips.push({ label: 'Has video', keys: ['withVideo'] });
  return chips;
}

function toQuery(params: Params): URLSearchParams {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    const first = Array.isArray(value) ? value[0] : value;
    if (first) query.set(key, first);
  }
  return query;
}

function href(path: string, query: URLSearchParams, change: Record<string, string | null>) {
  const next = new URLSearchParams(query);
  for (const [key, value] of Object.entries(change)) {
    if (value === null) next.delete(key);
    else next.set(key, value);
  }
  const text = next.toString();
  return text ? `${path}?${text}` : path;
}

/** Buy and Rent are the same page asking a different question. */
export async function Marketplace({ purpose, params }: { purpose: Purpose; params: Params }) {
  const filters = parsePropertySearch(params, purpose);
  return (
    <Container className="flex flex-col gap-8 py-10 md:py-14">
      <Suspense key={JSON.stringify(filters) + params.view} fallback={<Loading filters={filters} />}>
        <Results filters={filters} params={params} />
      </Suspense>
    </Container>
  );
}

function Loading({ filters }: { filters: PropertySearchInput }) {
  return (
    <>
      <h1 className="font-display text-3xl md:text-4xl">{searchTitle(filters)}</h1>
      <p role="status" className="sr-only">Loading properties</p>
      <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => <PropertyCardSkeleton key={index} />)}
      </div>
    </>
  );
}

async function Results({ filters, params }: { filters: PropertySearchInput; params: Params }) {
  const path = PURPOSE_PATH[filters.purpose];
  const query = toQuery(params);
  const showMap = params.view === 'map';

  const [search, areas] = await Promise.all([
    attempt('search', async () => ({
      result: await searchProperties(filters),
      pins: showMap ? await getMapPins(filters) : [],
    })),
    attempt('areas', getActiveAreas),
  ]);

  const extraAreas = areas.ok ? areas.data.filter((area) => !areaName(area.slug)) : [];
  const extraName = extraAreas.find((area) => area.slug === filters.area)?.name;
  const chips = chipsFor(filters, extraName);

  if (!search.ok) {
    return (
      <>
        <h1 className="font-display text-3xl md:text-4xl">{searchTitle(filters, extraName)}</h1>
        <ErrorState
          title="Listings are not loading"
          description="This is a fault on our side and your search is fine. Try again in a few minutes, or tell us what you are looking for."
          action={
            <div className="flex flex-wrap justify-center gap-3 pt-3">
              <ButtonLink href="/contact">Tell us what you need</ButtonLink>
              <a
                href={href(path, query, {})}
                className="inline-flex h-11 items-center px-3 text-sm font-semibold underline underline-offset-4"
              >
                Try again
              </a>
            </div>
          }
        />
      </>
    );
  }

  const { result, pins } = search.data;
  const { page, totalPages, total } = result;
  const first = Math.max(1, Math.min(page - 2, totalPages - 4));
  const pages = Array.from({ length: Math.min(5, totalPages) }, (_, index) => first + index);
  const pageLink = 'grid h-11 min-w-11 place-items-center rounded-md border px-3 text-sm font-semibold';

  return (
    <>
      <h1 className="font-display text-3xl md:text-4xl">{searchTitle(filters, extraName)}</h1>

      <SearchFilters filters={filters} extraAreas={extraAreas} activeCount={chips.length} />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p role="status" className="figures font-semibold">
            {total === 1 ? '1 property' : `${total.toLocaleString('en-PK')} properties`}
          </p>
          {chips.map((chip) => (
            <Link
              key={chip.keys.join()}
              href={href(path, query, Object.fromEntries([...chip.keys, 'page'].map((key) => [key, null])))}
              scroll={false}
              aria-label={`Remove filter: ${chip.label}`}
              className="inline-flex h-9 items-center gap-2 rounded-md bg-surface-sunken px-3 text-sm hover:bg-ink-100"
            >
              {chip.label}
              <svg viewBox="0 0 10 10" aria-hidden="true" className="size-2.5">
                <path d="M1 1l8 8M9 1L1 9" stroke="currentColor" strokeWidth="1.500" />
              </svg>
            </Link>
          ))}
          {chips.length > 1 && (
            <Link href={path} scroll={false} className="text-sm font-semibold text-accent underline underline-offset-4">
              Clear all
            </Link>
          )}
        </div>
        <div className="flex items-center gap-4">
          <nav aria-label="View" className="flex text-sm font-semibold">
            {(['list', 'map'] as const).map((view) => {
              const current = (view === 'map') === showMap;
              return (
                <Link
                  key={view}
                  href={href(path, query, { view: view === 'map' ? 'map' : null })}
                  scroll={false}
                  aria-current={current ? 'true' : undefined}
                  className={cn(
                    'grid h-10 place-items-center border border-border-strong px-4 capitalize first:rounded-l-md first:border-r-0 last:rounded-r-md',
                    current ? 'bg-ink-900 text-white' : 'hover:bg-surface-sunken',
                  )}
                >
                  {view}
                </Link>
              );
            })}
          </nav>
          <SortSelect value={filters.sort} />
        </div>
      </div>

      {total === 0 ? (
        <EmptyState
          title={chips.length > 0 ? 'Nothing matches all of that' : 'Nothing listed yet'}
          description={
            chips.length > 0
              ? 'Try removing a filter above, or tell us what you want and we will get back to you.'
              : 'Tell us what you are looking for and we will get back to you.'
          }
          action={
            <div className="flex flex-wrap justify-center gap-3 pt-3">
              {chips.length > 0 && (
                <ButtonLink href={path} variant="secondary">Clear all filters</ButtonLink>
              )}
              <ButtonLink href={filters.area ? `/contact?area=${filters.area}` : '/contact'}>
                Tell us what you need
              </ButtonLink>
            </div>
          }
        />
      ) : (
        <>
          {showMap && (
            <div className="flex flex-col gap-2">
              <ResultsMap pins={pins} />
              {pins.length < total && (
                <p className="text-sm text-text-muted">
                  {pins.length} of {total} have a location on the map. All are listed below.
                </p>
              )}
            </div>
          )}
          <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {result.items.map((property) => (
              <PropertyCard key={property.id} property={property} headingLevel="h2" />
            ))}
          </div>
          {result.items.length === 0 && (
            <EmptyState
              title="That page does not exist"
              action={<ButtonLink href={href(path, query, { page: null })}>Back to the first page</ButtonLink>}
            />
          )}
          {totalPages > 1 && (
            <nav aria-label="Pages" className="flex flex-wrap items-center justify-center gap-2">
              {page > 1 && (
                <Link rel="prev" href={href(path, query, { page: page === 2 ? null : String(page - 1) })} className={cn(pageLink, 'border-border hover:bg-surface-sunken')}>
                  Previous
                </Link>
              )}
              {pages.map((number) => (
                <Link
                  key={number}
                  href={href(path, query, { page: number === 1 ? null : String(number) })}
                  aria-current={number === page ? 'page' : undefined}
                  aria-label={`Page ${number}`}
                  className={cn(
                    pageLink,
                    number === page ? 'border-ink-900 bg-ink-900 text-white' : 'border-border hover:bg-surface-sunken',
                  )}
                >
                  {number}
                </Link>
              ))}
              {page < totalPages && (
                <Link rel="next" href={href(path, query, { page: String(page + 1) })} className={cn(pageLink, 'border-border hover:bg-surface-sunken')}>
                  Next
                </Link>
              )}
            </nav>
          )}
        </>
      )}
    </>
  );
}
