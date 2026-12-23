import type { PropertyType, Purpose } from '@/generated/prisma';
import { formatPkr } from '@/lib/units';

/** What the search controls offer. The server accepts any valid value. */

export const PURPOSE_PATH: Record<Purpose, string> = { SALE: '/buy', RENT: '/rent' };

export const TYPE_PLURAL: Record<PropertyType, string> = {
  HOUSE: 'Houses',
  PLOT: 'Plots',
  BUNGALOW: 'Bungalows',
  FLAT: 'Flats',
  APARTMENT: 'Apartments',
  PORTION: 'Portions',
  COMMERCIAL: 'Commercial',
};

/** Apartments are found under Flats: a buyer looking for one means both. */
export const TYPES_FOR: Record<Purpose, readonly PropertyType[]> = {
  SALE: ['HOUSE', 'PLOT', 'BUNGALOW', 'FLAT', 'COMMERCIAL'],
  RENT: ['HOUSE', 'PORTION', 'FLAT', 'BUNGALOW', 'COMMERCIAL'],
};

const LAKH = 100_000;
const CRORE = 10_000_000;

export const PRICE_STEPS: Record<Purpose, readonly number[]> = {
  SALE: [
    25 * LAKH, 50 * LAKH, 75 * LAKH, CRORE, 1.5 * CRORE, 2 * CRORE, 3 * CRORE,
    5 * CRORE, 7.5 * CRORE, 10 * CRORE,
  ],
  RENT: [15_000, 25_000, 35_000, 50_000, 75_000, LAKH, 1.5 * LAKH, 2.5 * LAKH],
};

export const priceLabel = (amount: number) => formatPkr(amount).replace('PKR ', '');

/** Square yards, the sizes plots here are actually cut to. */
export const SIZE_STEPS_SQ_YD = [80, 120, 160, 200, 240, 300, 400, 500, 600, 1000] as const;
