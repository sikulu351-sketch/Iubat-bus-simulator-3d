import * as THREE from 'three';
import { BARRICADES, FOOTBRIDGES, GANTRIES } from './cityData.js';
import { box, cylinder, merge, part } from './mergeParts.js';
import { fitText, makeCanvas, textBoard, toTexture } from './textures.js';

const HALF_PI = Math.PI / 2;
const CONCRETE = '#c9c3b5';
const STEEL = '#6f7b7e';
const GREEN = '#0b6b47';

function place(object, x, y, z, rotationY = 0) {
  object.position.set(x, y, z);
  object.rotation.y = rotationY;
  return object;
}

function buildAirport({ scene, batch, instances, collision, parts, random }) {
  const x0 = 252;
  const x1 = 292;
  const z0 = -25;
  const z1 = 145;

  batch.flat('paving', { x0: 242, x1: x0, z0, z1 }, 0.12, { scale: 3.2 });
  batch.walls('glass', { x0, x1, z0, z1 }, 0, 9.9, { uvX: 12.8, uvY: 13.2 });
  batch.box('plain', { x0: x0 - 1, x1: x1 + 1, z0: z0 - 1, z1: z1 + 1 }, 9.9, 13.2, { tint: '#e6dfcf' });
  batch.box('plain', { x0: x0 + 8, x1: x1 - 8, z0: 25, z1: 95 }, 13.2, 17.5, { tint: '#d8d0be' });
  collision.add(243.4, x1, z0, z1, 14);

  // Arcade of concrete vaults along the kerb.
  const span = 10;
  const shells = [];
  for (let z = z0 + span / 2; z < z1; z += span) {
    const shell = new THREE.CylinderGeometry(4.7, 4.7, 8.4, 14, 1, true, 0, Math.PI);
    shell.rotateZ(HALF_PI);
    shells.push(part(shell, '#efe9da', [247.8, 5.2, z]));
    parts.push(part(new THREE.TorusGeometry(4.7, 0.28, 6, 16, Math.PI), '#ffffff', [243.6, 5.2, z], [0, HALF_PI, 0]));
  }
  for (let z = z0; z <= z1 + 0.1; z += span) parts.push(part(cylinder(0.32, 0.42, 5.4, 10), '#e6dfcf', [244, 2.7, z]));
  const vaults = new THREE.Mesh(
    merge(shells),
    new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
  );
  vaults.castShadow = true;
  scene.add(vaults);

  const sign = textBoard(
    74, 6,
    ['হযরত শাহজালাল আন্তর্জাতিক বিমানবন্দর', 'HAZRAT SHAHJALAL INTERNATIONAL AIRPORT'],
    { background: '#12402c', color: '#fff3d0' },
  );
  scene.add(place(sign, x0 - 1.1, 14.4, 60, -HALF_PI));
  batch.block('plain', x0 - 0.8, 14.4, 60, 0.4, 6.4, 74.6, '#0e2f21');

  // Control tower.
  parts.push(part(cylinder(2.6, 3.8, 36, 12), '#ddd6c6', [322, 18, -12]));
  parts.push(part(cylinder(6, 4, 3, 12), CONCRETE, [322, 37, -12]));
  parts.push(part(cylinder(6.6, 5.6, 3.6, 12), '#2f4650', [322, 40.2, -12]));
  parts.push(part(cylinder(5.6, 6.9, 1, 12), '#efe9da', [322, 42.4, -12]));
  parts.push(part(cylinder(0.08, 0.12, 9, 6), '#c5281f', [322, 47, -12]));

  // Apron with parked aircraft behind the terminal.
  batch.flat('asphalt', { x0: 296, x1: 520, z0: -60, z1: 330 }, -0.06, { tint: '#d6d2c8' });
  for (const [x, z, turn] of [[330, 40, 0.5], [338, 105, 0.5], [262, 215, -0.9]]) parts.push(...aircraft(x, z, turn));
  batch.flat('asphalt', { x0: 236, x1: 296, z0: 180, z1: 330 }, -0.07, { tint: '#d6d2c8' });

  // Car park beside the access road.
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 26; i++) {
      const x = 124 + i * 3.3;
      const z = 86 + row * 13;
      batch.flat('marking', { x0: x - 1.68, x1: x - 1.6, z0: z - 2.6, z1: z + 2.6 }, -0.02, { tint: '#e9e7de' });
      if (random.chance(0.45)) continue;
      const kind = random.chance(0.2) ? 'cng' : 'car';
      instances.add(kind, x, z, {
        rotation: random.chance(0.5) ? 0 : Math.PI,
        tint: kind === 'car' ? random.pick(['#f2f2ef', '#c9ccce', '#2c3036', '#8a1f1c', '#28456b']) : undefined,
      });
      collision.add(x - 0.9, x + 0.9, z - 2.1, z + 2.1, 1.6);
    }
  }

  // Lawns, palms and trees between the highway and the terminal.
  for (let i = 0; i < 13; i++) {
    for (const z of [42, 76]) {
      const x = 34 + i * 14;
      if (z === 76 && x > 112) continue;
      instances.add('palm', x, z, { rotation: i, scale: random.range(0.9, 1.15) });
      collision.addPost(x, z, 0.25);
    }
  }
  for (let i = 0; i < 90; i++) {
    const x = random.range(24, 214);
    const z = random.chance(0.5) ? random.range(-62, 34) : random.range(130, 280);
    instances.add('tree', x, z, { rotation: i, scale: random.range(0.9, 1.5) });
    collision.addPost(x, z, 0.25);
  }

  // National flag.
  const flag = makeCanvas(300, 180, (ctx) => {
    ctx.fillStyle = '#006a4e';
    ctx.fillRect(0, 0, 300, 180);
    ctx.fillStyle = '#f42a41';
    ctx.beginPath();
    ctx.arc(135, 90, 60, 0, Math.PI * 2);
    ctx.fill();
  });
  const cloth = new THREE.Mesh(
    new THREE.PlaneGeometry(5, 3),
    new THREE.MeshLambertMaterial({ map: toTexture(flag), side: THREE.DoubleSide }),
  );
  parts.push(part(cylinder(0.08, 0.12, 14, 8), '#d9d9d4', [214, 7, 38]));
  scene.add(place(cloth, 214, 12.3, 40.6, -HALF_PI));
}

