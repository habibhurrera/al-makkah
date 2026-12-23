import { z } from 'zod';

/**
 * Validation schemas for input that arrives from the public internet.
 *
 * The security property here is structural: these schemas contain NO field for
 * status, verificationStatus, isFeatured, publishedAt, adminNotes or refNo.
 * Because the parsed output is the only thing handed to Prisma, a hostile
 * client cannot set those columns even if it sends them - they are stripped
 * before the data reaches the database layer, not merely ignored by convention.
 *
 * Admin schemas live in a separate file and are never reachable from a public
 * route handler.
 */

/**
 * A form posts every field it contains, and a blank one arrives as ''. Left
 * alone, '' fails an "optional" email, and coerces an optional number to 0 -
 * a house with zero bedrooms nobody claimed. Blank means "not given".
 */
const blankToUndefined = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess(blankToUndefined, schema.optional());

/**
 * Pakistani mobile numbers, however they are typed: 0300 1234567,
 * 0300-1234567, +92 300 1234567, 0092..., 3001234567.
 *
 * Stored as +923xxxxxxxxx so the same person is recognisable across enquiries
 * and the number can go straight into a tel: or wa.me link.
 */
const phone = z
  .string()
  .trim()
  .max(24, 'Enter a valid phone number')
  .transform((value) => value.replace(/[\s().-]/g, ''))
  .pipe(
    z
      .string()
      .regex(
        /^(\+92|0092|92|0)?3\d{9}$/,
        'Enter a Pakistani mobile number, like 0300 1234567',
      ),
  )
  .transform((value) => `+92${value.slice(-10)}`);

const name = z
  .string()
  .trim()
  .min(2, 'Enter your name')
  .max(80, 'Name is too long');

const email = optional(z.email('Enter a valid email address').max(120));

const message = optional(z.string().trim().max(2000, 'Message is too long'));

/** Bots fill hidden fields; humans do not. Must be empty. */
const honeypot = z
  .string()
  .max(0, 'Rejected')
  .optional()
  .transform(() => undefined);

export const contactInquirySchema = z.object({
  name,
  phone,
  email,
  message,
  kind: z.enum(['BUY', 'RENT', 'SELL', 'CONTACT']),
  propertyId: optional(z.cuid()),
  website: honeypot,
});

/** Viewings are arranged in Hyderabad, whatever clock the visitor's phone shows. */
const VIEWING_START = { MORNING: '10:00', AFTERNOON: '14:00', EVENING: '17:00' } as const;

export const viewingRequestSchema = z
  .object({
    name,
    phone,
    email,
    message,
    kind: z.literal('VIEWING'),
    propertyId: z.cuid('A property is required'),
    visitDate: optional(z.iso.date('Choose a date')),
    visitTime: optional(z.enum(['MORNING', 'AFTERNOON', 'EVENING'])),
    website: honeypot,
  })
  .transform(({ visitDate, visitTime, ...rest }) => ({
    ...rest,
    preferredVisitAt: visitDate
      ? new Date(`${visitDate}T${VIEWING_START[visitTime ?? 'MORNING']}:00+05:00`)
      : undefined,
  }))
  .refine(
    // Compared by day: asking this evening for "today, morning" is fine, and
    // the agency will ring to settle the hour.
    ({ preferredVisitAt }) =>
      !preferredVisitAt || preferredVisitAt.getTime() > Date.now() - 24 * 60 * 60 * 1000,
    { error: 'Choose a date from today onwards', path: ['visitDate'] },
  );

