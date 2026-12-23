import type { Metadata } from 'next';
import Link from 'next/link';
import { ButtonLink } from '@/components/ui/button';
import { Container, Section, SectionHeading } from '@/components/ui/layout';
import { VerifiedMark } from '@/components/ui/badge';
import { PropertyCard } from '@/components/property/property-card';
import { ListingDrawing } from '@/components/property/listing-drawing';
import { CityMap } from '@/components/home/city-map';
import { PlotSizes } from '@/components/home/plot-sizes';
import { Hero } from '@/components/hero/hero';
import { BRAND } from '@/lib/brand';
import { siteUrl } from '@/lib/env';
import { attempt } from '@/server/attempt';
import { getAreaCounts, getFeaturedProperties } from '@/server/queries/properties';

export const revalidate = 300;

export const metadata: Metadata = { alternates: { canonical: siteUrl } };

/** In the order an admin works through them. The first three are compulsory. */
const REQUIRED_CHECKS = [
  ['Ownership', 'We see papers showing the person selling is the owner.'],
  ['Location', 'We confirm the property is where the listing says it is.'],
  ['Price', 'We confirm the asking price with the owner.'],
];

const EXTRA_CHECKS = ['supporting documents', 'photos and video', 'a visit in person'];

const SELL_STEPS = [
  ['Send the details', 'Type, area, size, price and photos. You can do it all from your phone.'],
  ['We review it', 'We go through the listing and contact you if anything is missing.'],
  ['It goes live', 'Nothing appears on the site until we have reviewed it.'],
  ['Buyers contact us', 'Enquiries come to our office and we pass them on to you.'],
];

export default async function HomePage() {
  const [latest, counts] = await Promise.all([
    attempt('homepage listings', () => getFeaturedProperties(6)),
    attempt('homepage area counts', getAreaCounts),
  ]);
  const listings = latest.ok ? latest.data : [];

  return (
    <main>
      <Hero />

      <Section>
        <Container className="flex flex-col gap-10">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <SectionHeading title="Latest properties" />
            {listings.length > 0 && (
              <div className="flex gap-6 font-semibold text-accent">
                <Link href="/buy" className="underline underline-offset-4">
                  All for sale
                </Link>
                <Link href="/rent" className="underline underline-offset-4">
                  All to rent
                </Link>
              </div>
            )}
          </div>
          {listings.length > 0 ? (
            <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {listings.map((property) => (
                <PropertyCard key={property.id} property={property} />
              ))}
            </div>
          ) : (
            <div className="grid items-center gap-8 rounded-lg bg-surface-sunken md:grid-cols-[20rem_1fr]">
              <div className="aspect-[4/3] overflow-hidden rounded-lg">
                <ListingDrawing type="HOUSE" floors={2} refNo="empty" />
              </div>
              <div className="flex flex-col items-start gap-4 p-6 md:p-8 md:pl-0">
                <p className="max-w-[46ch] text-lg">
                  {latest.ok
                    ? 'New listings are on their way. Tell us what you are looking for and we will get back to you.'
                    : 'Listings are not loading just now. Tell us what you are looking for and we will get back to you.'}
                </p>
                <div className="flex flex-wrap gap-3">
                  <ButtonLink href="/contact">Tell us what you need</ButtonLink>
                  <ButtonLink href="/sell" variant="secondary">
                    List your property
                  </ButtonLink>
                </div>
              </div>
            </div>
          )}
        </Container>
      </Section>

      <Section tone="sunken">
        <Container className="flex flex-col gap-10">
          <SectionHeading
            title="Where in Hyderabad?"
            description="Pick a spot on the map to see what is listed there."
          />
          <CityMap counts={counts.ok ? counts.data : null} />
        </Container>
      </Section>

      <Section>
        <Container className="grid gap-10 lg:grid-cols-[1fr_1.2fr] lg:gap-20">
          <div className="flex flex-col gap-5">
            <VerifiedMark className="size-14 text-glaze-500" />
            <SectionHeading
              title="What the verified badge means"
              description="A listing carries the badge only after our team has checked three things. A listing without it has been reviewed, but not yet checked."
            />
          </div>
          <div className="flex flex-col gap-6">
            <dl className="flex flex-col">
              {REQUIRED_CHECKS.map(([label, body]) => (
                <div
                  key={label}
                  className="grid gap-1 border-b border-border py-5 first:pt-0 sm:grid-cols-[9rem_1fr]"
                >
                  <dt className="font-display text-xl">{label}</dt>
                  <dd className="text-text-muted">{body}</dd>
                </div>
              ))}
            </dl>
            <p className="text-text-muted">
              We can also check {EXTRA_CHECKS.slice(0, -1).join(', ')} and {EXTRA_CHECKS.at(-1)}.
              Each verified listing shows exactly which checks were done, and when.
            </p>
          </div>
        </Container>
      </Section>

      <Section tone="sunken">
        <Container className="flex flex-col gap-10">
          <SectionHeading
            title="How big is that plot?"
            description="Compare any size with 120, 240 and 500 square yards."
          />
          <PlotSizes />
        </Container>
      </Section>

      <Section tone="inverse">
        <Container className="flex flex-col gap-12">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <h2 className="max-w-[20ch] font-display text-3xl md:text-4xl">
              Selling or renting out in {BRAND.city}?
            </h2>
            <ButtonLink href="/sell" variant="inverse" size="lg">
              List your property
            </ButtonLink>
          </div>
          <ol className="grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
            {SELL_STEPS.map(([step, body], index) => (
              <li key={step} className="flex flex-col gap-2 border-t border-ink-600 pt-4">
                <span className="font-display text-xl">
                  {index + 1}. {step}
                </span>
                <span className="text-sm text-ink-200">{body}</span>
              </li>
            ))}
          </ol>
        </Container>
      </Section>
    </main>
  );
}
