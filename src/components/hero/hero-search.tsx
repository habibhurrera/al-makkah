'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Field, Select } from '@/components/ui/field';
import { AREAS, HYDERABAD_AREA_GROUPS } from '@/lib/hyderabad-areas';
import { PURPOSE_PATH, TYPE_PLURAL, TYPES_FOR } from '@/lib/search-options';
import type { PropertyType, Purpose } from '@/generated/prisma';
import { cn } from '@/lib/cn';

export function PurposeToggle({
  value,
  onChange,
  name,
  labels = { SALE: 'Buy', RENT: 'Rent' },
}: {
  value: Purpose;
  onChange: (purpose: Purpose) => void;
  name: string;
  labels?: Record<Purpose, string>;
}) {
  return (
    <fieldset className="flex rounded-md border border-border-strong p-0.5">
      <legend className="sr-only">Buy or rent</legend>
      {(['SALE', 'RENT'] as const).map((purpose) => (
        <label
          key={purpose}
          className={cn(
            'relative flex h-10 flex-1 cursor-pointer items-center justify-center rounded-sm px-4 text-sm font-semibold transition-colors duration-150',
            'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink-900',
            value === purpose ? 'bg-ink-900 text-white' : 'text-text-muted hover:text-text',
          )}
        >
          <input
            type="radio"
            name={name}
            value={purpose}
            checked={value === purpose}
            onChange={() => onChange(purpose)}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
          {labels[purpose]}
        </label>
      ))}
    </fieldset>
  );
}

/** Localities under their part of the city. The same list everywhere. */
export function AreaOptions() {
  return HYDERABAD_AREA_GROUPS.map((group) => (
    <optgroup key={group.name} label={group.name}>
      {AREAS.filter((area) => area.group === group.name).map((area) => (
        <option key={area.slug} value={area.slug}>
          {area.name}
        </option>
      ))}
    </optgroup>
  ));
}

/**
 * Buy or rent, what, where. Every field has a sensible "any", so pressing
 * Search straight away is a valid thing to do.
 */
export function HeroSearch({
  type,
  onTypeChange,
  className,
}: {
  /** Set by the scene when a building is clicked. */
  type?: PropertyType | '';
  onTypeChange?: (type: PropertyType | '') => void;
  className?: string;
}) {
  const router = useRouter();
  const [purpose, setPurpose] = useState<Purpose>('SALE');
  const [ownType, setOwnType] = useState<PropertyType | ''>('');
  const chosen = type ?? ownType;
  const choose = onTypeChange ?? setOwnType;

  // A portion is not sold and a plot is not rented, but a building in the
  // scene can be clicked in either mode. Offer it rather than ignore the click.
  const types = TYPES_FOR[purpose];
  const options = chosen && !types.includes(chosen) ? [...types, chosen] : types;

  return (
    <form
      action={PURPOSE_PATH[purpose]}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const query = new URLSearchParams();
        for (const key of ['type', 'area']) {
          const value = data.get(key);
          if (value) query.set(key, String(value).toLowerCase());
        }
        const text = query.toString();
        router.push(PURPOSE_PATH[purpose] + (text ? `?${text}` : ''));
      }}
      className={cn('flex w-full flex-col gap-4 rounded-lg bg-surface p-4 sm:p-5', className)}
    >
      <PurposeToggle name="hero-purpose" value={purpose} onChange={setPurpose} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="hero-type" label="Property">
          {(p) => (
            <Select
              {...p}
              name="type"
              value={chosen}
              onChange={(event) => choose(event.target.value as PropertyType | '')}
            >
              <option value="">Any type</option>
              {options.map((option) => (
                <option key={option} value={option}>
                  {TYPE_PLURAL[option]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field id="hero-area" label="Area">
          {(p) => (
            <Select {...p} name="area" defaultValue="">
              <option value="">All of Hyderabad</option>
              <AreaOptions />
            </Select>
          )}
        </Field>
      </div>
      <Button type="submit" size="lg">
        Search
      </Button>
    </form>
  );
}