export const sellerSubmissionSchema = z.object({
  sellerName: name,
  sellerPhone: phone,
  sellerEmail: email,
  preferredContact: optional(z.enum(['PHONE', 'WHATSAPP', 'EMAIL'])),

  type: z.enum([
    'HOUSE',
    'PLOT',
    'BUNGALOW',
    'FLAT',
    'APARTMENT',
    'PORTION',
    'COMMERCIAL',
  ]),
  purpose: z.enum(['SALE', 'RENT']).default('SALE'),
  /** Area slug, resolved to a row by the server. */
  area: optional(z.string().regex(/^[a-z0-9-]{2,80}$/, 'Choose an area')),
  areaId: optional(z.cuid('Choose an area')),
  addressLine: optional(z.string().trim().max(200)),

  expectedPrice: optional(
    z.coerce
      .number('Enter the price in numbers')
      .positive('Enter a price')
      .max(1_000_000_000_000, 'Enter a realistic price'),
  ),

  areaValue: z.coerce.number('Enter the size').positive('Enter the size').max(1_000_000),
  areaUnit: z.enum(['SQ_YD', 'SQ_FT', 'SQ_M', 'MARLA', 'KANAL', 'ACRE']),

  bedrooms: optional(z.coerce.number().int().min(0).max(50)),
  bathrooms: optional(z.coerce.number().int().min(0).max(50)),
  floors: optional(z.coerce.number().int().min(0).max(20)),

  // Optional pin from the seller. Bounded to Sindh's rough envelope so a
  // stray or malicious coordinate cannot place a Hyderabad listing elsewhere.
  // Treated as advisory: an admin confirms the real location at verification.
  latitude: optional(z.coerce.number().min(23).max(29)),
  longitude: optional(z.coerce.number().min(66).max(72)),

  description: optional(z.string().trim().max(4000)),

  website: honeypot,
});

const PROPERTY_TYPES = [
  'HOUSE',
  'PLOT',
  'BUNGALOW',
  'FLAT',
  'APARTMENT',
  'PORTION',
  'COMMERCIAL',
] as const;

/** Query strings carry text, and Boolean('false') is true. */
const flag = z.preprocess(
  (value) =>
    typeof value === 'string' ? ['true', '1', 'on'].includes(value) : value,
  z.boolean().optional(),
);

/** Marketplace filters. Bounded so a crafted query cannot force a table scan. */
export const propertySearchSchema = z.object({
  purpose: z.enum(['SALE', 'RENT']),
  // Links on the site and links people type are lowercase: /buy?type=house.
  type: z.preprocess(
    (value) => (typeof value === 'string' ? value.toUpperCase() : value),
    z.enum(PROPERTY_TYPES).optional(),
  ),
  /** Area slug, so a shared link reads /buy?area=latifabad-unit-6. */
  area: z
    .string()
    .regex(/^[a-z0-9-]{2,80}$/)
    .optional(),
  /** Older links carry the database id. Still honoured. */
  areaId: z.cuid().optional(),
  minPrice: z.coerce.number().nonnegative().optional(),
  maxPrice: z.coerce.number().nonnegative().optional(),
  minAreaSqFt: z.coerce.number().nonnegative().optional(),
  maxAreaSqFt: z.coerce.number().nonnegative().optional(),
  bedrooms: z.coerce.number().int().min(0).max(50).optional(),
  bathrooms: z.coerce.number().int().min(0).max(50).optional(),
  verifiedOnly: flag,
  withVideo: flag,
  sort: z
    .enum(['newest', 'price_asc', 'price_desc', 'area_asc', 'area_desc'])
    .default('newest'),
  page: z.coerce.number().int().min(1).max(500).default(1),
  perPage: z.coerce.number().int().min(1).max(48).default(12),
});

/**
 * Reads marketplace filters out of a query string.
 *
 * Each parameter stands or falls alone. Validating them as one object meant a
 * single malformed value silently discarded every other filter, so the visitor
 * saw all listings while the form still showed their choices.
 */
export function parsePropertySearch(
  params: Record<string, string | string[] | undefined>,
  purpose: 'SALE' | 'RENT',
): PropertySearchInput {
  const accepted: Record<string, unknown> = {};

  for (const [key, schema] of Object.entries(propertySearchSchema.shape)) {
    if (key === 'purpose') continue;
    const raw = params[key];
    const value = Array.isArray(raw) ? raw[0] : raw;
    if (value === undefined || value.trim() === '') continue;
    if (schema.safeParse(value).success) accepted[key] = value;
  }

  const filters = propertySearchSchema.parse({ ...accepted, purpose });

  // "From 900 to 100" is a slip, not a request for nothing.
  if (
    filters.minPrice !== undefined &&
    filters.maxPrice !== undefined &&
    filters.minPrice > filters.maxPrice
  ) {
    [filters.minPrice, filters.maxPrice] = [filters.maxPrice, filters.minPrice];
  }

  return filters;
}

export type ContactInquiryInput = z.infer<typeof contactInquirySchema>;
export type ViewingRequestInput = z.infer<typeof viewingRequestSchema>;
export type SellerSubmissionInput = z.infer<typeof sellerSubmissionSchema>;
export type PropertySearchInput = z.infer<typeof propertySearchSchema>;
