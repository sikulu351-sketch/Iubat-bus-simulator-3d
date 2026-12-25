import { SIDEWALK_WIDTH, DRIVABLE_PADS } from './cityData.js';
import { leftSide, roadRect } from './RoadNetwork.js';

const WHITE = '#e9e7de';
const YELLOW = '#e3b32f';
const MARK_Y = 0.02;
export const SIDEWALK_HEIGHT = 0.16;
export const MEDIAN_INSET = 7; // gap left at junctions so a bus can swing through

function sidewalk(batch, rect) {
  batch.box('paving', rect, -0.15, SIDEWALK_HEIGHT, { uvX: 3.2, uvY: 3.2 });
}

function markSegment(batch, segment) {
  const { road, a, b, junctionA, junctionB } = segment;
  const half = road.width / 2;
  const mark = (s0, s1, l0, l1, tint = WHITE) => batch.flat('marking', roadRect(road, s0, s1, l0, l1), MARK_Y, { tint });

  // Leave the junction approaches clear for crossings and stop lines.
  const start = a + (junctionA ? 7 : 0);
  const end = b - (junctionB ? 7 : 0);
  if (end - start > 6) {
    for (const side of [-1, 1]) mark(start, end, side * (half - 0.45) - 0.07, side * (half - 0.45) + 0.07);

    const dashes = road.median ? [-9, -5, 5, 9] : road.width >= 18 ? [-half / 2, half / 2] : [];
    for (let s = start + 2; s + 3 < end; s += 8) {
      for (const l of dashes) mark(s, s + 3, l - 0.07, l + 0.07);
      if (!road.median && road.width < 18) mark(s, s + 3, -0.08, 0.08, YELLOW);
    }
    if (!road.median && road.width >= 18) {
      mark(start, end, -0.22, -0.08, YELLOW);
      mark(start, end, 0.08, 0.22, YELLOW);
    }
  }

  // Zebra crossing and a stop line for traffic arriving on the left.
  if (b - a < 24) return;
  const ends = [];
  if (junctionA) ends.push({ s: a, inward: 1 });
  if (junctionB) ends.push({ s: b, inward: -1 });
  for (const { s, inward } of ends) {
    const span = (near, far, l0, l1) =>
      mark(Math.min(s + inward * near, s + inward * far), Math.max(s + inward * near, s + inward * far), l0, l1);
    for (let l = -half + 0.8; l < half - 0.8; l += 1.2) span(1, 4, l, l + 0.6);
    const side = leftSide(road, -inward);
    const inner = (road.median ?? 0.4) / 2 + 0.2;
    if (side > 0) span(5.2, 5.6, inner, half - 0.5);
    else span(5.2, 5.6, -half + 0.5, -inner);
  }
}

/** Kerbs along the sides of a junction that have no road leading away. */
function closeJunction(batch, j) {
  const w = SIDEWALK_WIDTH;
  const { x, z, hx, hz } = j;
  const north = z - hz - (j.north ? 0 : w);
  const south = z + hz + (j.south ? 0 : w);
  if (!j.west) sidewalk(batch, { x0: x - hx - w, x1: x - hx, z0: north, z1: south });
  if (!j.east) sidewalk(batch, { x0: x + hx, x1: x + hx + w, z0: north, z1: south });
  if (!j.north) sidewalk(batch, { x0: x - hx, x1: x + hx, z0: z - hz - w, z1: z - hz });
  if (!j.south) sidewalk(batch, { x0: x - hx, x1: x + hx, z0: z + hz, z1: z + hz + w });
}

/** Usable stretch of central reservation in a segment, or null. */
export function medianSpan({ road, a, b, junctionA, junctionB }) {
  if (!road.median) return null;
  const s0 = a + (junctionA ? MEDIAN_INSET : 0);
  const s1 = b - (junctionB ? MEDIAN_INSET : 0);
  return s1 - s0 > 4 ? { s0, s1 } : null;
}

export function buildRoads({ batch, network, collision }) {
  for (const segment of network.segments) {
    const { road, a, b } = segment;
    const half = road.width / 2;
    batch.flat('asphalt', roadRect(road, a, b, -half, half), 0);
    markSegment(batch, segment);

    if (road.sidewalks !== false) {
      sidewalk(batch, roadRect(road, a, b, half, half + SIDEWALK_WIDTH));
      sidewalk(batch, roadRect(road, a, b, -half - SIDEWALK_WIDTH, -half));
    }

    const median = medianSpan(segment);
    if (median) {
      const m = road.median / 2;
      const rect = roadRect(road, median.s0, median.s1, -m, m);
      batch.box('kerb', rect, 0, 0.45, { uvX: 2, uvY: 1 });
      batch.flat('grass', roadRect(road, median.s0 + 0.25, median.s1 - 0.25, -m + 0.25, m - 0.25), 0.5);
      collision.add(rect.x0, rect.x1, rect.z0, rect.z1, 0.5);
    }
  }

  for (const j of network.junctions) {
    batch.flat('asphalt', { x0: j.x - j.hx, x1: j.x + j.hx, z0: j.z - j.hz, z1: j.z + j.hz }, 0);
    closeJunction(batch, j);
  }

  for (const pad of DRIVABLE_PADS) batch.flat('asphalt', pad, -0.05, { tint: '#d9d2c4' });
}
