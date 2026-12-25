import * as THREE from 'three';
import { START } from '../config.js';
import { BUS_STOPS, FOOTBRIDGES, GANTRIES, SIDEWALK_WIDTH } from './cityData.js';
import { leftSide, roadHeading, roadPoint } from './RoadNetwork.js';
import { medianSpan, SIDEWALK_HEIGHT } from './buildRoads.js';
import { textBoard } from './textures.js';

const CAR_COLORS = ['#f2f2ef', '#c9ccce', '#2c3036', '#8a1f1c', '#28456b', '#b9a27a'];

/** Rotation that turns a prop's local +X towards the road centre line. */
function armTowardsRoad(road, side) {
  if (road.axis === 'z') return side > 0 ? Math.PI : 0;
  return side > 0 ? Math.PI / 2 : -Math.PI / 2;
}

export function buildProps({ scene, instances, network, collision, random }) {
  const reserved = [
    ...FOOTBRIDGES.flatMap((f) => [{ x: 15, z: f.z, r: 15 }, { x: -15, z: f.z, r: 15 }, { x: 0, z: f.z, r: 5 }]),
    ...GANTRIES.flatMap((g) => {
      const x = (Math.cos(g.heading) * g.span) / 2;
      const z = (Math.sin(g.heading) * g.span) / 2;
      return [{ x: g.x - x, z: g.z + z, r: 4 }, { x: g.x + x, z: g.z - z, r: 4 }];
    }),
    ...BUS_STOPS.map((b) => ({ x: b.x, z: b.z, r: 8 })),
    { x: START.x, z: START.z, r: 24 }, // keeps the opening view of the terminal open
  ];
  const clear = (p) => !reserved.some((r) => Math.hypot(p.x - r.x, p.z - r.z) < r.r);

  const plantTree = (p, scale = random.range(0.95, 1.2)) => {
    instances.add('tree', p.x, p.z, { rotation: random.range(0, 6.28), scale });
    collision.addPost(p.x, p.z, 0.2, 3);
  };

  const cables = [];
  const string = (a, b) => {
    for (const [offset, height] of [[-0.8, 8.95], [0.8, 8.95], [-0.6, 8.15], [0.6, 8.1], [0.1, 7.7]]) {
      const sag = random.range(0.35, 0.9);
      const across = Math.abs(a.x - b.x) > Math.abs(a.z - b.z) ? [0, offset] : [offset, 0];
      let previous = null;
      for (let i = 0; i <= 6; i++) {
        const t = i / 6;
        const point = [
          a.x + (b.x - a.x) * t + across[0],
          height - sag * 4 * t * (1 - t),
          a.z + (b.z - a.z) * t + across[1],
        ];
        if (previous) cables.push(...previous, ...point);
        previous = point;
      }
    }
  };

  for (const segment of network.segments) {
    const { road, a, b } = segment;
    if (road.sidewalks === false) continue;
    const half = road.width / 2;

    // Central reservation: double lamps with trees between them.
    const median = medianSpan(segment);
    if (median) {
      let k = 0;
      for (let s = median.s0 + 6; s < median.s1 - 4; s += 11, k++) {
        const p = roadPoint(road, s, 0);
        if (!clear(p)) continue;
        if (k % 3 === 0) {
          instances.add('lampDouble', p.x, p.z, { y: 0.4, rotation: road.axis === 'z' ? 0 : Math.PI / 2 });
        } else {
          instances.add('tree', p.x, p.z, { y: 0.4, rotation: random.range(0, 6), scale: random.range(0.7, 0.85) });
        }
      }
    }

    for (const side of [-1, 1]) {
      let k = side > 0 ? 0 : 2;
      for (let s = a + 11; s < b - 11; s += 9, k++) {
        const p = roadPoint(road, s, side * (half + 0.9));
        if (!clear(p)) continue;
        if (k % 4 === 0) {
          instances.add('lamp', p.x, p.z, { y: SIDEWALK_HEIGHT, rotation: armTowardsRoad(road, side) });
          collision.addPost(p.x, p.z, 0.15);
        } else if (random.chance(0.62)) {
          plantTree(roadPoint(road, s, side * (half + 2.2)));
        } else if (random.chance(0.14) && road.buildings !== false) {
          const stall = roadPoint(road, s, side * (half + 2.4));
          const facing = armTowardsRoad(road, side) - Math.PI / 2;
          instances.add('teaStall', stall.x, stall.z, { y: SIDEWALK_HEIGHT, rotation: facing });
          collision.add(stall.x - 1.2, stall.x + 1.2, stall.z - 1.2, stall.z + 1.2, 2.4);
        }
      }
    }

    // Power poles and their famous tangle of cables on the narrower streets.
    if (!road.median && road.buildings !== false) {
      let previous = null;
      for (let s = a + 15.5; s < b - 8; s += 27) {
        const p = roadPoint(road, s, half + SIDEWALK_WIDTH - 0.5);
        instances.add('powerPole', p.x, p.z, { rotation: road.axis === 'z' ? 0 : Math.PI / 2 });
        collision.addPost(p.x, p.z, 0.2);
        if (previous) string(previous, p);
        previous = p;
      }

      // Parked vehicles against the kerb, facing the way traffic runs.
      for (const dir of [-1, 1]) {
        const side = leftSide(road, dir);
        for (let s = a + 20; s < b - 20; s += random.range(13, 34)) {
          const kind = random.pick(['cng', 'cng', 'rickshaw', 'rickshaw', 'car']);
          const p = roadPoint(road, s, side * (half - 1.15));
          instances.add(kind, p.x, p.z, {
            rotation: roadHeading(road, dir),
            tint: kind === 'car' ? random.pick(CAR_COLORS) : undefined,
          });
          const long = kind === 'car' ? 2.1 : 1.25;
          const wide = kind === 'car' ? 0.9 : 0.65;
          const [hx, hz] = road.axis === 'x' ? [long, wide] : [wide, long];
          collision.add(p.x - hx, p.x + hx, p.z - hz, p.z + hz, 1.7);
        }
      }
    }
  }

  for (const stop of BUS_STOPS) {
    instances.add('shelter', stop.x, stop.z, { y: SIDEWALK_HEIGHT });
    collision.add(stop.x - 1.1, stop.x + 1, stop.z - 3.5, stop.z + 3.5, 2.8);
    const sign = textBoard(5.4, 0.62, [`${stop.bn}  ·  ${stop.name}`], { background: '#ffc21a', color: '#10201a' });
    sign.position.set(stop.x + 1.12, 3.1, stop.z);
    sign.rotation.y = Math.PI / 2;
    scene.add(sign);
  }

  const cableGeometry = new THREE.BufferGeometry();
  cableGeometry.setAttribute('position', new THREE.Float32BufferAttribute(cables, 3));
  const lines = new THREE.LineSegments(cableGeometry, new THREE.LineBasicMaterial({ color: '#22262a' }));
  lines.frustumCulled = false;
  scene.add(lines);
}
