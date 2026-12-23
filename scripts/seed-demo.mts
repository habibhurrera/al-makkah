/**
 * Adds sample listings, so the site can be shown before there is any real
 * property in it. Every one has a DEMO- reference, and the site labels anything
 * with such a reference "Sample listing" (see src/lib/samples.ts).
 *
 * Add:     npm run db:demo
 * Remove:  npm run db:demo:remove
 *
 * Works on whichever database .env.local points at, and asks first. Pass --yes
 * to skip the question.
 */
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { config as loadEnv } from 'dotenv';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, type AreaUnit, type PropertyType, type Purpose } from '../src/generated/prisma/index.js';
import { AREAS, areaSlug } from '../src/lib/hyderabad-areas';
import { SAMPLE_REF_PREFIX } from '../src/lib/samples';
import { toSqFt } from '../src/lib/units';

loadEnv({ path: '.env.local', quiet: true });

type Sample = {
  title: string;
  area: string;
  purpose: Purpose;
  type: PropertyType;
  price: number;
  size: [number, AreaUnit];
  rooms?: [beds: number, baths: number, floors: number];
  facing?: string;
  verified?: boolean;
  featured?: boolean;
  text: string;
};

const LAKH = 100_000;
const CRORE = 10_000_000;

// Prices and sizes are made up to fill the page. They are not market data.
const SAMPLES: Sample[] = [
  { title: 'Double-storey house near the park', area: 'Latifabad Unit 6', purpose: 'SALE', type: 'HOUSE', price: 3.4 * CRORE, size: [240, 'SQ_YD'], rooms: [5, 4, 2], facing: 'South-west', verified: true, featured: true, text: 'Two floors with separate entrances, a covered porch for one car and an open roof.' },
  { title: 'Corner plot in Kohsar', area: 'Kohsar Housing Society', purpose: 'SALE', type: 'PLOT', price: 1.35 * CRORE, size: [200, 'SQ_YD'], facing: 'West', verified: true, text: 'Corner plot with a boundary wall on two sides.' },
  { title: 'Three-bed flat with lift', area: 'Qasimabad', purpose: 'SALE', type: 'FLAT', price: 95 * LAKH, size: [1250, 'SQ_FT'], rooms: [3, 2, 4], text: 'Third floor, lift, and a balcony on the breeze side.' },
  { title: 'Bungalow with a lawn', area: 'Hyderabad Cantonment', purpose: 'SALE', type: 'BUNGALOW', price: 9.5 * CRORE, size: [600, 'SQ_YD'], rooms: [6, 6, 2], facing: 'North', verified: true, text: 'Front and back lawns, servant quarter and parking for three cars.' },
  { title: 'Ground-floor portion for a family', area: 'Latifabad Unit 8', purpose: 'RENT', type: 'PORTION', price: 38_000, size: [160, 'SQ_YD'], rooms: [2, 2, 2], text: 'Ground floor with its own meter and gate.' },
  { title: 'Two-bed flat close to the bypass road', area: 'Naseem Nagar', purpose: 'RENT', type: 'FLAT', price: 28_000, size: [950, 'SQ_FT'], rooms: [2, 2, 4], verified: true, text: 'Second floor, tiled, with separate gas and electricity meters.' },
  { title: 'Shop and office above', area: 'Auto Bhan Road', purpose: 'RENT', type: 'COMMERCIAL', price: 1.4 * LAKH, size: [900, 'SQ_FT'], text: 'Ground-floor shop with an office on the first floor.' },
  { title: 'Compact house on a wide street', area: 'Latifabad Unit 11', purpose: 'SALE', type: 'HOUSE', price: 1.15 * CRORE, size: [120, 'SQ_YD'], rooms: [3, 3, 2], text: 'Two floors on a 30-foot street.' },
  { title: 'Three-storey house for two families', area: 'Bhittai Nagar', purpose: 'SALE', type: 'HOUSE', price: 4.2 * CRORE, size: [300, 'SQ_YD'], rooms: [8, 7, 3], facing: 'East', text: 'Each floor works as its own home.' },
  { title: 'House to rent near Hala Naka', area: 'Hala Naka', purpose: 'RENT', type: 'HOUSE', price: 55_000, size: [200, 'SQ_YD'], rooms: [4, 3, 2], text: 'Whole house with roof access and parking.' },
  { title: 'Residential plot', area: 'Latifabad Unit 12', purpose: 'SALE', type: 'PLOT', price: 48 * LAKH, size: [120, 'SQ_YD'], text: 'Level plot, ready to build on.' },
  { title: 'Showroom on the main road', area: 'Saddar', purpose: 'SALE', type: 'COMMERCIAL', price: 6.8 * CRORE, size: [180, 'SQ_YD'], verified: true, text: 'Glass front, two floors.' },
  { title: 'Upper portion with open roof', area: 'Citizen Colony', purpose: 'RENT', type: 'PORTION', price: 45_000, size: [240, 'SQ_YD'], rooms: [3, 3, 2], text: 'First floor and the whole roof.' },
  { title: 'Single-storey house', area: 'Hussainabad', purpose: 'SALE', type: 'HOUSE', price: 88 * LAKH, size: [100, 'SQ_YD'], rooms: [2, 2, 1], text: 'One floor with foundations for a second.' },
];

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error('DATABASE_URL is not set. Copy .env.example to .env.local.');
  process.exit(1);
}

