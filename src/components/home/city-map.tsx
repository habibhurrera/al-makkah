'use client';

import Link from 'next/link';
import { useMemo, useRef, useState, type PointerEvent } from 'react';
import { AREAS, HYDERABAD_AREA_GROUPS, type AreaInfo } from '@/lib/hyderabad-areas';
import { MAP_HEIGHT, MAP_WIDTH, project } from '@/lib/city-map';
import { cn } from '@/lib/cn';

export type Counts = Record<string, { sale: number; rent: number }>;

const PLACES = AREAS.flatMap((area) => {
  if (!area.point) return [];
  const [x, y] = project(area.point[0], area.point[1]);
  return [{ area, x, y }];
});

/** Names printed on the map from the start. The rest appear when chosen. */
const LANDMARKS: Record<string, 'start' | 'end'> = {
  qasimabad: 'end',
  saddar: 'start',
  hussainabad: 'start',
  'hala-naka': 'start',
  'site-area': 'end',
};

function nearest(x: number, y: number) {
  return PLACES.reduce((best, place) =>
    Math.hypot(place.x - x, place.y - y) < Math.hypot(best.x - x, best.y - y) ? place : best,
  );
}

/**
 * Hyderabad, drawn from OpenStreetMap road and river data, with every locality
 * we cover. The list beside it does the same job for keyboards and screen
 * readers, and holds the few places OpenStreetMap could not locate.
 *
 * `counts` is null when listings could not be read, so an outage is never
 * reported as "nothing for sale".
 */
