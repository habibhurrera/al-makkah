import 'server-only';
import { revalidatePath, revalidateTag } from 'next/cache';

/** Marks everything remembered about individual listings. */
export const LISTING_TAG = 'listing';

/**
 * Call after any change to a listing or its photos. Expires the remembered
 * listing at once, so something unpublished is gone on the next visit, and
 * refreshes every public page that shows it.
 */
export function listingChanged(slug: string) {
  revalidateTag(LISTING_TAG, { expire: 0 });
  revalidatePath(`/property/${slug}`);
  revalidatePath('/buy');
  revalidatePath('/rent');
  revalidatePath('/');
  // The route group is part of the pattern; without it nothing matches.
  revalidatePath('/(public)/area/[slug]', 'page');
}
