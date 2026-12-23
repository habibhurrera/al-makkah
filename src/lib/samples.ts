/**
 * Demonstration listings.
 *
 * `npm run db:demo` adds a set so the site can be shown before a client has
 * supplied any property. Their references all start DEMO-, and anything with
 * such a reference is labelled "Sample" wherever it appears. The label comes
 * from the reference itself, so a sample cannot be shown as a real home by
 * forgetting to set a flag.
 */
export const SAMPLE_REF_PREFIX = 'DEMO-';

export function isSampleRef(refNo: string): boolean {
  return refNo.startsWith(SAMPLE_REF_PREFIX);
}
