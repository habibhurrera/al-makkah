'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Field, Select } from '@/components/ui/field';
import { AreaOptions } from '@/components/hero/hero-search';
import {
  priceLabel,
  PRICE_STEPS,
  SIZE_STEPS_SQ_YD,
  TYPE_PLURAL,
  TYPES_FOR,
} from '@/lib/search-options';
import type { PropertySearchInput } from '@/lib/validation/public';
import { cn } from '@/lib/cn';

type Option = { value: string; label: string };

/** Keeps a value from a shared link selectable even when it is not a preset. */
function withCurrent(options: Option[], current: string, label: () => string): Option[] {
  if (!current || options.some((option) => option.value === current)) return options;
  return [{ value: current, label: label() }, ...options];
}

/**
 * Search controls. They only ever write to the URL, and each one applies as
 * soon as it changes: the filtering happens on the server, so every result is
 * shareable and the back button works.
 */
export function SearchFilters({
  filters,
  extraAreas,
  activeCount,
}: {
  /** What the server actually applied, not what the URL claims. */
  filters: PropertySearchInput;
  /** Areas an admin added that are not in the built-in list. */
  extraAreas: { name: string; slug: string }[];
  activeCount: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [isOpen, setIsOpen] = useState(false);

  function set(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    // Page 7 of a different result set is almost always empty.
    next.delete('page');
    if (key === 'area') next.delete('areaId');
    const query = next.toString();
    startTransition(() => router.push(query ? `${pathname}?${query}` : pathname, { scroll: false }));
  }

  const text = (value: number | undefined) => (value === undefined ? '' : String(value));
  const prices = PRICE_STEPS[filters.purpose].map((amount) => ({
    value: String(amount),
    label: priceLabel(amount),
  }));
  const sizes = SIZE_STEPS_SQ_YD.map((yards) => ({
    value: String(yards * 9),
    label: `${yards.toLocaleString('en-PK')} sq yd`,
  }));
  const types = TYPES_FOR[filters.purpose].map((type) => ({
    value: type.toLowerCase(),
    label: TYPE_PLURAL[type],
  }));

  const select = (
    key: string,
    label: string,
    any: string,
    value: string,
    options: Option[],
  ) => (
    <Field id={`f-${key}`} label={label}>
      {(p) => (
        <Select {...p} value={value} onChange={(event) => set(key, event.target.value)}>
          <option value="">{any}</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      )}
    </Field>
  );

  const priced = (key: string, label: string, any: string, value: string) =>
    select(key, label, any, value, withCurrent(prices, value, () => priceLabel(Number(value))));
  const sized = (key: string, label: string, any: string, value: string) =>
    select(
      key, label, any, value,
      withCurrent(sizes, value, () => `${Math.round(Number(value) / 9).toLocaleString('en-PK')} sq yd`),
    );
  const type = filters.type?.toLowerCase() ?? '';

  return (
    <div className="border-y border-border">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls="filters"
        onClick={() => setIsOpen((open) => !open)}
        className="flex h-14 w-full items-center justify-between font-semibold lg:hidden"
      >
        <span>Filters{activeCount > 0 && ` (${activeCount})`}</span>
        <svg viewBox="0 0 12 12" aria-hidden="true" className={cn('size-3 transition-transform', isOpen && 'rotate-180')}>
          <path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.600" />
        </svg>
      </button>

      <div
        id="filters"
        role="search"
        aria-label="Filter properties"
        aria-busy={isPending}
        className={cn(
          'grid-cols-2 gap-4 pb-6 lg:grid lg:grid-cols-8 lg:gap-3 lg:py-5',
          isOpen ? 'grid' : 'hidden',
        )}
      >
        {select('type', 'Property', 'Any type', type,
          withCurrent(types, type, () => TYPE_PLURAL[filters.type!]))}

        <Field id="f-area" label="Area">
          {(p) => (
            <Select
              {...p}
              value={filters.area ?? ''}
              onChange={(event) => set('area', event.target.value)}
            >
              <option value="">Anywhere</option>
              <AreaOptions />
              {extraAreas.length > 0 && (
                <optgroup label="More areas">
                  {extraAreas.map((area) => (
                    <option key={area.slug} value={area.slug}>
                      {area.name}
                    </option>
                  ))}
                </optgroup>
              )}
            </Select>
          )}
        </Field>

        {priced('minPrice', filters.purpose === 'RENT' ? 'Rent from' : 'Price from', 'Any', text(filters.minPrice))}
        {priced('maxPrice', filters.purpose === 'RENT' ? 'Rent up to' : 'Price up to', 'Any', text(filters.maxPrice))}
        {sized('minAreaSqFt', 'Size from', 'Any', text(filters.minAreaSqFt))}
        {sized('maxAreaSqFt', 'Size up to', 'Any', text(filters.maxAreaSqFt))}
        {select('bedrooms', 'Bedrooms', 'Any', text(filters.bedrooms),
          [1, 2, 3, 4, 5, 6].map((n) => ({ value: String(n), label: `${n} or more` })))}

        <fieldset className="col-span-2 flex flex-wrap gap-x-6 gap-y-1 lg:col-span-1 lg:flex-col lg:justify-end lg:gap-0">
          <legend className="sr-only">Only show</legend>
          {(
            [
              ['verifiedOnly', 'Verified', filters.verifiedOnly],
              ['withVideo', 'Has video', filters.withVideo],
            ] as const
          ).map(([key, label, checked]) => (
            <label key={key} className="flex min-h-9 items-center gap-2 text-sm lg:min-h-7">
              <input
                type="checkbox"
                checked={!!checked}
                onChange={(event) => set(key, event.target.checked ? 'true' : '')}
                className="size-4 accent-(--accent)"
              />
              {label}
            </label>
          ))}
        </fieldset>
      </div>
    </div>
  );
}

export function SortSelect({ value }: { value: PropertySearchInput['sort'] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="whitespace-nowrap text-text-muted">Sort by</span>
      <Select
        value={value}
        onChange={(event) => {
          const next = new URLSearchParams(params.toString());
          next.set('sort', event.target.value);
          next.delete('page');
          router.push(`${pathname}?${next}`, { scroll: false });
        }}
        className="h-10 w-auto text-sm"
      >
        <option value="newest">Newest</option>
        <option value="price_asc">Lowest price</option>
        <option value="price_desc">Highest price</option>
        <option value="area_desc">Largest</option>
        <option value="area_asc">Smallest</option>
      </Select>
    </label>
  );
}
