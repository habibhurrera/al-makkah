/**
 * The drawing kit: a small axonometric pen and the buildings it knows.
 *
 * Used in two places - the script that draws the homepage roofscape, and the
 * drawing shown for a listing that has no photos yet - so both share one hand.
 *
 * Left-hand faces look south-west. Hyderabad's wind catchers were all turned
 * that way, to the sea breeze, so every scoop here opens to the left.
 *
 * Faces are named, not coloured. The names map to --r-* custom properties in
 * globals.css, which is how one drawing serves day, dusk and night.
 */

export type P3 = [x: number, y: number, z: number];
export type Random = () => number;

const UNIT = 13;
/** Height of one storey, in the same units as the footprints. */
export const FLOOR = 1.7;

const tenth = (n: number) => Math.round(n * 10) / 10;

export const iso = ([x, y, z]: P3): [number, number] => [
  (x - y) * 0.866 * UNIT,
  ((x + y) * 0.5 - z) * UNIT,
];

/** Repeatable randomness: the same seed always draws the same house. */
export function seededRandom(start: number): Random {
  let seed = start >>> 0;
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

export const between = (random: Random, a: number, b: number) => a + random() * (b - a);

/** One drawing. Neighbouring shapes of one colour share a path. */
export class Pen {
  readonly parts: { fill: string; d: string }[] = [];
  readonly bounds = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };

  private place(p: P3): [number, number] {
    const [x, y] = iso(p);
    const b = this.bounds;
    b.x0 = Math.min(b.x0, x);
    b.y0 = Math.min(b.y0, y);
    b.x1 = Math.max(b.x1, x);
    b.y1 = Math.max(b.y1, y);
    return [tenth(x), tenth(y)];
  }

  face(fill: string, points: P3[]) {
    const [first, ...rest] = points.map((p) => this.place(p));
    let [px, py] = first;
    let d = `M${px} ${py}l`;
    d += rest
      .map(([x, y]) => {
        const step = `${tenth(x - px)} ${tenth(y - py)}`;
        [px, py] = [x, y];
        return step;
      })
      .join(' ');
    d += 'z';
    const last = this.parts.at(-1);
    if (last?.fill === fill) last.d += d;
    else this.parts.push({ fill, d });
  }
  box(x: number, y: number, z: number, w: number, d: number, h: number, tone = '') {
    const [a, b, c] = [x + w, y + d, z + h];
    this.face(`left${tone}`, [[x, b, z], [a, b, z], [a, b, c], [x, b, c]]);
    this.face(`right${tone}`, [[a, b, z], [a, y, z], [a, y, c], [a, b, c]]);
    this.face(`top${tone}`, [[x, y, c], [a, y, c], [a, b, c], [x, b, c]]);
  }
  /** Flat roof with a parapet: the floor of the roof sits just below its rim. */
  roof(x: number, y: number, z: number, w: number, d: number) {
    const t = 0.22;
    const drop = 0.32;
    const [a, b] = [x + w - t, y + d - t];
    this.face('deck', [[x + t, y + t, z], [a, y + t, z], [a, b, z], [x + t, b, z]]);
    this.face('left', [[x + t, y + t, z], [a, y + t, z], [a, y + t, z - drop], [x + t, y + t, z - drop]]);
    this.face('right', [[x + t, y + t, z], [x + t, b, z], [x + t, b, z - drop], [x + t, y + t, z - drop]]);
  }
  windowLeft(x: number, y: number, z: number, w: number, h: number, fill = 'glass') {
    this.face(fill, [[x, y, z], [x + w, y, z], [x + w, y, z + h], [x, y, z + h]]);
  }
  windowRight(x: number, y: number, z: number, d: number, h: number, fill = 'glass') {
    this.face(fill, [[x, y, z], [x, y + d, z], [x, y + d, z + h], [x, y, z + h]]);
  }
  disc(fill: string, x: number, y: number, z: number, rx: number, ry: number) {
    const [cx, cy] = iso([x, y, z]);
    this.place([x, y, z + 1]);
    const d = `M${(cx - rx * UNIT).toFixed(1)} ${cy.toFixed(1)}a${(rx * UNIT).toFixed(1)} ${(ry * UNIT).toFixed(1)} 0 1 0 ${(2 * rx * UNIT).toFixed(1)} 0a${(rx * UNIT).toFixed(1)} ${(ry * UNIT).toFixed(1)} 0 1 0 ${(-2 * rx * UNIT).toFixed(1)} 0z`;
    this.parts.push({ fill, d });
  }
}
/** Shaft with a sloping hood, open to the south-west. */
export function windCatcher(pen: Pen, x: number, y: number, z: number, size = 0.95, h = 1.9) {
  const [a, b] = [x + size, y + size];
  const low = h * 0.38;
  pen.face('right', [[a, b, z], [a, y, z], [a, y, z + low], [a, b, z + h]]);
  pen.face('left', [[x, b, z], [a, b, z], [a, b, z + h], [x, b, z + h]]);
  pen.face('scoop', [[x + 0.13, b, z + h * 0.3], [a - 0.13, b, z + h * 0.3], [a - 0.13, b, z + h - 0.14], [x + 0.13, b, z + h - 0.14]]);
  pen.face('hood', [[x, y, z + low], [a, y, z + low], [a, b, z + h], [x, b, z + h]]);
}