/** A parked airliner as merged parts, nose towards local -Z. */
function aircraft(x, z, turn) {
  const white = '#f3f3ef';
  const local = [
    part(new THREE.CylinderGeometry(1.9, 1.9, 24, 14), white, [0, 4, 0], [HALF_PI, 0, 0]),
    part(new THREE.SphereGeometry(1.9, 14, 8), white, [0, 4, -12]),
    part(new THREE.CylinderGeometry(1.9, 0.5, 8, 14), white, [0, 4.3, 16], [-HALF_PI, 0, 0]),
    part(box(3.84, 0.42, 22), '#2f4650', [0, 4.6, 0]),
    part(box(0.35, 6, 3.6), GREEN, [0, 8.2, 17.5], [-0.4, 0, 0]),
    part(box(0.36, 1.2, 1.3), '#c5281f', [0, 8.9, 17.9]),
    part(box(10, 0.2, 2.2), white, [0, 5.2, 18]),
    part(box(1, 1.6, 1), STEEL, [0, 1.2, -9]),
    part(box(4, 1.6, 1.2), STEEL, [0, 1.2, 2]),
  ];
  for (const side of [-1, 1]) {
    local.push(part(box(15, 0.35, 3.6), '#dcdcd6', [side * 8.6, 3.5, 1.8], [0, side * -0.42, side * 0.06]));
    local.push(part(new THREE.CylinderGeometry(0.95, 0.8, 3.4, 12), GREEN, [side * 5.6, 2.4, -1], [HALF_PI, 0, 0]));
  }
  const transform = new THREE.Matrix4().makeRotationY(turn).setPosition(x, 0, z);
  return local.map((g) => g.applyMatrix4(transform));
}

