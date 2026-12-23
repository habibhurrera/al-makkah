'use client';

import dynamic from 'next/dynamic';

/** Leaflet needs a browser, and only the pages with a map should download it. */
export const ResultsMap = dynamic(() => import('./results-map-canvas'), {
  ssr: false,
  loading: () => <div className="h-[28rem] w-full animate-pulse rounded-lg bg-surface-sunken" />,
});
