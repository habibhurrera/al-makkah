import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DAY_COLOURS } from '@/lib/drawing/day-colours';
import { drawListing } from '@/lib/drawing/listing';

const css = readFileSync('src/app/globals.css', 'utf8');
const TYPES = ['HOUSE', 'PLOT', 'BUNGALOW', 'FLAT', 'APARTMENT', 'PORTION', 'COMMERCIAL'] as const;

describe('drawing colours', () => {
  it('match the daytime values in globals.css', () => {
    for (const [name, colour] of Object.entries(DAY_COLOURS)) {
      expect(css).toContain(`--r-${name}: ${colour};`);
    }
  });

  it('cover every part of every kind of drawing', () => {
    for (const type of TYPES) {
      for (const seed of ['AMK-1001', 'AMK-1002', 'AMK-1003']) {
        for (const part of drawListing({ type, floors: null, seed }).parts) {
          expect(DAY_COLOURS, `${type} uses ${part.fill}`).toHaveProperty(part.fill);
        }
      }
    }
  });

  it('draw the same listing the same way every time', () => {
    const draw = () => drawListing({ type: 'HOUSE', floors: 2, seed: 'AMK-1001' });
    expect(draw()).toEqual(draw());
  });
});
