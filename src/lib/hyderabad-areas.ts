/**
 * Localities across Hyderabad, Sindh. Geographic reference data, not business
 * content. Seeded into the Area table (prisma/seed.ts), and used for the city
 * map, the area dropdowns and the area pages - which is why those keep working
 * when the database does not.
 *
 * A starting point, not a fixed set - admins extend the Area table as listings
 * arrive from places not listed here.
 */
export const HYDERABAD_AREA_GROUPS = [
  {
    name: 'Latifabad',
    areas: [
      'Latifabad Unit 1',
      'Latifabad Unit 2',
      'Latifabad Unit 3',
      'Latifabad Unit 4',
      'Latifabad Unit 5',
      'Latifabad Unit 6',
      'Latifabad Unit 7',
      'Latifabad Unit 8',
      'Latifabad Unit 9',
      'Latifabad Unit 10',
      'Latifabad Unit 11',
      'Latifabad Unit 12',
    ],
  },
  {
    name: 'Qasimabad',
    areas: [
      'Qasimabad',
      'Naseem Nagar',
      'Wadhu Wah Road',
      'Gulshan-e-Fatima',
      'Revenue Housing Society',
      'Kohsar Housing Society',
      'Phase 1 Qasimabad',
      'Phase 2 Qasimabad',
    ],
  },
  {
    name: 'City & Cantonment',
    areas: [
      'Hirabad',
      'Saddar',
      'Hyderabad Cantonment',
      'Auto Bhan Road',
      'Citizen Colony',
      'Thandi Sarak',
      'Gari Khata',
      'Market Area',
      'Tilak Incline',
      'Risala Road',
      'Preetabad',
      'Hussainabad',
      'Gulistan-e-Sarmast',
      'Defence Housing Authority Hyderabad',
    ],
  },
  {
    name: 'Periphery',
    areas: [
      'Hala Naka',
      'Bypass',
      'Phuleli',
      'Tando Yousuf',
      'Tando Jam',
      'Site Area',
      'Jamshoro Road',
      'Bhittai Nagar',
    ],
  },
] as const;

/** Flat list, in group order - this is the Area table's seed order. */
export const HYDERABAD_AREAS: string[] = HYDERABAD_AREA_GROUPS.flatMap(
  (group) => [...group.areas],
);

/**
 * Where each locality sits, from OpenStreetMap (looked up December 2026).
 *
 * A point inside the locality, good enough to place a label on a city map and
 * nothing more. Localities OpenStreetMap could not place with confidence are
 * left out rather than guessed; the site lists those by name only.
 */
const AREA_POINTS: Record<string, readonly [lat: number, lon: number]> = {
  'Latifabad Unit 2': [25.3747, 68.3496],
  'Latifabad Unit 4': [25.3661, 68.3385],
  'Latifabad Unit 5': [25.3616, 68.3439],
  'Latifabad Unit 6': [25.3689, 68.3517],
  'Latifabad Unit 7': [25.3658, 68.356],
  'Latifabad Unit 8': [25.3671, 68.3627],
  'Latifabad Unit 9': [25.3611, 68.3554],
  'Latifabad Unit 11': [25.3549, 68.3547],
  'Latifabad Unit 12': [25.3649, 68.3678],
  'Qasimabad': [25.3954, 68.3334],
  'Naseem Nagar': [25.3985, 68.3363],
  'Wadhu Wah Road': [25.3851, 68.3435],
  'Revenue Housing Society': [25.3928, 68.3241],
  'Kohsar Housing Society': [25.3362, 68.3591],
  'Phase 1 Qasimabad': [25.4014, 68.3376],
  'Hirabad': [25.4051, 68.3694],
  'Saddar': [25.3932, 68.3636],
  'Hyderabad Cantonment': [25.3927, 68.3552],
  'Auto Bhan Road': [25.376, 68.3426],
  'Citizen Colony': [25.4118, 68.3476],
  'Thandi Sarak': [25.3803, 68.3371],
  'Gari Khata': [25.3839, 68.3693],
  'Tilak Incline': [25.3954, 68.3675],
  'Risala Road': [25.3897, 68.3662],
  'Hussainabad': [25.3771, 68.3224],
  'Hala Naka': [25.4184, 68.3789],
  'Phuleli': [25.3982, 68.3908],
  'Tando Yousuf': [25.3832, 68.3858],
  'Site Area': [25.3667, 68.3898],
  'Jamshoro Road': [25.4153, 68.3507],
  'Bhittai Nagar': [25.4218, 68.3419],
};

/** Must match the slug rule in prisma/seed.ts: it is how the two are joined. */
export function areaSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export type AreaInfo = {
  name: string;
  slug: string;
  group: string;
  point: readonly [lat: number, lon: number] | null;
};

export const AREAS: AreaInfo[] = HYDERABAD_AREA_GROUPS.flatMap((group) =>
  group.areas.map((name) => ({
    name,
    slug: areaSlug(name),
    group: group.name,
    point: AREA_POINTS[name] ?? null,
  })),
);
