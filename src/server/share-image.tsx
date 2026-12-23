import 'server-only';
import { ImageResponse } from 'next/og';
import sharp from 'sharp';
import { BRAND } from '@/lib/brand';
import { DAY_COLOURS } from '@/lib/drawing/day-colours';
import { drawListing } from '@/lib/drawing/listing';
import type { PropertyType } from '@/generated/prisma';

/** The picture WhatsApp, Facebook and others show beside a shared link. */
export const SHARE_IMAGE_SIZE = { width: 1200, height: 630 };

const INK = '#161d38';
const GLAZE = '#c1dfe1';
const PICTURE = { width: 620, height: 630 };

function drawingUrl(type: PropertyType, floors: number | null, refNo: string): string {
  const drawing = drawListing({ type, floors, seed: refNo });
  const paths = drawing.parts
    .map((part) => `<path d="${part.d}" fill="${DAY_COLOURS[part.fill]}"/>`)
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${PICTURE.width}" height="${PICTURE.height}" viewBox="${drawing.viewBox}">${paths}</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}

/** The photo as a JPEG, which the renderer can read. WebP it cannot. */
async function photoUrl(url: string): Promise<string | null> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!response.ok) return null;
    const jpeg = await sharp(Buffer.from(await response.arrayBuffer()))
      .rotate()
      .resize(PICTURE.width, PICTURE.height, { fit: 'cover' })
      .jpeg({ quality: 78 })
      .toBuffer();
    return `data:image/jpeg;base64,${jpeg.toString('base64')}`;
  } catch {
    return null;
  }
}

export async function shareImage({
  heading,
  lines,
  photo,
  drawing,
}: {
  heading: string;
  lines: string[];
  photo?: string | null;
  drawing: { type: PropertyType; floors: number | null; refNo: string };
}) {
  const picture =
    (photo ? await photoUrl(photo) : null) ??
    drawingUrl(drawing.type, drawing.floors, drawing.refNo);

  return new ImageResponse(
    (
      <div style={{ display: 'flex', width: '100%', height: '100%', background: GLAZE, color: INK }}>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            width: 580,
            padding: '56px 24px 56px 64px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', fontSize: 34 }}>
            <svg width="39" height="42" viewBox="0 0 26 28">
              <path d="M2 27V1l22 13v13z" fill={INK} />
              <path d="M6 21V8.5l9 5.3V21z" fill="#c94a3f" />
            </svg>
            <div style={{ display: 'flex', marginLeft: 16 }}>{BRAND.name}</div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', fontSize: 68, lineHeight: 1.08, letterSpacing: -2 }}>
              {heading}
            </div>
            {lines.map((line) => (
              <div key={line} style={{ display: 'flex', marginTop: 18, fontSize: 32, lineHeight: 1.25 }}>
                {line}
              </div>
            ))}
          </div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={picture} alt="" width={PICTURE.width} height={PICTURE.height} />
      </div>
    ),
    SHARE_IMAGE_SIZE,
  );
}
