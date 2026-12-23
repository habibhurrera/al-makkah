import Link from 'next/link';
import Image from 'next/image';
import { SampleBadge, VerifiedBadge } from '@/components/ui/badge';
import { ListingDrawing } from '@/components/property/listing-drawing';
import { ShortlistButton } from '@/components/shortlist/shortlist-button';
import { formatArea, formatPkr, formatRent, pricePerSqYd } from '@/lib/units';
import { PROPERTY_TYPE_LABEL, type PropertyCardData } from '@/types/property';

/** "House, 240 sq yd, 4 beds, 3 baths" - only what the listing states. */
function facts(property: PropertyCardData): string[] {
  const { bedrooms, bathrooms } = property;
  return [
    PROPERTY_TYPE_LABEL[property.type],
    formatArea(property.areaValue, property.areaUnit),
    bedrooms ? `${bedrooms} ${bedrooms === 1 ? 'bed' : 'beds'}` : '',
    bathrooms ? `${bathrooms} ${bathrooms === 1 ? 'bath' : 'baths'}` : '',
  ].filter(Boolean);
}

/**
 * The single property card, used by the homepage, search, area pages and
 * "similar" lists. The whole card is one link; the shortlist button sits
 * above it as a separate control rather than nested inside.
 */
export function PropertyCard({
  property,
  headingLevel: Heading = 'h3',
}: {
  property: PropertyCardData;
  headingLevel?: 'h2' | 'h3';
}) {
  const isRental = property.purpose === 'RENT';
  const rate = isRental
    ? null
    : pricePerSqYd(property.price, property.areaValue, property.areaUnit);

  return (
    <article className="group relative flex h-full flex-col">
      <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-surface-sunken">
        {property.imageUrl ? (
          /* Prefer the derived thumbnail: a card never needs the original. */
          <Image
            src={property.thumbnailUrl ?? property.imageUrl}
            alt=""
            fill
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition-transform duration-500 ease-standard group-hover:scale-[1.03]"
          />
        ) : (
          <>
            <ListingDrawing type={property.type} floors={property.floors} refNo={property.refNo} />
            <span className="absolute bottom-3 left-3 text-xs text-ink-700">
              Drawing, no photos yet
            </span>
          </>
        )}
        <div className="absolute top-3 left-3 flex flex-wrap gap-2">
          <VerifiedBadge isVerified={property.isVerified} />
          <SampleBadge isSample={property.isSample} />
        </div>
        {property.hasVideo && (
          <span className="absolute right-3 bottom-3 rounded-sm bg-ink-950 px-2 py-1 text-xs font-medium text-white">
            Video
          </span>
        )}
      </div>

      <div className="flex flex-col gap-1 pt-4">
        <p className="figures flex flex-wrap items-baseline gap-x-3">
          <span className="font-display text-2xl">
            {isRental ? formatRent(property.price) : formatPkr(property.price)}
          </span>
          {rate && (
            <span className="text-sm text-text-muted">{formatPkr(rate)} per sq yd</span>
          )}
        </p>
        <Heading className="font-medium text-pretty">
          <Link
            href={`/property/${property.slug}`}
            className="group-hover:underline underline-offset-4 after:absolute after:inset-0 after:content-['']"
          >
            {property.title}
          </Link>
        </Heading>
        <p className="text-sm text-text-muted">{property.areaName}</p>
        <p className="figures text-sm text-text-muted">{facts(property).join(', ')}</p>
      </div>

      <div className="absolute top-3 right-3 z-10">
        <ShortlistButton refNo={property.refNo} title={property.title} />
      </div>
    </article>
  );
}