function buildCampus({ scene, batch, instances, collision, parts, random }) {
  const block = { x0: -334, x1: -302, z0: -846, z1: -744 };
  const floors = 7;
  const top = floors * 3.3 + 1;
  const front = block.x0;

  batch.flat('paving', { x0: -409, x1: -286, z0: -868, z1: -722 }, -0.09, { scale: 3.2 });

  // Main academic building: brick wings around a glazed centre.
  batch.box('plain', { x0: front - 0.6, x1: block.x1 + 0.6, z0: block.z0 - 0.6, z1: block.z1 + 0.6 }, 0, 1, { tint: CONCRETE });
  batch.walls('brick', block, 1, top, { uvX: 12.8, uvY: 13.2 });
  batch.box('plain', { x0: front - 0.5, x1: block.x1 + 0.5, z0: block.z0 - 0.5, z1: block.z1 + 0.5 }, top, top + 1.3, { tint: '#efe9da' });
  batch.walls('glass', { x0: front - 2.4, x1: front + 4, z0: -808, z1: -782 }, 4.4, top + 3, { uvX: 12.8, uvY: 13.2 });
  batch.box('plain', { x0: front - 2.8, x1: front + 4.4, z0: -808.4, z1: -781.6 }, top + 3, top + 4.2, { tint: '#efe9da' });
  for (let f = 1; f <= floors; f++) {
    for (const [a, b] of [[block.z0, -808.6], [-781.4, block.z1]]) {
      batch.block('plain', front - 0.45, 1 + f * 3.3, (a + b) / 2, 0.9, 0.3, b - a, '#efe9da');
    }
  }
  collision.add(front - 2.4, block.x1, block.z0, block.z1, top);

  // Entrance porch.
  batch.block('plain', front - 5, 4.6, -795, 8, 0.6, 22, '#efe9da');
  for (const z of [-805, -798.5, -791.5, -785]) {
    parts.push(part(cylinder(0.35, 0.35, 4.4, 10), '#ffffff', [front - 8.2, 2.2, z]));
    collision.addPost(front - 8.2, z, 0.4, 4.6);
  }
  batch.block('plain', front - 4, 0.12, -795, 9, 0.4, 24, CONCRETE);

  const crest = textBoard(24, 4.4, ['IUBAT UNIVERSITY'], { background: GREEN, color: '#ffd21f' });
  scene.add(place(crest, front - 2.95, top + 1, -795, -HALF_PI));
  batch.block('plain', front - 2.65, top + 1, -795, 0.4, 4.7, 24.4, '#0e2f21');
  const full = textBoard(
    21, 1.1,
    ['International University of Business Agriculture and Technology'],
    { background: '#f6f1e1', color: '#12402c' },
  );
  scene.add(place(full, front - 9.05, 5.5, -795, -HALF_PI));
  batch.block('plain', front - 8.8, 5.5, -795, 0.3, 1.2, 21.4, '#efe9da');

  // Library wing on the north side.
  const wing = { x0: -392, x1: -344, z0: -864, z1: -848 };
  batch.walls('office', wing, 0, 13.2, { tint: '#f3e6c8', uvX: 12.8, uvY: 13.2 });
  batch.box('plain', wing, 13.2, 14.2, { tint: '#efe9da' });
  collision.add(wing.x0, wing.x1, wing.z0, wing.z1, 14);

  // Gate and boundary wall on Embankment Drive Road.
  const gateX = -408;
  for (const z of [-805.5, -784.5]) {
    batch.box('brick', { x0: gateX - 0.8, x1: gateX + 0.8, z0: z - 0.8, z1: z + 0.8 }, 0, 7.4, { uvX: 12.8, uvY: 13.2 });
    collision.add(gateX - 0.8, gateX + 0.8, z - 0.8, z + 0.8, 7.4);
  }
  batch.block('plain', gateX, 6.5, -795, 0.7, 1.8, 19.4, GREEN);
  const gate = { background: GREEN, color: '#ffd21f', border: '#ffd21f' };
  scene.add(place(textBoard(18.6, 1.7, ['IUBAT UNIVERSITY  ·  আইইউবিএটি'], gate), gateX - 0.4, 6.5, -795, -HALF_PI));
  scene.add(place(textBoard(18.6, 1.7, ['ধন্যবাদ  ·  THANK YOU'], gate), gateX + 0.4, 6.5, -795, HALF_PI));
  for (const [z0, z1] of [[-866, -806.4], [-783.6, -724]]) {
    batch.box('plain', { x0: gateX - 0.2, x1: gateX + 0.2, z0, z1 }, 0, 1.5, { tint: '#e8d8b8' });
    batch.box('plain', { x0: gateX - 0.28, x1: gateX + 0.28, z0, z1 }, 1.5, 1.66, { tint: '#a85f48' });
    collision.add(gateX - 0.2, gateX + 0.2, z0, z1, 1.7);
  }

  // Lawns and trees.
  for (const [z0, z1] of [[-845, -826], [-764, -728]]) {
    batch.box('grass', { x0: -402, x1: -346, z0, z1 }, -0.09, 0.12, { uvX: 8, uvY: 8 });
    for (let i = 0; i < 16; i++) {
      const x = random.range(-399, -349);
      const z = random.range(z0 + 2, z1 - 2);
      instances.add(i % 4 === 0 ? 'palm' : 'tree', x, z, { rotation: i, scale: random.range(0.85, 1.2) });
      collision.addPost(x, z, 0.25);
    }
  }

  // Painted bus bay.
  const bay = { x0: -379, x1: -365, z0: -798.5, z1: -791.5 };
  for (const rect of [
    { ...bay, z1: bay.z0 + 0.2 },
    { ...bay, z0: bay.z1 - 0.2 },
    { ...bay, x1: bay.x0 + 0.2 },
    { ...bay, x0: bay.x1 - 0.2 },
  ]) batch.flat('marking', rect, 0.02, { tint: '#ffd21f' });
}