export function tank(pen: Pen, x: number, y: number, z: number) {
  pen.box(x - 0.32, y - 0.32, z, 0.64, 0.64, 0.18, '');
  pen.disc('tank', x, y, z + 0.42, 0.42, 0.42);
  pen.disc('tanktop', x, y, z + 0.8, 0.38, 0.2);
}

export function tree(pen: Pen, x: number, y: number, size = 1) {
  pen.box(x - 0.08, y - 0.08, 0, 0.16, 0.16, 0.9 * size, 'trunk');
  pen.disc('leafdark', x + 0.1, y, 1.35 * size, 0.85 * size, 0.72 * size);
  pen.disc('leaf', x - 0.16, y, 1.62 * size, 0.66 * size, 0.55 * size);
}

export function windows(pen: Pen, random: Random, x: number, y: number, w: number, d: number, floors: number, base = 0) {
  for (let f = 0; f < floors; f += 1) {
    const z = base + f * FLOOR + 0.62;
    for (let i = 0.55; i < w - 0.6; i += 1.15) {
      if ((random() < 0.84)) pen.windowLeft(x + i, y + d, z, 0.5, 0.68, (random() < 0.45) ? 'glass' : 'shut');
    }
    for (let i = 0.55; i < d - 0.6; i += 1.15) {
      if ((random() < 0.84)) pen.windowRight(x + w, y + i, z, 0.5, 0.68, (random() < 0.45) ? 'glassdim' : 'shut');
    }
  }
}

export function house(pen: Pen, random: Random, x: number, y: number, floors: number, tone: string, options: { portion?: boolean } = {}) {
  const w = between(random, 3.9, 4.5);
  const d = between(random, 3.8, 4.5);
  const h = floors * FLOOR;
  if (options.portion) {
    pen.box(x, y, 0, w, d, FLOOR);
    pen.box(x - 0.1, y - 0.1, FLOOR, w + 0.2, d + 0.2, FLOOR, 'mark');
    pen.box(x, y, FLOOR * 2, w, d, 0.3);
    pen.roof(x, y, FLOOR * 2 + 0.3, w, d);
    windows(pen, random, x, y, w, d, 1);
    windows(pen, random, x + 0.1, y + 0.1, w, d, 1, FLOOR);
    windCatcher(pen, x + 0.5, y + 0.6, FLOOR * 2);
    tank(pen, x + 3, y + 1, FLOOR * 2);
    return;
  }
  pen.box(x, y, 0, w, d, h, tone);
  windows(pen, random, x, y, w, d, floors);
  pen.windowLeft(x + w * 0.42, y + d, 0, 0.72, 1.15, 'door');
  pen.roof(x, y, h, w, d);
  if ((random() < 0.55)) pen.box(x + 0.25, y + 0.25, h - 0.3, 1.5, 1.3, 1.45, tone);
  else windCatcher(pen, x + 0.4, y + 0.4, h - 0.3, 1.05, 2.1);
  if ((random() < 0.78)) windCatcher(pen, x + w - 1.5, y + 0.45, h - 0.3);
  if ((random() < 0.6)) tank(pen, x + w - 0.95, y + d - 1.1, h - 0.3);
  if ((random() < 0.5)) windCatcher(pen, x + 0.55, y + d - 1.5, h - 0.3, 0.9, 1.7);
}

export function flats(pen: Pen, random: Random, x: number, y: number, floors: number) {
  const [w, d, h] = [4.4, 4.3, floors * FLOOR];
  pen.box(x, y, 0, w, d, h, 'pale');
  for (let f = 0; f < floors; f += 1) {
    const z = f * FLOOR;
    for (const i of [0.45, 2.4]) {
      pen.windowLeft(x + i, y + d, z + 0.5, 1.5, 0.95, (random() < 0.5) ? 'glass' : 'shut');
      pen.windowRight(x + w, y + i, z + 0.5, 1.45, 0.95, (random() < 0.5) ? 'glassdim' : 'shut');
      pen.face('mark', [[x + i - 0.1, y + d, z + 0.42], [x + i + 1.6, y + d, z + 0.42], [x + i + 1.6, y + d, z + 0.72], [x + i - 0.1, y + d, z + 0.72]]);
      pen.face('markdim', [[x + w, y + i - 0.1, z + 0.42], [x + w, y + i + 1.55, z + 0.42], [x + w, y + i + 1.55, z + 0.72], [x + w, y + i - 0.1, z + 0.72]]);
    }
  }
  pen.roof(x, y, h, w, d);
  pen.box(x + 0.4, y + 0.4, h - 0.3, 1.8, 1.5, 1.5, 'pale');
  tank(pen, x + 3.3, y + 1, h - 0.3);
  tank(pen, x + 3.3, y + 2.4, h - 0.3);
}

