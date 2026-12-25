import { RESERVED, SIDEWALK_WIDTH } from './cityData.js';
import { roadRect } from './RoadNetwork.js';
import { FACADES, SIGN_CELLS, signUv } from './textures.js';

const BAY = 3.2;
const FLOOR = 3.3;
const SHOP_HEIGHT = 4;
const TINTS = ['#f3e6c8', '#e9c9a8', '#cfe0d2', '#f2d5c4', '#dfe3e6', '#e8d889', '#c9d8e6', '#ffffff', '#e3b9a0'];

const overlaps = (a, b, gap = 0) =>
  a.x0 - gap < b.x1 && a.x1 + gap > b.x0 && a.z0 - gap < b.z1 && a.z1 + gap > b.z0;

export function buildBuildings({ batch, instances, network, collision, random }) {
  const taken = [...RESERVED];
  for (const road of network.roads) {
    const reach = road.width / 2 + (road.sidewalks === false ? 1 : SIDEWALK_WIDTH + 0.8);
    taken.push(roadRect(road, road.from - reach, road.to + reach, -reach, reach));
  }
  // West of the embankment is the river.
  taken.push({ x0: -900, x1: -428, z0: -1400, z1: 600 });

  const isFree = (rect) => !taken.some((other) => overlaps(rect, other, 0.4));

  const shell = (rect, floors, base) => {
    const style = random.pick(FACADES);
    const tint = style === 'glass' || style === 'brick' ? '#ffffff' : random.pick(TINTS);
    const top = base + floors * FLOOR;
    batch.walls(style, rect, base, top, { tint, uvX: BAY * 4, uvY: FLOOR * 4 });
    batch.flat('plain', rect, top, { tint: '#a39c8e' });
    return { style, tint, top };
  };

  const rooftop = (rect, top, tint) => {
    const { x0, x1, z0, z1 } = rect;
    const t = 0.25;
    for (const wall of [
      { x0, x1, z0, z1: z0 + t },
      { x0, x1, z0: z1 - t, z1 },
      { x0, x1: x0 + t, z0, z1 },
      { x0: x1 - t, x1, z0, z1 },
    ]) batch.box('plain', wall, top, top + 1, { tint });

    const x = random.range(x0 + 3, x1 - 3);
    const z = random.range(z0 + 3, z1 - 3);
    batch.block('plain', x, top + 1.4, z, 3.6, 2.8, 3.6, tint);
    const tanks = random.int(1, 3);
    for (let i = 0; i < tanks; i++) instances.add('tank', x - 0.9 + i * 0.9, z, { y: top + 2.8, scale: 0.75 });
  };

  /** A detailed building with shops, signs and balconies on its street side. */
  const streetBuilding = (rect, floors, nx, nz) => {
    const cx = (rect.x0 + rect.x1) / 2;
    const cz = (rect.z0 + rect.z1) / 2;
    const hx = (rect.x1 - rect.x0) / 2;
    const hz = (rect.z1 - rect.z0) / 2;
    const frontage = nx ? hz * 2 : hx * 2;
    const faceX = cx + nx * hx;
    const faceZ = cz + nz * hz;
    const at = (along, out) => ({ x: faceX + nx * out + nz * along, z: faceZ + nz * out - nx * along });

    batch.walls('shops', rect, 0, SHOP_HEIGHT, {
      uvX: 16, u: random.int(0, 3) / 4, v: random.int(0, 3) / 4, vSpan: 0.25,
    });
    const { style, tint, top } = shell(rect, floors, SHOP_HEIGHT);
    rooftop(rect, top, tint);

    // Concrete awning over the pavement, with a row of signboards on its edge.
    const awning = at(0, 0.55);
    batch.block('plain', awning.x, SHOP_HEIGHT + 0.05, awning.z, nx ? 1.1 : frontage, 0.22, nx ? frontage : 1.1, '#b9b2a3');
    const signs = Math.max(1, Math.floor(frontage / 5.6));
    const pitch = frontage / signs;
    for (let i = 0; i < signs; i++) {
      const p = at(-frontage / 2 + pitch * (i + 0.5), 0.35);
      batch.panel('signs', p.x, 3.42, p.z, nx, nz, pitch - 0.35, 0.95, signUv(random.int(0, SIGN_CELLS - 1)));
    }

    if (style === 'apartment' || style === 'brick') {
      const bays = Math.round(frontage / BAY);
      for (let bay = random.int(0, 1); bay < bays; bay += 2) {
        for (let f = 0; f < floors; f++) {
          const p = at(-frontage / 2 + BAY * (bay + 0.5), 0.5);
          batch.block('plain', p.x, SHOP_HEIGHT + f * FLOOR + 0.55, p.z, nx ? 1 : 2.7, 0.95, nx ? 2.7 : 1, tint);
        }
      }
    }

    // Rooftop hoarding.
    if (floors >= 7 && random.chance(0.35)) {
      const p = at(0, -0.6);
      const width = Math.min(frontage * 0.8, 13);
      batch.panel('signs', p.x, top + 2.6, p.z, nx, nz, width, width / 5.3, signUv(random.int(0, SIGN_CELLS - 1)));
      batch.panel('plain', p.x - nx * 0.05, top + 2.6, p.z - nz * 0.05, -nx, -nz, width, width / 5.3, undefined, '#6b6b66');
    }
    collision.add(rect.x0, rect.x1, rect.z0, rect.z1, top);
  };

  // Row along every street.
  for (const { road, a, b } of network.segments) {
    if (road.buildings === false) continue;
    const setback = road.width / 2 + SIDEWALK_WIDTH + 1.4;
    for (const side of [-1, 1]) {
      let s = a + 2;
      while (s < b - 10) {
        const width = BAY * random.int(3, 6);
        const depth = BAY * random.int(4, 6);
        const l0 = side > 0 ? setback : -setback - depth;
        const rect = roadRect(road, s, s + width, l0, l0 + depth);
        if (isFree(rect)) {
          taken.push(rect);
          const [nx, nz] = road.axis === 'x' ? [0, -side] : [-side, 0];
          streetBuilding(rect, random.int(...road.floors), nx, nz);
          s += width + random.range(0.8, 2.6);
        } else {
          s += 4;
        }
      }
    }
  }

  // Simple towers filling the blocks behind.
  for (let x = -400; x < 330; x += 25) {
    for (let z = -1150; z < 420; z += 25) {
      const w = BAY * random.int(4, 6);
      const d = BAY * random.int(4, 6);
      const px = x + random.range(0, 4);
      const pz = z + random.range(0, 4);
      const rect = { x0: px, x1: px + w, z0: pz, z1: pz + d };
      const tall = random.int(5, 12);
      if (!isFree(rect) || random.chance(0.12)) continue;
      taken.push(rect);
      const { top, tint } = shell(rect, tall, 0);
      batch.block('plain', px + w / 2, top + 1.3, pz + d / 2, 3.6, 2.6, 3.6, tint);
      collision.add(rect.x0, rect.x1, rect.z0, rect.z1, top);
    }
  }
}
