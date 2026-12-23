/**
 * Tile provider. This is the one place to change when swapping map suppliers.
 *
 * OpenStreetMap's public tile servers are free and need no key, but their
 * usage policy is written for modest traffic. A busy deployment should move to
 * a provider with an SLA (MapTiler, Stadia, Mapbox) and add that host to the
 * img-src directive in src/lib/security/csp.ts.
 */
export const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
