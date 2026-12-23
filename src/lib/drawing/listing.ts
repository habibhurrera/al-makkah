import type { PropertyType } from '@/generated/prisma';
import { bungalow, flats, house, iso, Pen, plot, seededRandom, shops } from './pen';

/**
 * Draws a listing from what is known about it: its type and how many floors.
 *
 * Shown only when there are no photos. It is a drawing of the kind of property,
 * never a claim about how the building looks, and the caption says so.
 */
export type ListingDrawing = {
  viewBox: string;
  parts: { fill: string; d: string }[];
  /** Where the size label starts, on the ground along the front edge. */
  label: { x: number; y: number };
};

function seedFrom(text: string): number {
  let hash = 2166136261;
  for (const character of text) {
    hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  }
  return hash >>> 0;
}

export function drawListing({
  type,
  floors,
  seed,
}: {
  type: PropertyType;
  floors: number | null;
  /** The reference number, so one listing always gets the same drawing. */
  seed: string;
}): ListingDrawing {
  const pen = new Pen();
  const random = seededRandom(seedFrom(seed));
  const storeys = (fallback: number, most: number) =>
    Math.min(most, Math.max(1, floors ?? fallback));

  pen.face('bank', [[-0.7, 6.6, -0.35], [5.8, 6.6, -0.35], [5.8, 6.6, 0], [-0.7, 6.6, 0]]);
  pen.face('bankstep', [[5.8, 6.6, -0.35], [5.8, -0.7, -0.35], [5.8, -0.7, 0], [5.8, 6.6, 0]]);
  pen.face('lane', [[-0.7, -0.7, 0], [5.8, -0.7, 0], [5.8, 6.6, 0], [-0.7, 6.6, 0]]);

  switch (type) {
    case 'PLOT':
      plot(pen, 0.2, 0.2);
      break;
    case 'BUNGALOW':
      bungalow(pen, random, 0.1, 0.1);
      break;
    case 'FLAT':
    case 'APARTMENT':
      flats(pen, random, 0.3, 0.3, storeys(4, 6));
      break;
    case 'PORTION':
      house(pen, random, 0.4, 0.4, 2, '', { portion: true });
      break;
    case 'COMMERCIAL':
      shops(pen, random, 0.2, 0.3);
      break;
    default:
      house(pen, random, 0.4, 0.4, storeys(2, 4), ['', 'pale', 'warm'][seedFrom(seed) % 3]);
  }

  // One scale for every card, except buildings too tall for it: those are drawn
  // smaller until the roof clears the top edge.
  const centre = iso([2.55, 2.95, 0]);
  const ABOVE_CENTRE = 0.64;
  const tall = (centre[1] - pen.bounds.y0 + 12) / ABOVE_CENTRE;
  const h = Math.max(156, tall);
  const w = (h * 4) / 3;
  const [x, y] = iso([0.1, 6.05, 0]);

  return {
    viewBox: [centre[0] - w / 2, centre[1] - h * ABOVE_CENTRE, w, h].map((n) => n.toFixed(1)).join(' '),
    parts: pen.parts,
    label: { x, y },
  };
}
