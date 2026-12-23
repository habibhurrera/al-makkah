import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { SampleBadge, VerifiedBadge, VerifiedMark } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/button';
import { Container } from '@/components/ui/layout';
import { ErrorState } from '@/components/ui/states';
import { ListingDrawing } from '@/components/property/listing-drawing';
import { MobileContactBar, PropertyContact } from '@/components/property/property-contact';
import { PropertyGallery } from '@/components/property/property-gallery';
import { PropertyLocation } from '@/components/property/property-location';
import { PropertyCard } from '@/components/property/property-card';
import { ShareButton } from '@/components/property/share-button';
import { ShortlistButton } from '@/components/shortlist/shortlist-button';
import { serialiseJsonLd } from '@/lib/json-ld';
import { siteUrl } from '@/lib/env';
import { PURPOSE_PATH } from '@/lib/search-options';
import { convertArea, formatArea, formatPkr, formatRent, pricePerSqYd } from '@/lib/units';
import { PROPERTY_TYPE_LABEL } from '@/types/property';
import { attempt } from '@/server/attempt';
import { getPropertyBySlug, getPublishedSlugs, getSimilarProperties } from '@/server/queries/properties';
import { getSiteSettings } from '@/server/queries/settings';

/**
 * Prerendered, then revalidated every five minutes.
 *
 * Property pages are the ones search engines index and buyers share, so they
 * are the pages that most want to come from the CDN rather than a cold
 * function. The CSP for public routes carries no nonce precisely so this is
 * possible - see src/proxy.ts.
 */
export const revalidate = 300;

export async function generateStaticParams() {
  try {
    const slugs = await getPublishedSlugs();
    return slugs.map(({ slug }) => ({ slug }));
  } catch {
    // No database at build time (a preview build without env vars, say).
    // Pages still render on demand.
    return [];
  }
}

export async function generateMetadata({
  params,
}: PageProps<'/property/[slug]'>): Promise<Metadata> {
  const { slug } = await params;
  const found = await attempt('listing', () => getPropertyBySlug(slug));
  // No title of its own during an outage, and nothing that would tell a search
  // engine to drop the listing.
  if (!found.ok) return {};
  const property = found.data;
  if (!property) return { title: 'Property not found' };

  const price =
    property.purpose === 'RENT'
      ? formatRent(property.price)
      : formatPkr(property.price);
  const description = `${property.title} in ${property.areaRelation.name}, Hyderabad. ${price}. ${formatArea(
    property.areaValue,
    property.areaUnit,
  )}.`;

  return {
    title: property.title,
    description,
    // A demonstration listing must never reach a search engine as a real home.
    robots: property.isSample ? { index: false } : undefined,
    alternates: { canonical: `${siteUrl}/property/${property.slug}` },
    openGraph: {
      title: property.title,
      description,
      type: 'website',
    },
  };
}

const FURNISHING_LABEL = {
  UNFURNISHED: 'Unfurnished',
  SEMI_FURNISHED: 'Semi-furnished',
  FURNISHED: 'Furnished',
} as const;

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="font-display text-2xl">{title}</h2>
      {children}
    </section>
  );
}

/** The database is down and nobody has opened this listing recently. */
function ListingUnavailable() {
  return (
    <main>
      <Container className="flex min-h-[60vh] flex-col justify-center py-16">
        <ErrorState
          title="This property is not loading"
          description="The fault is on our side. Try again in a few minutes, or ask us about it directly."
          action={<ButtonLink href="/contact">Ask about this property</ButtonLink>}
        />
      </Container>
    </main>
  );
}

