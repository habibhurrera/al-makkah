import 'server-only';
import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { prisma } from '@/lib/db';
import type { Prisma, PropertyType } from '@/generated/prisma';
import type { PropertyCardData } from '@/types/property';
import type { PropertySearchInput } from '@/lib/validation/public';
import { publicMediaUrl } from '@/lib/storage';
import { isSampleRef } from '@/lib/samples';
import { LISTING_TAG } from '@/server/listing-changed';

/**
 * Public property queries.
 *
 * Two rules hold everywhere in this file:
 *
 * 1. Every query is constrained to status PUBLISHED. There is no parameter to
 *    relax that - admin views use a separate module.
 * 2. Filtering, sorting and pagination happen in Postgres against indexed
 *    columns. Nothing pulls a listing set into memory to filter it.
 */

const CARD_SELECT = {
  id: true,
  slug: true,
  refNo: true,
  title: true,
  purpose: true,
  type: true,
  price: true,
  areaValue: true,
  areaUnit: true,
  bedrooms: true,
  bathrooms: true,
  floors: true,
  facing: true,
  verificationStatus: true,
  isFeatured: true,
  areaRelation: { select: { name: true, slug: true } },
  media: {
    where: { kind: 'IMAGE' as const, uploadStatus: 'READY' as const },
    orderBy: { sortOrder: 'asc' as const },
    take: 1,
    select: { storagePath: true, thumbnailPath: true },
  },
  _count: {
    select: { media: { where: { kind: 'VIDEO' as const, uploadStatus: 'READY' as const } } },
  },
} satisfies Prisma.PropertySelect;

type CardRow = Prisma.PropertyGetPayload<{ select: typeof CARD_SELECT }>;

/**
 * Maps a database row to what a card renders.
 *
 * verificationStatus is collapsed to a boolean here, server-side. The client
 * never receives the raw status, so it cannot render a verified badge the
 * database did not authorise.
 */
function toCardData(row: CardRow): PropertyCardData {
  return {
    id: row.id,
    slug: row.slug,
    refNo: row.refNo,
    title: row.title,
    purpose: row.purpose,
    type: row.type,
    price: Number(row.price),
    areaValue: Number(row.areaValue),
    areaUnit: row.areaUnit,
    areaName: row.areaRelation.name,
    areaSlug: row.areaRelation.slug,
    bedrooms: row.bedrooms,
    bathrooms: row.bathrooms,
    floors: row.floors,
    facing: row.facing,
    isSample: isSampleRef(row.refNo),
    isVerified: row.verificationStatus === 'VERIFIED',
    isFeatured: row.isFeatured,
    hasVideo: row._count.media > 0,
    imageUrl: row.media[0] ? publicMediaUrl(row.media[0].storagePath) : null,
    thumbnailUrl: row.media[0]?.thumbnailPath
      ? publicMediaUrl(row.media[0].thumbnailPath)
      : null,
  };
}

const ORDER_BY: Record<
  PropertySearchInput['sort'],
  Prisma.PropertyOrderByWithRelationInput[]
> = {
  newest: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
  price_asc: [{ price: 'asc' }],
  price_desc: [{ price: 'desc' }],
  area_asc: [{ areaSqFt: 'asc' }],
  area_desc: [{ areaSqFt: 'desc' }],
};

function buildWhere(filters: PropertySearchInput): Prisma.PropertyWhereInput {
  const where: Prisma.PropertyWhereInput = {
    status: 'PUBLISHED',
    purpose: filters.purpose,
  };

  // People say flat and apartment for the same thing.
  if (filters.type === 'FLAT' || filters.type === 'APARTMENT') {
    where.type = { in: ['FLAT', 'APARTMENT'] };
  } else if (filters.type) {
    where.type = filters.type;
  }
  if (filters.area) where.areaRelation = { slug: filters.area };
  else if (filters.areaId) where.areaId = filters.areaId;
  if (filters.bedrooms !== undefined) where.bedrooms = { gte: filters.bedrooms };
  if (filters.bathrooms !== undefined) where.bathrooms = { gte: filters.bathrooms };
  if (filters.verifiedOnly) where.verificationStatus = 'VERIFIED';
  if (filters.withVideo) {
    where.media = { some: { kind: 'VIDEO', uploadStatus: 'READY' } };
  }

  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    where.price = {
      ...(filters.minPrice !== undefined ? { gte: filters.minPrice } : {}),
      ...(filters.maxPrice !== undefined ? { lte: filters.maxPrice } : {}),
    };
  }

  if (filters.minAreaSqFt !== undefined || filters.maxAreaSqFt !== undefined) {
    where.areaSqFt = {
      ...(filters.minAreaSqFt !== undefined ? { gte: filters.minAreaSqFt } : {}),
      ...(filters.maxAreaSqFt !== undefined ? { lte: filters.maxAreaSqFt } : {}),
    };
  }

  return where;
}

