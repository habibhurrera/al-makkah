'use client';

import dynamic from 'next/dynamic';

/**
 * The location section of a property page.
 *
 * Leaflet is loaded only here, and only in the browser. Marketplace pages and
 * the homepage never download it.
 */
const PropertyMap = dynamic(() => import('./property-map'), {
  ssr: false,
  loading: () => (
    <div className="h-[22rem] w-full rounded-lg bg-surface-sunken animate-pulse" />
  ),
});

export function PropertyLocation({
  latitude,
  longitude,
}: {
  latitude: number;
  longitude: number;
}) {
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;

  return (
    <section className="flex flex-col gap-4">
      <h2 className="font-display text-2xl">Location</h2>
      <div className="overflow-hidden rounded-lg border border-border">
        <PropertyMap latitude={latitude} longitude={longitude} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-text-muted">
          The pin is approximate. Confirm the exact plot at a viewing.
        </p>
        <a
          href={directions}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm text-accent underline underline-offset-4"
        >
          Get directions
        </a>
      </div>
    </section>
  );
}
