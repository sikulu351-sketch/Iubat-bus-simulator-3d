import * as THREE from 'three';

const CELL = 220;
const color = new THREE.Color();
const FULL = [0, 0, 1, 1];

/**
 * Collects thousands of quads and boxes into a few meshes: one per material per
 * map cell. Keeps draw calls low while still letting the camera cull cells.
 */
export class GeometryBatch {
  #buckets = new Map();

  #bucket(material, x, z) {
    const key = `${material}|${Math.floor(x / CELL)}|${Math.floor(z / CELL)}`;
    if (!this.#buckets.has(key)) {
      this.#buckets.set(key, { material, position: [], normal: [], uv: [], color: [], index: [] });
    }
    return this.#buckets.get(key);
  }

  /** Corners go bottom-left, bottom-right, top-right, top-left as seen from outside. */
  quad(material, p0, p1, p2, p3, normal, uv = FULL, tint = '#ffffff') {
    const b = this.#bucket(material, (p0[0] + p2[0]) / 2, (p0[2] + p2[2]) / 2);
    const first = b.position.length / 3;
    b.position.push(...p0, ...p1, ...p2, ...p3);
    color.set(tint);
    for (let i = 0; i < 4; i++) {
      b.normal.push(...normal);
      b.color.push(color.r, color.g, color.b);
    }
    const [u0, v0, u1, v1] = uv;
    b.uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
    b.index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }

  /** Horizontal rectangle facing up, textured in world space. */
  flat(material, { x0, x1, z0, z1 }, y, { tint, scale = 8 } = {}) {
    this.quad(
      material,
      [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0],
      [0, 1, 0],
      [x0 / scale, -z1 / scale, x1 / scale, -z0 / scale],
      tint,
    );
  }

  /** The four walls of a box. `uvX`/`uvY` are metres per texture repeat. */
  walls(material, { x0, x1, z0, z1 }, y0, y1, { tint, uvX = 1, uvY = 1, u = 0, v = 0, vSpan } = {}) {
    const w = (x1 - x0) / uvX;
    const d = (z1 - z0) / uvX;
    const v1 = v + (vSpan ?? (y1 - y0) / uvY);
    const across = [u, v, u + w, v1];
    const deep = [u, v, u + d, v1];
    this.quad(material, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], across, tint);
    this.quad(material, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], across, tint);
    this.quad(material, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], deep, tint);
    this.quad(material, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], deep, tint);
  }

  /** Closed box without a bottom. */
  box(material, rect, y0, y1, options = {}) {
    this.walls(material, rect, y0, y1, options);
    this.flat(material, rect, y1, { tint: options.tint, scale: options.uvX ?? 1 });
  }

  /** Box centred on a point; includes the underside when it is raised. */
  block(material, x, y, z, w, h, d, tint) {
    const rect = { x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 };
    this.box(material, rect, y - h / 2, y + h / 2, { tint });
    if (y - h / 2 > 1) {
      const { x0, x1, z0, z1 } = rect;
      const yb = y - h / 2;
      this.quad(material, [x0, yb, z0], [x1, yb, z0], [x1, yb, z1], [x0, yb, z1], [0, -1, 0], FULL, tint);
    }
  }

  /** Upright rectangle facing (nx, nz), centred on a point. */
  panel(material, x, y, z, nx, nz, width, height, uv, tint) {
    const rx = (nz * width) / 2;
    const rz = (-nx * width) / 2;
    const y0 = y - height / 2;
    const y1 = y + height / 2;
    this.quad(
      material,
      [x - rx, y0, z - rz], [x + rx, y0, z + rz], [x + rx, y1, z + rz], [x - rx, y1, z - rz],
      [nx, 0, nz],
      uv,
      tint,
    );
  }

  build(scene, materials, { noShadow = [] } = {}) {
    for (const b of this.#buckets.values()) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(b.position, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(b.normal, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(b.color, 3));
      geometry.setIndex(b.index);
      const mesh = new THREE.Mesh(geometry, materials[b.material]);
      mesh.castShadow = !noShadow.includes(b.material);
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      scene.add(mesh);
    }
    this.#buckets.clear();
  }
}
