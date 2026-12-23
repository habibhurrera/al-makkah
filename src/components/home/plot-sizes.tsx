'use client';

import { useState } from 'react';
import { AREA_UNIT_LABEL, convertArea } from '@/lib/units';
import { Field, Input, Select } from '@/components/ui/field';
import type { AreaUnit } from '@/generated/prisma';

const REFERENCE = [120, 240, 500];
const OUTPUT: AreaUnit[] = ['SQ_YD', 'SQ_FT', 'MARLA', 'SQ_M'];

const tidy = (value: number) =>
  value.toLocaleString('en-PK', { maximumFractionDigits: value < 100 ? 1 : 0 });

/**
 * Plots here are cut in square yards, listings from elsewhere quote marla or
 * square feet, and few people can picture either. Type a size in any unit and
 * see it to scale against the common ones.
 */
export function PlotSizes() {
  const [text, setText] = useState('200');
  const [unit, setUnit] = useState<AreaUnit>('SQ_YD');
  const value = Number(text);
  const valid = Number.isFinite(value) && value > 0;
  const yards = valid ? convertArea(value, unit, 'SQ_YD') : 0;

  // Square plots drawn from one corner, so the sizes nest.
  const largest = Math.sqrt(Math.max(500, Math.min(yards, 4000)));
  const side = (size: number) => (Math.sqrt(Math.min(size, 4000)) / largest) * 300;

  return (
    <div className="grid items-center gap-10 md:grid-cols-2 lg:gap-20">
      <div className="flex flex-col gap-6">
        <div className="grid grid-cols-[1fr_9rem] gap-3">
          <Field id="size-value" label="Size">
            {(p) => (
              <Input
                {...p}
                type="number"
                min={0}
                step="any"
                inputMode="decimal"
                value={text}
                onChange={(event) => setText(event.target.value)}
              />
            )}
          </Field>
          <Field id="size-unit" label="Unit">
            {(p) => (
              <Select {...p} value={unit} onChange={(event) => setUnit(event.target.value as AreaUnit)}>
                {(['SQ_YD', 'SQ_FT', 'SQ_M', 'MARLA', 'KANAL', 'ACRE'] as const).map((option) => (
                  <option key={option} value={option}>
                    {AREA_UNIT_LABEL[option]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        <dl aria-live="polite" className="figures grid grid-cols-2 gap-x-6 gap-y-4">
          {OUTPUT.map((output) => (
            <div key={output} className="flex flex-col">
              <dd className="font-display text-2xl">
                {valid ? tidy(convertArea(value, unit, output)) : '-'}
              </dd>
              <dt className="order-last text-sm text-text-muted">{AREA_UNIT_LABEL[output]}</dt>
            </div>
          ))}
        </dl>
        <p className="text-sm text-text-muted">
          1 marla is counted as 225 sq ft. Some older documents use 272.25, so check which one a
          seller means.
        </p>
      </div>

      <svg viewBox="-2 -22 330 326" aria-hidden="true" className="w-full max-w-[30rem] justify-self-center">
        {valid && (
          <rect y={300 - side(yards)} width={side(yards)} height={side(yards)} fill="var(--color-brand-200)" className="transition-all duration-300" />
        )}
        {REFERENCE.map((size) => (
          <g key={size}>
            <rect
              y={300 - side(size)}
              width={side(size)}
              height={side(size)}
              fill="none"
              stroke="var(--color-ink-900)"
              strokeWidth="1.500"
              strokeDasharray="5 4"
            />
            <text x={side(size)} y={300 - side(size) - 6} textAnchor="end" fontSize="13" fill="var(--color-ink-900)">
              {size} sq yd
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
