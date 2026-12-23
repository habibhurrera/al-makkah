import { notFound } from 'next/navigation';
import { formatArea, formatPkr, formatRent } from '@/lib/units';
import { getPropertyBySlug } from '@/server/queries/properties';
import { SHARE_IMAGE_SIZE, shareImage } from '@/server/share-image';

export const alt = 'The property and its price';
export const size = SHARE_IMAGE_SIZE;
export const contentType = 'image/png';
export const revalidate = 3600;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const property = await getPropertyBySlug((await params).slug);
  if (!property) notFound();

  const photo = property.media.find((item) => item.kind === 'IMAGE');
  return shareImage({
    heading: property.purpose === 'RENT' ? formatRent(property.price) : formatPkr(property.price),
    lines: [
      property.title,
      `${formatArea(property.areaValue, property.areaUnit)}, ${property.areaRelation.name}`,
      ...(property.isSample ? ['Sample listing'] : []),
    ],
    photo: photo ? photo.url : null,
    drawing: { type: property.type, floors: property.floors, refNo: property.refNo },
  });
}
