import * as THREE from 'three';

const CELL = 220;
const matrix = new THREE.Matrix4();
const position = new THREE.Vector3();
const quaternion = new THREE.Quaternion();
const scaling = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/** Repeated props (trees, lamps, parked vehicles), instanced per map cell. */
export class InstanceBatch {
  #buckets = new Map();

  add(prop, x, z, { y = 0, rotation = 0, scale = 1, tint } = {}) {
    const key = `${prop}|${Math.floor(x / CELL)}|${Math.floor(z / CELL)}`;
    if (!this.#buckets.has(key)) this.#buckets.set(key, { prop, items: [] });
    this.#buckets.get(key).items.push({ x, y, z, rotation, scale, tint });
  }

  build(scene, geometries, material) {
    for (const { prop, items } of this.#buckets.values()) {
      const mesh = new THREE.InstancedMesh(geometries[prop], material, items.length);
      items.forEach((item, i) => {
        position.set(item.x, item.y, item.z);
        quaternion.setFromAxisAngle(UP, item.rotation);
        scaling.setScalar(item.scale);
        mesh.setMatrixAt(i, matrix.compose(position, quaternion, scaling));
        mesh.setColorAt(i, new THREE.Color(item.tint ?? '#ffffff'));
      });
      mesh.computeBoundingSphere();
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
    }
    this.#buckets.clear();
  }
}
