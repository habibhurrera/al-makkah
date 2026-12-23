import { BRAND } from '@/lib/brand';
import { SHARE_IMAGE_SIZE, shareImage } from '@/server/share-image';

export const alt = `${BRAND.name} ${BRAND.descriptor}`;
export const size = SHARE_IMAGE_SIZE;
export const contentType = 'image/png';

export default function Image() {
  return shareImage({
    heading: `Find your place in ${BRAND.city}`,
    lines: ['Houses, plots, flats and portions'],
    drawing: { type: 'HOUSE', floors: 2, refNo: 'share' },
  });
}