export function bungalow(pen: Pen, random: Random, x: number, y: number) {
  pen.face('lawn', [[x, y, 0], [x + 4.8, y, 0], [x + 4.8, y + 4.8, 0], [x, y + 4.8, 0]]);
  pen.box(x, y, 0, 3.3, 3.1, FLOOR * 1.1, 'pale');
  windows(pen, random, x, y, 3.3, 3.1, 1);
  pen.roof(x, y, FLOOR * 1.1, 3.3, 3.1);
  windCatcher(pen, x + 0.4, y + 0.4, FLOOR * 1.1 - 0.3, 1, 1.9);
  windCatcher(pen, x + 1.9, y + 0.4, FLOOR * 1.1 - 0.3, 1, 1.9);
  tree(pen, x + 4.1, y + 1.4, 0.95);
  tree(pen, x + 1.2, y + 4.1, 0.75);
  pen.box(x + 4.7, y, 0, 0.12, 4.8, 0.6);
  pen.box(x, y + 4.7, 0, 3.1, 0.12, 0.6);
}

export function shops(pen: Pen, random: Random, x: number, y: number) {
  const [w, d, h] = [4.6, 4, FLOOR * 2];
  pen.box(x, y, 0, w, d, h, (random() < 0.5) ? 'warm' : '');
  windows(pen, random, x, y, w, d, 1, FLOOR);
  for (const i of [0.25, 1.75, 3.2]) {
    pen.windowLeft(x + i, y + d, 0, 1.15, 1.05, 'glass');
    pen.face('mark', [[x + i - 0.1, y + d, 1.45], [x + i + 1.25, y + d, 1.45], [x + i + 1.25, y + d + 0.7, 1.08], [x + i - 0.1, y + d + 0.7, 1.08]]);
  }
  pen.roof(x, y, h, w, d);
  windCatcher(pen, x + 0.5, y + 0.5, h - 0.3);
  tank(pen, x + 3.4, y + 1.4, h - 0.3);
}

/** Bare ground, corner posts and a string line: a plot, waiting. */
export function plot(pen: Pen, x: number, y: number) {
  const s = 4.6;
  pen.face('earth', [[x, y, 0], [x + s, y, 0], [x + s, y + s, 0], [x, y + s, 0]]);
  const e = 0.42;
  const n = 0.56;
  pen.face('mark', [[x + e, y + e, 0], [x + s - e, y + e, 0], [x + s - e, y + n, 0], [x + e, y + n, 0]]);
  pen.face('mark', [[x + e, y + s - n, 0], [x + s - e, y + s - n, 0], [x + s - e, y + s - e, 0], [x + e, y + s - e, 0]]);
  pen.face('mark', [[x + e, y + e, 0], [x + n, y + e, 0], [x + n, y + s - e, 0], [x + e, y + s - e, 0]]);
  pen.face('mark', [[x + s - n, y + e, 0], [x + s - e, y + e, 0], [x + s - e, y + s - e, 0], [x + s - n, y + s - e, 0]]);
  for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    pen.box(x + 0.35 + i * (s - 0.95), y + 0.35 + j * (s - 0.95), 0, 0.26, 0.26, 0.75, 'mark');
  }
}

export function mosque(pen: Pen, x: number, y: number) {
  pen.box(x, y, 0, 4.8, 4.8, 0.35, 'pale');
  pen.box(x + 0.3, y + 0.3, 0.35, 3.6, 3.4, 2.4, 'pale');
  for (const i of [0.7, 1.75, 2.8]) pen.windowLeft(x + i, y + 3.7, 0.35, 0.7, 1.5, 'shut');
  pen.disc('glazedark', x + 2.1, y + 2, 3.15, 1.28, 0.95);
  pen.disc('glaze', x + 2.1, y + 2, 3.45, 1.22, 1.12);
  pen.box(x + 2.05, y + 1.95, 4.45, 0.1, 0.1, 0.7, 'pale');
  pen.box(x + 4, y + 0.3, 0.35, 0.72, 0.72, 5.8, 'pale');
  pen.box(x + 3.88, y + 0.18, 5.1, 0.96, 0.96, 0.28, 'pale');
  pen.disc('glaze', x + 4.36, y + 0.66, 6.45, 0.4, 0.5);
}
