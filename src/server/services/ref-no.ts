import 'server-only';
import { prisma } from '@/lib/db';
import { BRAND } from '@/lib/brand';

/**
 * Public reference numbers: AMK-1001, AMK-1002, ...
 *
 * The next number follows the highest one ever issued, not the number of rows.
 * Counting rows breaks as soon as a listing is deleted: the count drops, the
 * next number already exists, and no further listing can be created.
 */
export async function nextRefNo(): Promise<string> {
  const prefix = `${BRAND.refPrefix}-`;
  const [row] = await prisma.$queryRaw<{ highest: number | null }[]>`
    SELECT MAX(CAST(SUBSTRING("refNo" FROM '[0-9]+$') AS INTEGER)) AS highest
    FROM "Property"
    WHERE "refNo" LIKE ${`${prefix}%`}
  `;
  return `${prefix}${Math.max(1000, Number(row?.highest ?? 0)) + 1}`;
}

function isDuplicateRef(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: string }).code === 'P2002'
  );
}

/**
 * Runs `create` with a fresh reference, trying again if another admin took the
 * same number in the moment between reading and writing.
 */
export async function withRefNo<T>(create: (refNo: string) => Promise<T>): Promise<T> {
  for (let tries = 0; ; tries += 1) {
    try {
      return await create(await nextRefNo());
    } catch (error) {
      if (tries >= 4 || !isDuplicateRef(error)) throw error;
    }
  }
}

export function listingSlug(title: string, refNo: string): string {
  const words = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 70)
    .replace(/^-|-$/g, '');
  return [words, refNo.toLowerCase()].filter(Boolean).join('-');
}
