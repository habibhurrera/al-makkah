'use client';

import { useEffect, useState } from 'react';
import { Container } from '@/components/ui/layout';
import { HeroSearch } from '@/components/hero/hero-search';
import { HeroText } from '@/components/hero/hero-text';
import { ROOFSCAPE_LOTS, ROOFSCAPE_VIEWBOX } from '@/components/hero/roofscape-lots';
import { lightInHyderabad, type Light } from '@/lib/daylight';
import type { PropertyType } from '@/generated/prisma';

/** The summer wind over Hyderabad comes from the south-west. */
const BREEZE = [
  { d: 'M-700 300C-420 190-260 120 40-10', delay: '0s' },
  { d: 'M-640 520C-360 380-120 330 260 120', delay: '2.6s' },
  { d: 'M-380 690C-120 540 160 470 560 300', delay: '5.1s' },
  { d: 'M-160 830C120 690 420 640 800 470', delay: '1.3s' },
];

const isType = (kind: string): kind is PropertyType => kind !== 'GROUND' && kind !== 'CIVIC';

export function HeroStage({ initialLight }: { initialLight: Light }) {
  const [light, setLight] = useState(initialLight);
  const [type, setType] = useState<PropertyType | ''>('');

  // The page may have been rendered a while ago, or be left open into evening.
  useEffect(() => {
    const update = () => setLight(lightInHyderabad());
    update();
    const timer = setInterval(update, 60_000);
    return () => clearInterval(timer);
  }, []);

  return (
    <section
      data-light={light}
      className="relative isolate flex flex-col overflow-hidden bg-(--scene) text-(--scene-text) lg:min-h-[46rem] lg:justify-center"
    >
      {/* The containers span the full width, so they let clicks through to the
          buildings behind them. */}
      <Container className="pointer-events-none pt-10 md:pt-16 lg:pt-12">
        <HeroText />
      </Container>

      <div
        aria-hidden="true"
        className="relative -z-10 h-[62vw] max-h-[30rem] overflow-hidden lg:absolute lg:inset-0 lg:h-auto lg:max-h-none"
      >
        <svg
          viewBox={ROOFSCAPE_VIEWBOX}
          className="absolute top-2 left-[-30vw] w-[170vw] max-w-none lg:top-6 lg:left-[max(33%,31rem)] lg:w-[max(105rem,118vw)]"
        >
          {ROOFSCAPE_LOTS.map(([id, kind]) => (
            <use
              key={id}
              href={`/hero/roofscape.svg#${id}`}
              className={type && kind !== type ? 'lot lot-quiet' : 'lot'}
              onClick={isType(kind) ? () => setType(type === kind ? '' : kind) : undefined}
              style={isType(kind) ? { cursor: 'pointer' } : undefined}
            />
          ))}
          <g fill="none" stroke="var(--scene-breeze)" strokeWidth="2.5" strokeLinecap="round">
            {BREEZE.map((line) => (
              <path
                key={line.d}
                d={line.d}
                pathLength={1}
                className="breeze pointer-events-none"
                style={{ animationDelay: line.delay }}
              />
            ))}
          </g>
        </svg>
      </div>

      <Container className="pointer-events-none pb-8 lg:pt-8 lg:pb-12">
        <HeroSearch type={type} onTypeChange={setType} className="pointer-events-auto text-text lg:max-w-[27rem]" />
      </Container>
    </section>
  );
}
