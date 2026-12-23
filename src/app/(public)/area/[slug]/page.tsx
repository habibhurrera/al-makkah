import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ButtonLink } from '@/components/ui/button';
import { Container } from '@/components/ui/layout';
import { PropertyCard } from '@/components/property/property-card';
import { MAP_HEIGHT, MAP_WIDTH, project } from '@/lib/city-map';
import { AREAS, type AreaInfo } from '@/lib/hyderabad-areas';
import { siteUrl } from '@/lib/env';
import { parsePropertySearch } from '@/lib/validation/public';
import { attempt } from '@/server/attempt';
import { searchProperties } from '@/server/queries/properties';

export const revalidate = 300;

export function generateStaticParams() {
  return AREAS.map(({ slug }) => ({ slug }));
}

const findArea = (slug: string) => AREAS.find((area) => area.slug === slug);

const load = (slug: string) =>
  attempt('area listings', async () => {
    const [sale, rent] = await Promise.all(
      (['SALE', 'RENT'] as const).map((purpose) =>
        searchProperties(parsePropertySearch({ area: slug, perPage: '6' }, purpose)),
      ),
    );
    return { sale, rent };
  });

export async function generateMetadata({ params }: PageProps<'/area/[slug]'>): Promise<Metadata> {
  const { slug } = await params;
  const area = findArea(slug);
  if (!area) return { title: 'Area not found' };
  const listings = await load(slug);
  const isEmpty = listings.ok && listings.data.sale.total + listings.data.rent.total === 0;
  return {
    title: `Property in ${area.name}, Hyderabad`,
    description: `Houses, plots, flats and portions for sale and to rent in ${area.name}, Hyderabad, Sindh.`,
    alternates: { canonical: `${siteUrl}/area/${slug}` },
    // Forty near-identical empty pages would drag the whole site down in search.
    robots: isEmpty ? { index: false, follow: true } : undefined,
  };
}

/** The closest other areas, or the rest of its group when it is not mapped. */
function nearby(area: AreaInfo): AreaInfo[] {
  if (!area.point) return AREAS.filter((a) => a.group === area.group && a.slug !== area.slug).slice(0, 6);
  const [x, y] = project(...(area.point as [number, number]));
  return AREAS.flatMap((other) => {
    if (!other.point || other.slug === area.slug) return [];
    const [ox, oy] = project(...(other.point as [number, number]));
    return [{ other, distance: Math.hypot(ox - x, oy - y) }];
  })
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 6)
    .map(({ other }) => other);
}

function AreaMap({ area }: { area: AreaInfo }) {
  if (!area.point) return null;
  const [x, y] = project(area.point[0], area.point[1]);
  const [w, h] = [520, 390];
  const left = Math.min(Math.max(x - w / 2, 0), MAP_WIDTH - w);
  const top = Math.min(Math.max(y - h / 2, 0), MAP_HEIGHT - h);
  const layer = { width: MAP_WIDTH, height: MAP_HEIGHT };
  return (
    <figure className="flex flex-col gap-2">
      <svg
        viewBox={`${left} ${top} ${w} ${h}`}
        role="img"
        aria-label={`Map showing where ${area.name} is in Hyderabad`}
        className="w-full rounded-lg bg-[#f4efe6]"
      >
        <use {...layer} href="/map/hyderabad.svg#water" fill="var(--color-glaze-200)" />
        <use {...layer} href="/map/hyderabad.svg#minor" fill="none" stroke="#ddd2be" strokeWidth="2" />
        <use {...layer} href="/map/hyderabad.svg#major" fill="none" stroke="#c4b391" strokeWidth="4" />
        <use {...layer} href="/map/hyderabad.svg#rail" fill="none" stroke="#9a8d78" strokeWidth="2" strokeDasharray="8 5" />
        <circle cx={x} cy={y} r="30" fill="var(--color-brand-500)" opacity="0.2" />
        <circle cx={x} cy={y} r="10" fill="var(--color-brand-500)" stroke="#fff" strokeWidth="3" />
      </svg>
      <figcaption className="text-xs text-text-subtle">
        Map data ©{' '}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="underline">
          OpenStreetMap contributors
        </a>
      </figcaption>
    </figure>
  );
}

export default async function AreaPage({ params }: PageProps<'/area/[slug]'>) {
  const { slug } = await params;
  const area = findArea(slug);
  if (!area) notFound();
  const listings = await load(slug);

  const sections = listings.ok
    ? [
        { title: 'For sale', path: '/buy', result: listings.data.sale },
        { title: 'To rent', path: '/rent', result: listings.data.rent },
      ].filter(({ result }) => result.total > 0)
    : [];

  return (
    <main>
      <Container className="flex flex-col gap-14 py-10 md:py-14">
        <div className="grid items-center gap-8 md:grid-cols-2 lg:gap-16">
          <div className="flex flex-col items-start gap-5">
            <h1 className="font-display text-4xl md:text-5xl">{area.name}</h1>
            <p className="text-lg text-text-muted">
              {!listings.ok
                ? 'Listings are not loading just now. Tell us what you need here and we will get back to you.'
                : sections.length === 0
                  ? 'Nothing is listed here today. Tell us what you need and we will get back to you.'
                  : sections.map(({ title, result }) => `${result.total} ${title.toLowerCase()}`).join(', ') + '.'}
            </p>
            <ButtonLink href={`/contact?area=${area.slug}`} variant={sections.length > 0 ? 'secondary' : 'primary'}>
              Tell us what you need
            </ButtonLink>
            <div className="flex flex-col gap-1 pt-3">
              <h2 className="text-sm font-semibold">Close by</h2>
              <ul className="flex flex-wrap gap-x-4">
                {nearby(area).map((other) => (
                  <li key={other.slug}>
                    <Link href={`/area/${other.slug}`} className="inline-block py-1.5 text-text-muted underline underline-offset-4 hover:text-text">
                      {other.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <AreaMap area={area} />
        </div>

        {sections.map(({ title, path, result }) => (
          <section key={path} className="flex flex-col gap-8">
            <div className="flex items-end justify-between gap-4">
              <h2 className="font-display text-3xl">{title}</h2>
              {result.total > result.items.length && (
                <Link href={`${path}?area=${area.slug}`} className="font-semibold text-accent underline underline-offset-4">
                  See all {result.total}
                </Link>
              )}
            </div>
            <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {result.items.map((property) => (
                <PropertyCard key={property.id} property={property} />
              ))}
            </div>
          </section>
        ))}
      </Container>
    </main>
  );
}