function buildRiver({ scene, batch, instances, collision, parts, random }) {
  const z0 = -1160;
  const z1 = 200;
  for (let z = z0; z < z1; z += 170) {
    const end = Math.min(z + 170, z1);
    // Grass bank sloping down to the Turag.
    batch.quad('grass', [-456, -2.6, z], [-456, -2.6, end], [-433, -0.15, end], [-433, -0.15, z], [-0.1, 0.99, 0], [0, 0, 20, 3]);
    batch.box('plain', { x0: -432.6, x1: -432.3, z0: z, z1: end }, -0.2, 0.75, { tint: '#d9d2c2' });
    batch.flat('grass', { x0: -900, x1: -640, z0: z, z1: end }, -1.2, { tint: '#b9c79a' });
  }

  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(230, z1 - z0),
    new THREE.MeshStandardMaterial({ color: '#6b7f78', roughness: 0.22, metalness: 0.1 }),
  );
  water.rotation.x = -HALF_PI;
  water.position.set(-555, -1.9, (z0 + z1) / 2);
  water.receiveShadow = true;
  scene.add(water);

  // Country boats.
  for (const [x, z, turn] of [[-468, -770, 0.2], [-476, -838, -0.3], [-492, -610, 0.1], [-466, -420, 0.15], [-500, -300, -0.2]]) {
    const hull = new THREE.CylinderGeometry(1.1, 1.1, 9, 10, 1, false, -HALF_PI, Math.PI);
    hull.rotateX(HALF_PI);
    hull.scale(1, 0.75, 1);
    const hood = new THREE.CylinderGeometry(1, 1, 3, 10, 1, false, 0, Math.PI * 2);
    hood.rotateX(HALF_PI);
    const transform = new THREE.Matrix4().makeRotationY(turn).setPosition(x, -1.5, z);
    parts.push(part(hull, '#3a2a1e').applyMatrix4(transform));
    parts.push(part(box(2, 0.12, 8.4), '#7a5a3c', [0, 0.02, 0]).applyMatrix4(transform));
    parts.push(part(hood, '#b08f55', [0, 0.1, 1]).applyMatrix4(transform));
  }

  for (let i = 0; i < 60; i++) {
    instances.add('tree', random.range(-452, -438), random.range(-1000, -180), {
      y: -1.6, rotation: i, scale: random.range(0.7, 1.1),
    });
    instances.add('tree', random.range(-700, -650), random.range(-1100, 0), { y: -1.2, rotation: i, scale: random.range(1.5, 2.6) });
  }
  collision.add(-433, -431.6, z0, z1, 0.8);
}