export type PropertySearchResult = {
  items: PropertyCardData[];
  total: number;
  page: number;
  perPage: number;
  totalPages: number;
};

export async function searchProperties(
  filters: PropertySearchInput,
): Promise<PropertySearchResult> {
  const where = buildWhere(filters);
  const skip = (filters.page - 1) * filters.perPage;

  const [rows, total] = await Promise.all([
    prisma.property.findMany({
      where,
      select: CARD_SELECT,
      orderBy: ORDER_BY[filters.sort],
      skip,
      take: filters.perPage,
    }),
    prisma.property.count({ where }),
  ]);

  return {
    items: rows.map(toCardData),
    total,
    page: filters.page,
    perPage: filters.perPage,
    totalPages: Math.max(1, Math.ceil(total / filters.perPage)),
  };
}

/** Homepage strip. Featured first, then most recent. */
export async function getFeaturedProperties(limit = 3): Promise<PropertyCardData[]> {
  const rows = await prisma.property.findMany({
    where: { status: 'PUBLISHED' },
    select: CARD_SELECT,
    orderBy: [{ isFeatured: 'desc' }, { publishedAt: 'desc' }],
    take: limit,
  });
  return rows.map(toCardData);
}

/** Up to twelve listings by reference number, for a saved shortlist. */
export async function getPropertiesByRef(refs: string[]): Promise<PropertyCardData[]> {
  if (refs.length === 0) return [];
  const rows = await prisma.property.findMany({
    where: { status: 'PUBLISHED', refNo: { in: refs.slice(0, 12) } },
    select: CARD_SELECT,
  });
  const cards = rows.map(toCardData);
  // In the order they were saved, not the order Postgres found them.
  return refs.flatMap((ref) => cards.filter((card) => card.refNo === ref));
}

/**
 * Other listings a visitor to this one might want: same purpose, and the same
 * area or the same type at a comparable price. Same area first.
 */
export async function getSimilarProperties(
  property: { id: string; purpose: PropertySearchInput['purpose']; type: PropertyType; price: number; areaSlug: string },
  limit = 3,
): Promise<PropertyCardData[]> {
  const rows = await prisma.property.findMany({
    where: {
      status: 'PUBLISHED',
      purpose: property.purpose,
      id: { not: property.id },
      OR: [
        { areaRelation: { slug: property.areaSlug } },
        {
          type: property.type,
          price: { gte: property.price * 0.6, lte: property.price * 1.5 },
        },
      ],
    },
    select: CARD_SELECT,
    orderBy: [{ publishedAt: 'desc' }],
    take: 12,
  });
  return rows
    .map(toCardData)
    .sort(
      (a, b) =>
        Number(b.areaSlug === property.areaSlug) - Number(a.areaSlug === property.areaSlug),
    )
    .slice(0, limit);
}

export type MapPin = {
  slug: string;
  refNo: string;
  title: string;
  price: number;
  purpose: PropertySearchInput['purpose'];
  latitude: number;
  longitude: number;
};

/** Matching listings that have a location, for the results map. */
export async function getMapPins(filters: PropertySearchInput): Promise<MapPin[]> {
  const rows = await prisma.property.findMany({
    where: { ...buildWhere(filters), latitude: { not: null }, longitude: { not: null } },
    select: { slug: true, refNo: true, title: true, price: true, purpose: true, latitude: true, longitude: true },
    orderBy: ORDER_BY[filters.sort],
    take: 200,
  });
  return rows.map((row) => ({
    ...row,
    price: Number(row.price),
    latitude: row.latitude as number,
    longitude: row.longitude as number,
  }));
}

export type AreaCounts = Record<string, { sale: number; rent: number }>;

