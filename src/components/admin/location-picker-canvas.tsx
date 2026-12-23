'use client';

import { CircleMarker, MapContainer, TileLayer, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { TILE_ATTRIBUTION, TILE_URL } from '@/lib/map-tiles';

function Clicks({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({ click: ({ latlng }) => onPick(latlng.lat, latlng.lng) });
  return null;
}

export default function LocationPickerCanvas({
  point,
  onPick,
}: {
  point: [number, number] | null;
  onPick: (lat: number, lng: number) => void;
}) {
  return (
    <MapContainer
      center={point ?? [25.385, 68.355]}
      zoom={point ? 16 : 12}
      className="isolate h-80 cursor-crosshair rounded-lg"
    >
      <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} />
      <Clicks onPick={onPick} />
      {point && (
        <CircleMarker
          center={point}
          radius={9}
          pathOptions={{ color: '#ffffff', fillColor: '#a92f2c', fillOpacity: 1, weight: 3 }}
        />
      )}
    </MapContainer>
  );
}