const removing = process.argv.includes('--remove');
const { hostname, pathname } = new URL(connectionString);
if (!process.argv.includes('--yes')) {
  const prompt = createInterface({ input: stdin, output: stdout });
  const answer = await prompt.question(
    `${removing ? 'Remove all sample listings from' : `Add ${SAMPLES.length} sample listings to`} ${hostname}${pathname}? (y/N) `,
  );
  prompt.close();
  if (answer.trim().toLowerCase() !== 'y') process.exit(0);
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

if (removing) {
  const samples = { refNo: { startsWith: SAMPLE_REF_PREFIX } };
  const { count } = await prisma.property.deleteMany({ where: samples });
  console.log(`Removed ${count} sample listings.`);
} else {
  const areas = new Map((await prisma.area.findMany()).map((area) => [area.slug, area.id]));
  let added = 0;
  for (const [index, sample] of SAMPLES.entries()) {
    const slug = areaSlug(sample.area);
    const areaId = areas.get(slug);
    if (!areaId) {
      console.warn(`Skipped "${sample.title}": area ${sample.area} is not in the database.`);
      continue;
    }
    const refNo = `${SAMPLE_REF_PREFIX}${String(index + 1).padStart(3, '0')}`;
    const point = AREAS.find((area) => area.slug === slug)?.point;
    const now = new Date();
    const data = {
      title: sample.title,
      slug: `sample-${areaSlug(sample.title)}-${index + 1}`,
      description: `${sample.text}\n\nThis is a sample listing. The property does not exist.`,
      purpose: sample.purpose,
      type: sample.type,
      price: sample.price,
      areaValue: sample.size[0],
      areaUnit: sample.size[1],
      areaSqFt: toSqFt(...sample.size),
      bedrooms: sample.rooms?.[0],
      bathrooms: sample.rooms?.[1],
      floors: sample.rooms?.[2],
      facing: sample.facing,
      hasElectricity: sample.type !== 'PLOT',
      hasGas: sample.type !== 'PLOT',
      hasWater: sample.type !== 'PLOT',
      areaId,
      // A little off the area's centre, so pins do not stack.
      latitude: point ? point[0] + ((index % 5) - 2) * 0.0006 : null,
      longitude: point ? point[1] + ((index % 3) - 1) * 0.0008 : null,
      status: 'PUBLISHED' as const,
      verificationStatus: sample.verified ? ('VERIFIED' as const) : ('UNVERIFIED' as const),
      isFeatured: !!sample.featured,
      publishedAt: new Date(now.getTime() - index * 60 * 60 * 1000),
    };
    await prisma.property.upsert({
      where: { refNo },
      update: data,
      create: {
        ...data,
        refNo,
        ...(sample.verified && {
          verification: {
            create: {
              status: 'VERIFIED',
              verifiedAt: now,
              ownershipChecked: true,
              locationChecked: true,
              priceConfirmed: true,
              siteVisited: index % 2 === 0,
            },
          },
        }),
      },
    });
    added += 1;
  }
  console.log(`${added} sample listings are live. Remove them with: npm run db:demo:remove`);
}

await prisma.$disconnect();