/** Published listings per area slug. Areas with none are simply absent. */
export async function getAreaCounts(): Promise<AreaCounts> {
  const [groups, areas] = await Promise.all([
    prisma.property.groupBy({
      by: ['areaId', 'purpose'],
      where: { status: 'PUBLISHED' },
      _count: { _all: true },
    }),
    prisma.area.findMany({ where: { isActive: true }, select: { id: true, slug: true } }),
  ]);

  const slugById = new Map(areas.map((area) => [area.id, area.slug]));
  const counts: AreaCounts = {};
  for (const group of groups) {
    const slug = slugById.get(group.areaId);
    if (!slug) continue;
    counts[slug] ??= { sale: 0, rent: 0 };
    counts[slug][group.purpose === 'SALE' ? 'sale' : 'rent'] = group._count._all;
  }
  return counts;
}

/** Every active area, including ones an admin added after the seed. */
export async function getActiveAreas(): Promise<{ name: string; slug: string }[]> {
  return prisma.area.findMany({
    where: { isActive: true },
    select: { name: true, slug: true },
    orderBy: { sortOrder: 'asc' },
  });
}

/**
 * Full listing for the detail page. Returns null for anything not published,
 * which the page turns into a 404 - an unpublished listing must not be
 * distinguishable from one that does not exist.
 *
 * Remembered for five minutes and expired by listingChanged(). If the database
 * is unreachable when the five minutes are up, Next keeps serving the last
 * good copy, so listings stay readable through an outage.
 */
const readProperty = unstable_cache(async (slug: string) => {
  const property = await prisma.property.findFirst({
    where: { slug, status: 'PUBLISHED' },
    select: {
      id: true,
      slug: true,
      refNo: true,
      title: true,
      description: true,
      purpose: true,
      type: true,
      price: true,
      areaValue: true,
      areaUnit: true,
      bedrooms: true,
      bathrooms: true,
      floors: true,
      parking: true,
      yearBuilt: true,
      furnishing: true,
      facing: true,
      hasElectricity: true,
      hasGas: true,
      hasWater: true,
      hasSecurity: true,
      addressLine: true,
      latitude: true,
      longitude: true,
      verificationStatus: true,
      isFeatured: true,
      publishedAt: true,
      areaRelation: { select: { name: true, slug: true } },
      amenities: { select: { amenity: { select: { name: true } } } },
      media: {
        where: { uploadStatus: 'READY' },
        orderBy: [{ kind: 'asc' }, { sortOrder: 'asc' }],
        select: {
          id: true,
          kind: true,
          storagePath: true,
          thumbnailPath: true,
          width: true,
          height: true,
          altText: true,
        },
      },
      // Only the outcome and date - never adminNotes or internal remarks.
      verification: {
        select: {
          status: true,
          verifiedAt: true,
          ownershipChecked: true,
          documentsChecked: true,
          locationChecked: true,
          mediaChecked: true,
          priceConfirmed: true,
          siteVisited: true,
        },
      },
    },
  });

  if (!property) return null;

  return {
    ...property,
    price: Number(property.price),
    areaValue: Number(property.areaValue),
    isVerified: property.verificationStatus === 'VERIFIED',
    isSample: isSampleRef(property.refNo),
    amenities: property.amenities.map((entry) => entry.amenity.name),
    media: property.media.map((item) => ({
      ...item,
      url: publicMediaUrl(item.storagePath),
      // Small tiles in the gallery use the derived file; the hero and the
      // lightbox-sized images use the original.
      thumbnailUrl: item.thumbnailPath ? publicMediaUrl(item.thumbnailPath) : null,
    })),
  };
}, ['property-by-slug'], { revalidate: 300, tags: [LISTING_TAG] });

const asDate = (value: Date | string | null) => (value ? new Date(value) : null);

export const getPropertyBySlug = cache(async (slug: string) => {
  const property = await readProperty(slug);
  if (!property) return null;
  // The cache stores JSON, which turns dates into text.
  return {
    ...property,
    publishedAt: asDate(property.publishedAt),
    verification: property.verification && {
      ...property.verification,
      verifiedAt: asDate(property.verification.verifiedAt),
    },
  };
});

/** Slugs for the sitemap. */
export async function getPublishedSlugs() {
  return prisma.property.findMany({
    where: { status: 'PUBLISHED' },
    select: { slug: true, refNo: true, updatedAt: true },
  });
}
