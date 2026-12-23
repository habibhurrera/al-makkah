'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import { Field, Input } from '@/components/ui/field';

const Canvas = dynamic(() => import('./location-picker-canvas'), {
  ssr: false,
  loading: () => <div className="h-80 animate-pulse rounded-lg bg-surface-sunken" />,
});

/** Click the map to place the property. The numbers stay editable by hand. */
export function LocationPicker({
  latitude,
  longitude,
  errors,
}: {
  latitude: number | null;
  longitude: number | null;
  errors: Record<string, string>;
}) {
  const [lat, setLat] = useState(latitude?.toString() ?? '');
  const [lng, setLng] = useState(longitude?.toString() ?? '');
  const point: [number, number] | null =
    lat && lng && Number.isFinite(Number(lat)) && Number.isFinite(Number(lng))
      ? [Number(lat), Number(lng)]
      : null;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-text-muted">
        Click the map to mark the property. Listings without a location are left off the results map.
      </p>
      <Canvas
        point={point}
        onPick={(newLat, newLng) => {
          setLat(newLat.toFixed(6));
          setLng(newLng.toFixed(6));
        }}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="e-lat" label="Latitude" error={errors.latitude}>
          {(p) => (
            <Input {...p} name="latitude" type="number" step="any" value={lat} onChange={(e) => setLat(e.target.value)} invalid={!!errors.latitude} />
          )}
        </Field>
        <Field id="e-lng" label="Longitude" error={errors.longitude}>
          {(p) => (
            <Input {...p} name="longitude" type="number" step="any" value={lng} onChange={(e) => setLng(e.target.value)} invalid={!!errors.longitude} />
          )}
        </Field>
      </div>
    </div>
  );
}
