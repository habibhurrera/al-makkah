/**
 * Draws public/map/hyderabad.svg from OpenStreetMap data.
 *
 *   npx tsx scripts/build-city-map.mts            fetches from Overpass
 *   npx tsx scripts/build-city-map.mts data.json  uses a saved response
 *
 * The output is a set of <symbol>s with no colours in them. The page pulls each
 * layer in with <use>, so the map takes its colours from the design tokens and
 * a rebrand reaches it for free. Re-run only when the city's roads change, or
 * when setting up a client in another city (change FRAME in src/lib/city-map.ts).
 *
 * Data (c) OpenStreetMap contributors, ODbL. The page shows that credit.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { FRAME, MAP_HEIGHT, MAP_WIDTH, project } from '../src/lib/city-map';

type LatLon = { lat: number; lon: number };
type Element = {
  type: string;
  tags?: Record<string, string>;
  geometry?: LatLon[];
  members?: { type: string; role: string; geometry?: LatLon[] }[];
};
type Point = [number, number];

const bbox = [FRAME.south - 0.02, FRAME.west - 0.02, FRAME.north + 0.02, FRAME.east + 0.02].join(',');
const QUERY = `[out:json][timeout:50][bbox:${bbox}];(
  way["natural"="water"]; relation["natural"="water"];
  way["waterway"~"^(river|canal)$"];
  way["highway"~"^(motorway|trunk|primary|secondary|tertiary|motorway_link|trunk_link)$"];
  way["railway"="rail"]["service"!~"."];
);out geom;`;

async function load(): Promise<Element[]> {
  const saved = process.argv[2];
  if (saved) return JSON.parse(readFileSync(saved, 'utf8')).elements;
  const response = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    body: new URLSearchParams({ data: QUERY }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!response.ok) throw new Error(`Overpass answered ${response.status}. Try again shortly.`);
  return (await response.json()).elements;
}

/** Joins ways that meet end to end, so one road is one line and not forty. */
function stitch(lines: Point[][]): Point[][] {
  const key = ([x, y]: Point) => `${x.toFixed(1)},${y.toFixed(1)}`;
  const open = lines.filter((line) => line.length > 1).map((line) => [...line]);
  const done: Point[][] = [];
  while (open.length) {
    let line = open.pop()!;
    for (let grew = true; grew; ) {
      grew = false;
      for (let i = 0; i < open.length; i += 1) {
        const other = open[i];
        if (key(line.at(-1)!) === key(other[0])) line = [...line, ...other.slice(1)];
        else if (key(line.at(-1)!) === key(other.at(-1)!)) line = [...line, ...other.reverse().slice(1)];
        else if (key(line[0]) === key(other.at(-1)!)) line = [...other, ...line.slice(1)];
        else if (key(line[0]) === key(other[0])) line = [...other.reverse(), ...line.slice(1)];
        else continue;
        open.splice(i, 1);
        grew = true;
        break;
      }
    }
    done.push(line);
  }
  return done;
}

/** Douglas-Peucker: drops points that do not change the shape. */
function simplify(line: Point[], tolerance: number): Point[] {
  if (line.length < 3) return line;
  const [a, b] = [line[0], line.at(-1)!];
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let worst = 0;
  let index = 0;
  for (let i = 1; i < line.length - 1; i += 1) {
    const p = line[i];
    const distance = length
      ? Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / length
      : Math.hypot(p[0] - a[0], p[1] - a[1]);
    if (distance > worst) [worst, index] = [distance, i];
  }
  if (worst <= tolerance) return [a, b];
  return [
    ...simplify(line.slice(0, index + 1), tolerance).slice(0, -1),
    ...simplify(line.slice(index), tolerance),
  ];
}

const MARGIN = 60;
const visible = (line: Point[]) =>
  line.some(([x, y]) => x > -MARGIN && y > -MARGIN && x < MAP_WIDTH + MARGIN && y < MAP_HEIGHT + MARGIN);

function toPath(lines: Point[][], close = false): string {
  return lines
    .filter(visible)
    .map((line) => simplify(line, 0.9))
    .filter((line) => line.length > 1)
    .map((line) => {
      const points = line.map(([x, y]) => [Math.round(x), Math.round(y)]);
      let path = `M${points[0][0]} ${points[0][1]}`;
      for (let i = 1; i < points.length; i += 1) {
        path += `l${points[i][0] - points[i - 1][0]} ${points[i][1] - points[i - 1][1]}`;
      }
      return close ? `${path}z` : path;
    })
    .join('');
}

const toPoints = (geometry: LatLon[]): Point[] => geometry.map(({ lat, lon }) => project(lat, lon));

const elements = await load();
const ways = (test: (tags: Record<string, string>) => boolean) =>
  elements
    .filter((e) => e.type === 'way' && e.geometry && e.tags && test(e.tags))
    .map((e) => toPoints(e.geometry!));

const waterAreas = [
  ...ways((t) => t.natural === 'water'),
  ...elements
    .filter((e) => e.type === 'relation' && e.tags?.natural === 'water')
    .flatMap((e) => stitch((e.members ?? []).filter((m) => m.geometry).map((m) => toPoints(m.geometry!)))),
];

const layers = {
  water: toPath(waterAreas, true),
  canals: toPath(stitch(ways((t) => t.waterway === 'canal'))),
  major: toPath(stitch(ways((t) => /^(motorway|trunk|primary)/.test(t.highway ?? '')))),
  minor: toPath(stitch(ways((t) => /^(secondary|tertiary)$/.test(t.highway ?? '')))),
  rail: toPath(stitch(ways((t) => t.railway === 'rail'))),
};

const box = `0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">
<!-- Map data (c) OpenStreetMap contributors, ODbL. Built by scripts/build-city-map.mts -->
${Object.entries(layers)
  .map(([id, d]) => `<symbol id="${id}" viewBox="${box}"><path fill-rule="evenodd" d="${d}"/></symbol>`)
  .join('\n')}
</svg>
`;

mkdirSync('public/map', { recursive: true });
writeFileSync('public/map/hyderabad.svg', svg);
for (const [id, d] of Object.entries(layers)) console.log(id.padEnd(8), `${(d.length / 1024).toFixed(1)} kB`);
console.log('total   ', `${(svg.length / 1024).toFixed(1)} kB`);
