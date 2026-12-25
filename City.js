import * as THREE from 'three';
import { BOUNDS } from '../config.js';
import { createRandom } from '../core/random.js';
import { GeometryBatch } from './GeometryBatch.js';
import { InstanceBatch } from './InstanceBatch.js';
import { createCityMaterials } from './textures.js';
import { createPropGeometries } from './propGeometries.js';
import { buildRoads } from './buildRoads.js';
import { buildBuildings } from './buildBuildings.js';
import { buildProps } from './buildProps.js';
import { buildLandmarks } from './buildLandmarks.js';

/** Builds the whole static map into the scene. */
export function buildCity({ scene, network, collision }) {
  const materials = createCityMaterials();
  const batch = new GeometryBatch();
  const instances = new InstanceBatch();
  const context = { scene, network, collision, materials, batch, instances };

  // Ground stops at the river bank.
  for (let x = -433; x < 660; x += 220) {
    for (let z = -1200; z < 480; z += 220) {
      batch.flat('grass', { x0: x, x1: x + 220, z0: z, z1: z + 220 }, -0.15, { scale: 14 });
    }
  }

  // Invisible walls round the playable area. Zero height, so the camera ignores them.
  const { minX, maxX, minZ, maxZ } = BOUNDS;
  collision.add(minX - 6, minX, minZ, maxZ, 0);
  collision.add(maxX, maxX + 6, minZ, maxZ, 0);
  collision.add(minX, maxX, minZ - 6, minZ, 0);
  collision.add(minX, maxX, maxZ, maxZ + 6, 0);

  // Each builder has its own seed, so changing one leaves the others alone.
  buildRoads(context);
  buildBuildings({ ...context, random: createRandom(1991) });
  buildProps({ ...context, random: createRandom(1971) });
  buildLandmarks({ ...context, random: createRandom(1952) });

  batch.build(scene, materials, { noShadow: ['asphalt', 'marking', 'grass', 'paving'] });
  instances.build(scene, createPropGeometries(), materials.plain);
}
