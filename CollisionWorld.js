const CELL = 40;

/**
 * Static obstacles as axis-aligned boxes in a hash grid, tested against the
 * bus as an oriented box (2D separating-axis test).
 */
export class CollisionWorld {
  #cells = new Map();
  #stamp = 0;

  add(x0, x1, z0, z1, height = 3) {
    const box = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, height, stamp: 0 };
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) {
      for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
        const key = `${i},${j}`;
        if (!this.#cells.has(key)) this.#cells.set(key, []);
        this.#cells.get(key).push(box);
      }
    }
  }

  addPost(x, z, radius = 0.2, height = 8) {
    this.add(x - radius, x + radius, z - radius, z + radius, height);
  }

  /** Obstacles whose grid cells touch a square around the point. */
  near(x, z, radius) {
    const found = [];
    const stamp = ++this.#stamp;
    for (let i = Math.floor((x - radius) / CELL); i <= Math.floor((x + radius) / CELL); i++) {
      for (let j = Math.floor((z - radius) / CELL); j <= Math.floor((z + radius) / CELL); j++) {
        for (const box of this.#cells.get(`${i},${j}`) ?? []) {
          if (box.stamp === stamp) continue;
          box.stamp = stamp;
          found.push(box);
        }
      }
    }
    return found;
  }

  /** Smallest push that separates an oriented box from an obstacle, or null. */
  static overlap(body, box) {
    const { x, z, fx, fz, halfLength, halfWidth } = body;
    const dx = x - box.x;
    const dz = z - box.z;
    const axes = [[1, 0], [0, 1], [fx, fz], [-fz, fx]];
    let best = null;
    for (const [ax, az] of axes) {
      const reachBody = halfLength * Math.abs(fx * ax + fz * az) + halfWidth * Math.abs(-fz * ax + fx * az);
      const reachBox = box.hx * Math.abs(ax) + box.hz * Math.abs(az);
      const separation = dx * ax + dz * az;
      const depth = reachBody + reachBox - Math.abs(separation);
      if (depth <= 0) return null;
      if (!best || depth < best.depth) {
        const sign = separation < 0 ? -1 : 1;
        best = { depth, nx: ax * sign, nz: az * sign };
      }
    }
    return best;
  }

  /** True when a point sits inside a building-sized obstacle at the given height. */
  blocks(x, y, z) {
    return this.near(x, z, 0).some(
      (b) => y < b.height && Math.min(b.hx, b.hz) > 1.5 && Math.abs(x - b.x) < b.hx + 0.4 && Math.abs(z - b.z) < b.hz + 0.4,
    );
  }
}
