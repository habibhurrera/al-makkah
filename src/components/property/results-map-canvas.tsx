'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { divIcon, latLngBounds } from 'leaflet';
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { TILE_ATTRIBUTION, TILE_URL } from '@/lib/map-tiles';
import { priceLabel } from '@/lib/search-options';
import { isSampleRef } from '@/lib/samples';
import type { MapPin } from '@/server/queries/properties';

const HYDERABAD: [number, number] = [25.385, 68.355];

/** Search results on a street map, each marked with its price. */
export default function ResultsMapCanvas({ pins }: { pins: MapPin[] }) {
  const bounds = useMemo(
    () =>
      pins.length > 0
        ? latLngBounds(pins.map((pin) => [pin.latitude, pin.longitude])).pad(0.2)
        : undefined,
    [pins],
  );

  return (
    <MapContainer
      // Leaflet reads its starting view once, so a new search needs a new map.
      key={pins.map((pin) => pin.slug).join()}
      {...(bounds ? { bounds, boundsOptions: { maxZoom: 15 } } : { center: HYDERABAD, zoom: 12 })}
      scrollWheelZoom={false}
      className="isolate h-[28rem] w-full rounded-lg"
    >
      <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} />
      {pins.map((pin) => (
        <Marker
          key={pin.slug}
          position={[pin.latitude, pin.longitude]}
          title={pin.title}
          alt={pin.title}
          icon={divIcon({
            className: 'price-pin',
            // A formatted number, never listing text: this string is HTML.
            html: `<span>${priceLabel(pin.price)}</span>`,
            iconSize: [0, 0],
          })}
        >
          <Popup>
            <Link href={`/property/${pin.slug}`}>{pin.title}</Link>
            {isSampleRef(pin.refNo) && <span> (sample)</span>}
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