export function CityMap({ counts }: { counts: Counts | null }) {
  const [slug, setSlug] = useState('latifabad-unit-6');
  const [hovered, setHovered] = useState<string | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const total = (area: AreaInfo) => {
    const count = counts?.[area.slug];
    return count ? count.sale + count.rent : 0;
  };
  const rank = (item: string) => (item === hovered ? 2 : item === slug ? 1 : 0);
  const chosen = AREAS.find((area) => area.slug === slug) ?? AREAS[0];
  const groups = useMemo(
    () =>
      HYDERABAD_AREA_GROUPS.map((group) => ({
        name: group.name,
        areas: AREAS.filter((area) => area.group === group.name),
      })),
    [],
  );

  // Dots are a few millimetres apart on a phone, so the whole map is the
  // target: a tap anywhere picks the closest locality.
  function placeAt(event: PointerEvent<SVGSVGElement>) {
    const box = svg.current!.getBoundingClientRect();
    return nearest(
      ((event.clientX - box.left) / box.width) * MAP_WIDTH,
      ((event.clientY - box.top) / box.height) * MAP_HEIGHT,
    ).area.slug;
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-14">
      <figure className="flex flex-col gap-2">
        <svg
          ref={svg}
          viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
          aria-hidden="true"
          className="w-full cursor-pointer rounded-lg bg-[#f4efe6] select-none"
          onPointerMove={(event) => event.pointerType === 'mouse' && setHovered(placeAt(event))}
          onPointerLeave={() => setHovered(null)}
          onClick={(event) => setSlug(placeAt(event as unknown as PointerEvent<SVGSVGElement>))}
        >
          <use href="/map/hyderabad.svg#water" fill="var(--color-glaze-200)" />
          <use href="/map/hyderabad.svg#canals" fill="none" stroke="var(--color-glaze-300)" strokeWidth="3" />
          <use href="/map/hyderabad.svg#minor" fill="none" stroke="#e0d6c4" strokeWidth="2" />
          <use href="/map/hyderabad.svg#major" fill="none" stroke="#fffdf8" strokeWidth="8" />
          <use href="/map/hyderabad.svg#major" fill="none" stroke="#cdbd9f" strokeWidth="3.500" />
          <use href="/map/hyderabad.svg#rail" fill="none" stroke="#9a8d78" strokeWidth="2" strokeDasharray="8 5" />
          <text x="92" y="470" fontSize="28" fill="var(--color-glaze-700)" transform="rotate(-84 92 470)">
            Indus
          </text>
          <text x="560" y="905" textAnchor="middle" fontSize="40" fontWeight="600" fill="var(--color-ink-400)">
            Latifabad
          </text>

          {PLACES.map(({ area, x, y }) => {
            const count = total(area);
            const isChosen = area.slug === slug;
            return (
              <g key={area.slug}>
                {isChosen && <circle cx={x} cy={y} r="26" fill="var(--color-brand-500)" opacity="0.2" />}
                <circle
                  cx={x}
                  cy={y}
                  r={isChosen || count > 0 ? 14 : 8}
                  fill={isChosen ? 'var(--color-brand-500)' : 'var(--color-ink-900)'}
                  stroke="#fffdf8"
                  strokeWidth="3"
                />
                {count > 0 && (
                  <text x={x} y={y + 6} textAnchor="middle" fontSize="17" fontWeight="700" fill="#fff">
                    {count}
                  </text>
                )}
              </g>
            );
          })}

          {/* Names last, so no dot covers one. The chosen name is on top. */}
          {PLACES.filter(({ area }) => area.slug in LANDMARKS || area.slug === slug || area.slug === hovered)
            .sort((a, b) => rank(a.area.slug) - rank(b.area.slug))
            .map(({ area, x, y }) => {
              const isNamed = rank(area.slug) > 0;
              const side = LANDMARKS[area.slug] ?? (x > MAP_WIDTH * 0.68 ? 'end' : 'start');
              return (
                <text
                  key={area.slug}
                  x={x + (side === 'end' ? -22 : 22)}
                  y={y + 9}
                  textAnchor={side}
                  fontSize={isNamed ? 32 : 26}
                  fontWeight={isNamed ? 700 : 500}
                  fill={area.slug === slug ? 'var(--color-brand-700)' : 'var(--color-ink-900)'}
                  stroke="#f4efe6"
                  strokeWidth="8"
                  paintOrder="stroke"
                >
                  {area.name}
                </text>
              );
            })}
        </svg>
        <figcaption className="text-xs text-text-subtle">
          Map data ©{' '}
          <a
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2"
          >
            OpenStreetMap contributors
          </a>
          . Dots mark the middle of each area.
        </figcaption>
      </figure>

      <div className="flex flex-col gap-8">
        <div aria-live="polite" className="flex flex-col gap-4 border-l-4 border-accent pl-5">
          <p className="font-display text-3xl">{chosen.name}</p>
          <AreaLinks area={chosen} counts={counts} />
        </div>

        <div className="flex flex-col gap-5">
          {groups.map((group) => (
            <div key={group.name}>
              <h3 className="pb-1 text-sm font-semibold">{group.name}</h3>
              <ul className="flex flex-wrap gap-x-4">
                {group.areas.map((area) => (
                  <li key={area.slug}>
                    <button
                      type="button"
                      aria-pressed={area.slug === slug}
                      onClick={() => setSlug(area.slug)}
                      onPointerEnter={() => setHovered(area.slug)}
                      onPointerLeave={() => setHovered(null)}
                      className={cn(
                        'py-1.5 text-sm underline-offset-4 hover:underline',
                        area.slug === slug ? 'font-semibold text-accent' : 'text-text-muted',
                      )}
                    >
                      {area.name.replace(`${group.name} `, '')}
                      {total(area) > 0 && <span className="figures"> ({total(area)})</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function AreaLinks({ area, counts }: { area: AreaInfo; counts: Counts | null }) {
  const count = counts?.[area.slug] ?? { sale: 0, rent: 0 };
  const link = 'font-semibold text-accent underline underline-offset-4 hover:text-accent-hover';

  if (counts && count.sale + count.rent === 0) {
    return (
      <p className="text-text-muted">
        Nothing listed here today.{' '}
        <Link href={`/contact?area=${area.slug}`} className={link}>
          Tell us what you need in {area.name}
        </Link>
      </p>
    );
  }
  return (
    <p className="flex flex-wrap gap-x-6 gap-y-2">
      {(!counts || count.sale > 0) && (
        <Link href={`/buy?area=${area.slug}`} className={link}>
          {counts ? `${count.sale} for sale` : 'For sale'}
        </Link>
      )}
      {(!counts || count.rent > 0) && (
        <Link href={`/rent?area=${area.slug}`} className={link}>
          {counts ? `${count.rent} to rent` : 'To rent'}
        </Link>
      )}
      <Link href={`/area/${area.slug}`} className={link}>
        About this area
      </Link>
    </p>
  );
}
