/**
 * The frame of the drawn city map, and how a coordinate lands on it.
 *
 * Shared by the script that draws the roads and the component that places the
 * localities on top, so the two cannot disagree about where anything is.
 */
export const FRAME = { west: 68.3, east: 68.402, south: 25.328, north: 25.428 } as const;

/** Drawing units: one is ten metres on the ground. */
const METRES_PER_UNIT = 10;
const METRES_PER_DEGREE_LAT = 110_770; // at 25.4 degrees north
const METRES_PER_DEGREE_LON = 100_650; // at 25.4 degrees north

const UNITS_PER_LON = METRES_PER_DEGREE_LON / METRES_PER_UNIT;
const UNITS_PER_LAT = METRES_PER_DEGREE_LAT / METRES_PER_UNIT;

export const MAP_WIDTH = Math.round((FRAME.east - FRAME.west) * UNITS_PER_LON);
export const MAP_HEIGHT = Math.round((FRAME.north - FRAME.south) * UNITS_PER_LAT);

export function project(lat: number, lon: number): [x: number, y: number] {
  return [(lon - FRAME.west) * UNITS_PER_LON, (FRAME.north - lat) * UNITS_PER_LAT];
}
