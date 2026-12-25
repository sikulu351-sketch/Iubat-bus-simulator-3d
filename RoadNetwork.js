import { ROADS, DRIVABLE_PADS } from './cityData.js';

/** Rectangle covered by part of a road. `s` runs along it, `l` across it. */
export function roadRect(road, s0, s1, l0, l1) {
  return road.axis === 'x'
    ? { x0: s0, x1: s1, z0: road.at + l0, z1: road.at + l1 }
    : { x0: road.at + l0, x1: road.at + l1, z0: s0, z1: s1 };
}

/** World position from along/across coordinates. */
export function roadPoint(road, s, l) {
  return road.axis === 'x' ? { x: s, z: road.at + l } : { x: road.at + l, z: s };
}

/**
 * Sign of the across-road coordinate on the left-hand side of travel.
 * Bangladesh drives on the left. `dir` is +1 or -1 along the road's axis.
 */
export const leftSide = (road, dir) => (road.axis === 'x' ? -dir : dir);

/** Heading (rotation about Y) of a vehicle travelling in `dir` along a road. */
export function roadHeading(road, dir) {
  if (road.axis === 'x') return dir > 0 ? -Math.PI / 2 : Math.PI / 2;
  return dir > 0 ? Math.PI : 0;
}

/**
 * Road layout, junctions and a routable graph. Holds no Three.js objects, so
 * traffic, missions and checkpoints can all use it.
 */
export class RoadNetwork {
  constructor(destination) {
    this.roads = ROADS;
    this.junctions = [];
    this.segments = [];
    this.nodes = [];
    this.edges = [];
    this.#findJunctions();
    this.#splitRoads();
    this.#buildGraph(destination);
    this.#measureFrom(this.destinationNode);
  }

  #findJunctions() {
    const vertical = this.roads.filter((r) => r.axis === 'z');
    const horizontal = this.roads.filter((r) => r.axis === 'x');
    for (const v of vertical) {
      for (const h of horizontal) {
        const crosses = v.at >= h.from && v.at <= h.to && h.at >= v.from && h.at <= v.to;
        if (!crosses) continue;
        this.junctions.push({
          x: v.at,
          z: h.at,
          hx: v.width / 2,
          hz: h.width / 2,
          v,
          h,
          // Which sides have a road leading away from the junction.
          west: h.from < v.at - v.width,
          east: h.to > v.at + v.width,
          north: v.from < h.at - h.width,
          south: v.to > h.at + h.width,
        });
      }
    }
  }

  #crossings(road) {
    return this.junctions
      .filter((j) => j.v === road || j.h === road)
      .map((j) => (j.v === road ? { s: j.z, half: j.hz } : { s: j.x, half: j.hx }))
      .sort((a, b) => a.s - b.s);
  }

  /** Stretches of road between junctions. */
  #splitRoads() {
    for (const road of this.roads) {
      let cursor = road.from;
      let afterJunction = false;
      for (const { s, half } of this.#crossings(road)) {
        if (s - half - cursor > 0.5) {
          this.segments.push({ road, a: cursor, b: s - half, junctionA: afterJunction, junctionB: true });
        }
        cursor = s + half;
        afterJunction = true;
      }
      if (road.to - cursor > 0.5) {
        this.segments.push({ road, a: cursor, b: road.to, junctionA: afterJunction, junctionB: false });
      }
    }
  }

  #node(x, z) {
    let node = this.nodes.find((n) => Math.abs(n.x - x) < 0.5 && Math.abs(n.z - z) < 0.5);
    if (!node) {
      node = { x, z, links: [], distance: Infinity, next: null };
      this.nodes.push(node);
    }
    return node;
  }

  #buildGraph(destination) {
    for (const road of this.roads) {
      const stops = [road.from, road.to, ...this.#crossings(road).map((c) => c.s)];
      if (road.id === destination.roadId) stops.push(destination.along);
      stops.sort((a, b) => a - b);
      const chain = [];
      for (const s of stops) {
        const p = roadPoint(road, s, 0);
        const node = this.#node(p.x, p.z);
        if (chain.at(-1) !== node) chain.push(node);
      }
      for (let i = 1; i < chain.length; i++) {
        const a = chain[i - 1];
        const b = chain[i];
        const length = Math.hypot(b.x - a.x, b.z - a.z);
        this.edges.push({ road, a, b, length });
        a.links.push({ node: b, length });
        b.links.push({ node: a, length });
      }
    }
    this.destinationNode = this.#node(destination.x, destination.z);
  }

  /** Dijkstra outward from the target, so each node knows its next step. */
  #measureFrom(target) {
    const open = new Set(this.nodes);
    target.distance = 0;
    while (open.size) {
      let current = null;
      for (const node of open) if (!current || node.distance < current.distance) current = node;
      open.delete(current);
      for (const { node, length } of current.links) {
        if (current.distance + length < node.distance) {
          node.distance = current.distance + length;
          node.next = current;
        }
      }
    }
  }

  /**
   * Closest point on the road graph. Pass a heading to favour the road being
   * driven along over one being crossed at a junction.
   */
  nearest(x, z, heading = null) {
    let best = null;
    for (const edge of this.edges) {
      const { a, b, length } = edge;
      const ux = (b.x - a.x) / length;
      const uz = (b.z - a.z) / length;
      const t = Math.min(length, Math.max(0, (x - a.x) * ux + (z - a.z) * uz));
      const px = a.x + ux * t;
      const pz = a.z + uz * t;
      const distance = Math.hypot(x - px, z - pz);
      const along = heading === null ? 1 : Math.abs(Math.sin(heading) * ux + Math.cos(heading) * uz);
      const score = distance + (1 - along) * 14;
      if (!best || score < best.score) best = { edge, t, x: px, z: pz, distance, score };
    }
    return best;
  }

  /** Shortest path to the destination as a list of points, plus its length. */
  route(x, z, heading = null) {
    const start = this.nearest(x, z, heading);
    const { a, b, length } = start.edge;
    const viaA = start.t + a.distance;
    const viaB = length - start.t + b.distance;
    const points = [{ x: start.x, z: start.z }];
    for (let node = viaA <= viaB ? a : b; node; node = node.next) points.push({ x: node.x, z: node.z });
    return { points, length: Math.min(viaA, viaB), road: start.edge.road };
  }

  isPaved(x, z) {
    const inside = (r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;
    return (
      DRIVABLE_PADS.some(inside) ||
      this.roads.some((r) => inside(roadRect(r, r.from, r.to, -r.width / 2, r.width / 2))) ||
      this.junctions.some((j) => Math.abs(x - j.x) <= j.hx && Math.abs(z - j.z) <= j.hz)
    );
  }
}