export default async function PropertyDetailPage({ params }: PageProps<'/property/[slug]'>) {
  const { slug } = await params;
  const [found, settings] = await Promise.all([
    attempt('listing', () => getPropertyBySlug(slug)),
    getSiteSettings(),
  ]);
  if (!found.ok) return <ListingUnavailable />;
  const property = found.data;

  // An unpublished listing is indistinguishable from one that never existed.
  if (!property) notFound();

  const area = property.areaRelation;
  const similar = await attempt('similar listings', () =>
    getSimilarProperties({ ...property, areaSlug: area.slug }),
  );

  const images = property.media.filter((m) => m.kind === 'IMAGE');
  const videos = property.media.filter((m) => m.kind === 'VIDEO');
  const floorPlans = property.media.filter((m) => m.kind === 'FLOOR_PLAN');
  const isRental = property.purpose === 'RENT';
  const path = PURPOSE_PATH[property.purpose];
  const rate = isRental ? null : pricePerSqYd(property.price, property.areaValue, property.areaUnit);

  const otherSizes = (['SQ_YD', 'SQ_FT', 'MARLA'] as const)
    .filter((unit) => unit !== property.areaUnit)
    .map((unit) => {
      const size = convertArea(property.areaValue, property.areaUnit, unit);
      return formatArea(size < 100 ? Number(size.toFixed(1)) : Math.round(size), unit);
    });

  const utilities = [
    property.hasElectricity && 'Electricity',
    property.hasGas && 'Gas',
    property.hasWater && 'Water',
    property.hasSecurity && 'Security',
  ].filter(Boolean);

  // A blank is left out, never shown as a zero or a dash.
  const details = (
    [
      ['Type', PROPERTY_TYPE_LABEL[property.type]],
      ['Size', formatArea(property.areaValue, property.areaUnit)],
      ['Bedrooms', property.bedrooms || null],
      ['Bathrooms', property.bathrooms || null],
      ['Floors', property.floors || null],
      ['Parking spaces', property.parking || null],
      ['Year built', property.yearBuilt],
      ['Furnishing', property.furnishing && FURNISHING_LABEL[property.furnishing]],
      ['Facing', property.facing],
      ['Utilities', utilities.join(', ')],
      ['Reference', property.refNo],
    ] as [string, string | number | null][]
  ).filter(([, value]) => value);

  const record = property.verification;
  const checks: [string, boolean][] = record
    ? [
        ['Ownership papers seen', record.ownershipChecked],
        ['Location confirmed', record.locationChecked],
        ['Price confirmed with the owner', record.priceConfirmed],
        ['Supporting documents seen', record.documentsChecked],
        ['Photos and video checked', record.mediaChecked],
        ['Visited by our team', record.siteVisited],
      ]
    : [];

  return (
    <main>
      {/* Structured data so search engines read this as a real listing. Text in
          it can come from the public sell form, hence serialiseJsonLd. */}
      {!property.isSample && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serialiseJsonLd({
              '@context': 'https://schema.org',
              '@type': 'RealEstateListing',
              name: property.title,
              description: property.description,
              url: `${siteUrl}/property/${property.slug}`,
              datePosted: property.publishedAt?.toISOString(),
              image: images.map((image) => image.url),
              offers: {
                '@type': 'Offer',
                price: property.price,
                priceCurrency: 'PKR',
                availability: 'https://schema.org/InStock',
              },
              address: {
                '@type': 'PostalAddress',
                addressLocality: `${area.name}, Hyderabad`,
                addressRegion: 'Sindh',
                addressCountry: 'PK',
              },
            }),
          }}
        />
      )}

      <Container className="flex flex-col gap-8 py-6 md:py-10">
        <nav aria-label="Breadcrumb" className="text-sm text-text-muted">
          <ol className="flex flex-wrap gap-x-2">
            <li>
              <Link href={path} className="underline underline-offset-4 hover:text-text">
                {isRental ? 'To rent' : 'For sale'}
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li>
              <Link href={`${path}?area=${area.slug}`} className="underline underline-offset-4 hover:text-text">
                {area.name}
              </Link>
            </li>
          </ol>
        </nav>

        {property.isSample && (
          <p className="rounded-md bg-warning-50 px-4 py-3 text-warning-500">
            This is a sample listing, here to show how the site works. The property does not exist.
          </p>
        )}

        {images.length > 0 ? (
          <PropertyGallery
            images={images.map((image, index) => ({
              id: image.id,
              url: image.url,
              thumbnailUrl: image.thumbnailUrl,
              alt: image.altText ?? `${property.title}, photo ${index + 1}`,
            }))}
          />
        ) : (
          <figure className="flex flex-col gap-2">
            <div className="h-64 overflow-hidden rounded-lg md:h-96">
              <ListingDrawing type={property.type} floors={property.floors} refNo={property.refNo} whole />
            </div>
            <figcaption className="text-sm text-text-muted">
              No photos yet. This is a drawing of the kind of property, not of this one.
            </figcaption>
          </figure>
        )}

        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-16">
          <div className="flex flex-col gap-12">
            <header className="flex flex-col gap-4">
              {(property.isVerified || property.isSample) && (
                <div className="flex flex-wrap gap-2">
                  <VerifiedBadge isVerified={property.isVerified} />
                  <SampleBadge isSample={property.isSample} />
                </div>
              )}
              <div className="flex flex-col gap-1">
                <h1 className="font-display text-3xl md:text-4xl">{property.title}</h1>
                <p className="text-lg text-text-muted">
                  {property.addressLine ? `${property.addressLine}, ` : ''}
                  {area.name}, Hyderabad
                </p>
              </div>
              <div className="flex flex-wrap items-end justify-between gap-4">
                <p className="figures flex flex-col">
                  <span className="font-display text-3xl">
                    {isRental ? formatRent(property.price) : formatPkr(property.price)}
                  </span>
                  {rate && <span className="text-text-muted">{formatPkr(rate)} per sq yd</span>}
                </p>
                <div className="flex gap-2">
                  <ShortlistButton refNo={property.refNo} title={property.title} variant="full" />
                  <ShareButton title={property.title} />
                </div>
              </div>
            </header>

            <Block title="Details">
              <dl className="figures grid grid-cols-2 gap-x-8 sm:grid-cols-3">
                {details.map(([label, value]) => (
                  <div key={label} className="flex flex-col border-b border-border py-3">
                    <dt className="text-sm text-text-muted">{label}</dt>
                    <dd className="font-semibold">{value}</dd>
                  </div>
                ))}
              </dl>
              <p className="figures text-sm text-text-muted">
                The same size in other units: {otherSizes.join(', ')}.
              </p>
            </Block>

            {property.description && (
              <Block title="Description">
                <div className="max-w-(--measure) whitespace-pre-line">{property.description}</div>
              </Block>
            )}

            <Block title={property.isVerified ? 'What we checked' : 'Not verified yet'}>
              {property.isVerified ? (
                <>
                  <ul className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
                    {checks
                      .filter(([, done]) => done)
                      .map(([label]) => (
                        <li key={label} className="flex items-center gap-3">
                          <VerifiedMark className="size-5 text-glaze-500" />
                          {label}
                        </li>
                      ))}
                  </ul>
                  {record?.verifiedAt && (
                    <p className="text-sm text-text-muted">
                      Verified on{' '}
                      {record.verifiedAt.toLocaleDateString('en-GB', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                        timeZone: 'Asia/Karachi',
                      })}
                      .
                    </p>
                  )}
                </>
              ) : (
                <p className="max-w-(--measure) text-text-muted">
                  We have reviewed this listing but not yet confirmed its ownership, location and
                  price. Ask us where that stands before you pay anything.
                </p>
              )}
            </Block>

            {property.amenities.length > 0 && (
              <Block title="Amenities">
                <ul className="grid gap-x-8 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
                  {property.amenities.map((amenity) => (
                    <li key={amenity}>{amenity}</li>
                  ))}
                </ul>
              </Block>
            )}

            {videos.length > 0 && (
              <Block title="Video">
                {videos.map((video) => (
                  <video key={video.id} controls preload="metadata" className="w-full rounded-lg bg-ink-950">
                    <source src={video.url} />
                    Your browser does not support video playback.
                  </video>
                ))}
              </Block>
            )}

            {floorPlans.length > 0 && (
              <Block title="Floor plan">
                <div className="grid gap-3 sm:grid-cols-2">
                  {floorPlans.map((plan) => (
                    <div key={plan.id} className="relative aspect-[4/3] overflow-hidden rounded-lg bg-surface-sunken">
                      <Image src={plan.url} alt={plan.altText ?? 'Floor plan'} fill sizes="50vw" className="object-contain" />
                    </div>
                  ))}
                </div>
              </Block>
            )}

            {property.latitude !== null && property.longitude !== null && (
              <PropertyLocation latitude={property.latitude} longitude={property.longitude} />
            )}
          </div>

          <aside className="lg:sticky lg:top-24 lg:self-start">
            <PropertyContact property={property} settings={settings} />
          </aside>
        </div>

        {similar.ok && similar.data.length > 0 && (
          <section className="flex flex-col gap-8 border-t border-border pt-12">
            <h2 className="font-display text-3xl">Similar properties</h2>
            <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {similar.data.map((item) => (
                <PropertyCard key={item.id} property={item} />
              ))}
            </div>
          </section>
        )}
      </Container>

      <MobileContactBar property={property} settings={settings} />
    </main>
  );
}