function buildFootbridges({ scene, batch, collision, parts }) {
  for (const { z, south, north } of FOOTBRIDGES) {
    batch.block('plain', 0, 6.3, z, 35, 0.5, 3, CONCRETE);
    batch.block('plain', 0, 9.3, z, 35.6, 0.14, 3.6, '#3f7f62');
    for (const side of [-1, 1]) {
      batch.block('plain', 0, 7.15, z + side * 1.46, 35, 1.2, 0.08, '#d8b23a');
      for (let x = -17; x <= 17; x += 6.8) batch.block('plain', x, 7.9, z + side * 1.42, 0.12, 2.8, 0.12, STEEL);
    }
    const board = { background: GREEN, color: '#fff3d0', border: '#fff3d0' };
    scene.add(place(textBoard(18, 1.5, [south], board), 0, 7.2, z + 1.56, 0));
    scene.add(place(textBoard(18, 1.5, [north], board), 0, 7.2, z - 1.56, Math.PI));

    batch.block('plain', 0, 3.2, z, 0.8, 6, 0.9, CONCRETE);
    for (const side of [-1, 1]) {
      const x = side * 15.6;
      batch.block('plain', x, 3.1, z, 0.8, 6, 0.8, CONCRETE);
      collision.add(x - 0.5, x + 0.5, z - 0.5, z + 0.5, 6);
      // Stairs descend along the pavement, away from the airport.
      const run = 10;
      const rise = 6.4;
      const slope = Math.atan2(rise, run);
      const length = Math.hypot(rise, run);
      const midZ = z - 1.5 - run / 2;
      parts.push(part(box(2, 0.3, length), CONCRETE, [x, rise / 2 + 0.1, midZ], [-slope, 0, 0]));
      for (const edge of [-1, 1]) {
        parts.push(part(box(0.06, 0.9, length), '#d8b23a', [x + edge, rise / 2 + 0.7, midZ], [-slope, 0, 0]));
      }
      collision.add(x - 1.05, x + 1.05, z - 1.5 - run, z - 2, 4);
    }
  }
}

function drawArrow(ctx, direction, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate({ up: 0, right: HALF_PI, left: -HALF_PI }[direction]);
  ctx.beginPath();
  for (const [px, py] of [[0, -0.5], [0.42, 0], [0.15, 0], [0.15, 0.5], [-0.15, 0.5], [-0.15, 0], [-0.42, 0]]) {
    ctx.lineTo(px * size, py * size);
  }
  ctx.fill();
  ctx.restore();
}

function buildGantries({ scene, collision, parts }) {
  for (const { x, z, heading, span, lines } of GANTRIES) {
    const transform = new THREE.Matrix4().makeRotationY(heading).setPosition(x, 0, z);
    const local = [part(box(span, 0.35, 0.35), STEEL, [0, 7.6, 0]), part(box(span, 0.2, 0.2), STEEL, [0, 5.9, 0])];
    for (const side of [-1, 1]) {
      local.push(part(box(0.35, 7.8, 0.35), STEEL, [(side * span) / 2, 3.9, 0]));
      const post = new THREE.Vector3((side * span) / 2, 0, 0).applyMatrix4(transform);
      collision.addPost(post.x, post.z, 0.3);
    }
    local.push(part(box(12.2, 3, 0.12), '#0a3d29', [0, 6.7, 0.18]));
    parts.push(...local.map((g) => g.applyMatrix4(transform)));

    const canvas = makeCanvas(1024, 240, (ctx, w, h) => {
      ctx.fillStyle = '#0c5c3d';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = ctx.fillStyle = '#ffffff';
      ctx.lineWidth = 6;
      ctx.strokeRect(10, 10, w - 20, h - 20);
      lines.forEach(([direction, text], i) => {
        const y = 70 + i * 100;
        drawArrow(ctx, direction, 80, y, 74);
        fitText(ctx, text, 150, y, w - 190, 74, { weight: 700, align: 'left' });
      });
    });
    const board = new THREE.Mesh(new THREE.PlaneGeometry(12, 2.8), new THREE.MeshLambertMaterial({ map: toTexture(canvas) }));
    board.position.set(0, 6.7, 0.26).applyMatrix4(transform);
    board.rotation.y = heading;
    scene.add(board);
  }
}

function buildBarricades({ batch, collision }) {
  for (const { x, z, width } of BARRICADES) {
    batch.box('kerb', { x0: x - width / 2, x1: x + width / 2, z0: z - 0.3, z1: z + 0.3 }, 0, 1.1, { uvX: 2, uvY: 1.1 });
    collision.add(x - width / 2, x + width / 2, z - 0.3, z + 0.3, 1.2);
  }
}

export function buildLandmarks(context) {
  const parts = [];
  const shared = { ...context, parts };
  buildAirport(shared);
  buildCampus(shared);
  buildRiver(shared);
  buildFootbridges(shared);
  buildGantries(shared);
  buildBarricades(shared);

  const mesh = new THREE.Mesh(merge(parts), context.materials.plain);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  context.scene.add(mesh);
}
