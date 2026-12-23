import type { Metadata } from 'next';
import { Marketplace, searchTitle } from '@/components/property/marketplace';
import { siteUrl } from '@/lib/env';
import { parsePropertySearch } from '@/lib/validation/public';

export async function generateMetadata({ searchParams }: PageProps<'/rent'>): Promise<Metadata> {
  const filters = parsePropertySearch(await searchParams, 'RENT');
  const title = searchTitle(filters);
  // Type and area make a page worth finding. Every other combination of
  // filters points back to it, so search engines index one page, not thousands.
  const query = new URLSearchParams();
  if (filters.type) query.set('type', filters.type.toLowerCase());
  if (filters.area) query.set('area', filters.area);
  const text = query.toString();
  return {
    title,
    description: `${title}, Sindh. Prices, sizes, photos and location, with a badge on the listings our team has verified.`,
    alternates: { canonical: `${siteUrl}/rent${text ? `?${text}` : ''}` },
  };
}

export default async function RentPage({ searchParams }: PageProps<'/rent'>) {
  return (
    <main>
      <Marketplace purpose="RENT" params={await searchParams} />
    </main>
  );
}
