import * as THREE from 'three';
import { BUS } from '../config.js';
import { box, cylinder, merge, part } from '../world/mergeParts.js';
import { fitText, makeCanvas, textBoard, toTexture } from '../world/textures.js';

// Local axes: -Z is the front, +X is the driver's side (right-hand drive).
// The passenger door is on the left, at the kerb.
const HALF_PI = Math.PI / 2;
const W = BUS.width / 2;
const FRONT = -4.95; // where the flat sides end and the curved nose begins
const REAR = 4.95;
const SKIRT = 0.45;
const BELT = 1.5;
const WINDOW_TOP = 2.5;
const PAINT = '#ffc20e';

/** Curved nose (or tail) outline extruded upwards. */
function nose(height, bulge = 0.4) {
  const s = new THREE.Shape();
  s.moveTo(-W, 0);
  s.quadraticCurveTo(-W, bulge * 0.72, -W + 0.32, bulge * 0.82);
  s.quadraticCurveTo(0, bulge * 1.15, W - 0.32, bulge * 0.82);
  s.quadraticCurveTo(W, bulge * 0.72, W, 0);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: height, bevelEnabled: false, curveSegments: 10 });
  return g.rotateX(-HALF_PI);
}

/** Lower side panel with wheel arches, as a thin sheet. */
function sidePanel(side) {
  const r = BUS.wheelRadius + 0.12;
  const s = new THREE.Shape();
  s.moveTo(FRONT, SKIRT);
  for (const axle of [-BUS.frontAxle, BUS.rearAxle]) {
    s.lineTo(axle - r, SKIRT);
    s.absarc(axle, BUS.wheelRadius, r, Math.PI, 0, true);
    s.lineTo(axle + r, SKIRT);
  }
  s.lineTo(REAR, SKIRT);
  s.lineTo(REAR, BELT);
  s.lineTo(FRONT, BELT);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false, curveSegments: 16 });
  g.rotateY(-HALF_PI);
  g.translate(side > 0 ? W : -W + 0.05, 0, 0);

  // Map the livery so it reads left-to-right from outside on both sides.
  const { position, uv } = g.attributes;
  for (let i = 0; i < position.count; i++) {
    const z = position.getZ(i);
    const u = side > 0 ? (REAR - z) / (REAR - FRONT) : (z - FRONT) / (REAR - FRONT);
    uv.setXY(i, u, (position.getY(i) - SKIRT) / (BELT - SKIRT));
  }
  return g;
}

function liveryTexture(side) {
  return toTexture(
    makeCanvas(2048, 218, (ctx, w, h) => {
      const px = (z) => (side > 0 ? (REAR - z) : (z - FRONT)) * (w / (REAR - FRONT));
      ctx.fillStyle = PAINT;
      ctx.fillRect(0, 0, w, h);
      // Green sweep along the skirt, thickening towards the tail.
      ctx.fillStyle = '#0b6b47';
      ctx.beginPath();
      ctx.moveTo(px(FRONT), h);
      ctx.lineTo(px(FRONT), h * 0.9);
      ctx.lineTo(px(1.7), h * 0.86);
      ctx.quadraticCurveTo(px(3.2), h * 0.8, px(REAR), h * 0.2);
      ctx.lineTo(px(REAR), h);
      ctx.fill();
      ctx.strokeStyle = '#c5281f';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(px(FRONT), h * 0.84);
      ctx.lineTo(px(1.7), h * 0.8);
      ctx.quadraticCurveTo(px(3.1), h * 0.72, px(REAR), h * 0.08);
      ctx.stroke();
      ctx.fillStyle = '#0a3d29';
      const middle = px((BUS.rearAxle - BUS.frontAxle) / 2);
      fitText(ctx, 'IUBAT UNIVERSITY', middle, h * 0.42, 860, 150);
    }),
  );
}

/** Roof cross-section extruded along the bus. */
function roof() {
  const s = new THREE.Shape();
  s.moveTo(-W, WINDOW_TOP);
  s.lineTo(-W, 2.82);
  s.quadraticCurveTo(-W, 3.08, -W + 0.34, 3.1);
  s.quadraticCurveTo(0, 3.17, W - 0.34, 3.1);
  s.quadraticCurveTo(W, 3.08, W, 2.82);
  s.lineTo(W, WINDOW_TOP);
  s.lineTo(W - 0.06, WINDOW_TOP);
  s.lineTo(W - 0.06, 2.8);
  s.quadraticCurveTo(W - 0.08, 2.98, W - 0.4, 3);
  s.lineTo(-W + 0.4, 3);
  s.quadraticCurveTo(-W + 0.08, 2.98, -W + 0.06, 2.8);
  s.lineTo(-W + 0.06, WINDOW_TOP);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: REAR - FRONT, bevelEnabled: false, curveSegments: 8 });
  return g.translate(0, 0, FRONT);
}

function seats() {
  const parts = [];
  for (let row = 0; row < 9; row++) {
    const z = -2.5 + row * 0.8;
    for (const x of [-0.9, -0.46, 0.46, 0.9]) {
      parts.push(part(box(0.42, 0.12, 0.42), '#1f5f8f', [x, 1.32, z]));
      parts.push(part(box(0.42, 0.62, 0.09), '#1b5480', [x, 1.68, z + 0.23], [0.1, 0, 0]));
      parts.push(part(box(0.38, 0.14, 0.1), '#f1ead8', [x, 1.98, z + 0.26], [0.1, 0, 0]));
      parts.push(part(box(0.08, 0.34, 0.3), '#4b5256', [x, 1.1, z]));
    }
  }
  return parts;
}

function driver() {
  const x = 0.6;
  return merge([
    part(box(0.46, 0.56, 0.26), '#e9ecec', [x, 1.68, -3.42]),
    part(new THREE.SphereGeometry(0.13, 12, 10), '#8a5a3c', [x, 2.12, -3.45]),
    part(new THREE.SphereGeometry(0.14, 12, 6, 0, Math.PI * 2, 0, HALF_PI), '#1c1a19', [x, 2.14, -3.44]),
    part(box(0.1, 0.1, 0.5), '#e9ecec', [x - 0.26, 1.72, -3.68], [0.1, 0.12, 0]),
    part(box(0.1, 0.1, 0.5), '#e9ecec', [x + 0.26, 1.72, -3.68], [0.1, -0.12, 0]),
    part(box(0.4, 0.16, 0.5), '#27323a', [x, 1.42, -3.62]),
  ]);
}

function wheelGeometry(dual) {
  const r = BUS.wheelRadius;
  const width = dual ? 0.52 : 0.28;
  const across = [0, 0, HALF_PI];
  const parts = [
    part(cylinder(r, r, width, 26), '#1b1b1d', [0, 0, 0], across),
    part(cylinder(r * 0.62, r * 0.62, width + 0.02, 20), '#b9bdbe', [0, 0, 0], across),
    part(cylinder(r * 0.3, r * 0.34, width + 0.1, 12), '#7d8487', [0, 0, 0], across),
  ];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    parts.push(part(cylinder(0.022, 0.022, width + 0.07, 6), '#3a3f42', [0, Math.sin(a) * r * 0.45, Math.cos(a) * r * 0.45], across));
  }
  return merge(parts);
}

/** The IUBAT bus. `root` sits on the road at the body centre. */
export class BusModel {
  constructor() {
    this.root = new THREE.Group();
    this.body = new THREE.Group(); // leans on its suspension
    this.root.add(this.body);

    this.materials = {
      paint: new THREE.MeshStandardMaterial({ color: PAINT, roughness: 0.32, metalness: 0.15 }),
      trim: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1 }),
      glass: new THREE.MeshStandardMaterial({
        color: '#16242b', roughness: 0.06, metalness: 0.5, transparent: true, opacity: 0.52, depthWrite: false,
      }),
      head: new THREE.MeshStandardMaterial({ color: '#fffbe8', emissive: '#fff2c4', emissiveIntensity: 0.7, roughness: 0.2 }),
      brake: new THREE.MeshStandardMaterial({ color: '#8d120d', emissive: '#ff2010', emissiveIntensity: 0.15, roughness: 0.3 }),
      reverse: new THREE.MeshStandardMaterial({ color: '#dcdcd8', emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.3 }),
    };

    this.#buildShell();
    this.#buildDetails();
    this.#buildLettering();
    this.#buildCabin();
    this.#buildWheels();
    this.setFirstPerson(false);
  }

  #mesh(geometry, material, { shadow = true, parent = this.body } = {}) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = shadow;
    mesh.receiveShadow = shadow;
    parent.add(mesh);
    return mesh;
  }

  #buildShell() {
    for (const side of [-1, 1]) {
      this.#mesh(sidePanel(side), new THREE.MeshStandardMaterial({ map: liveryTexture(side), roughness: 0.32, metalness: 0.15 }));
    }

    const lowerNose = part(nose(BELT - 0.05 - SKIRT), null, [0, SKIRT, FRONT]);
    const header = part(nose(0.6, 0.36), null, [0, WINDOW_TOP, FRONT]);
    const lowerTail = part(nose(BELT - SKIRT + 0.1, 0.22), null, [0, SKIRT, REAR], [0, Math.PI, 0]);
    const upperTail = part(nose(3.1 - 1.6, 0.17), null, [0, 1.6, REAR], [0, Math.PI, 0]);
    const parts = [lowerNose, header, lowerTail, upperTail, part(roof(), null)];
    for (const side of [-1, 1]) {
      const x = side * (W - 0.03);
      for (const z of [-3.7, -2.25, -0.8, 0.65, 2.1, 3.55]) parts.push(part(box(0.07, WINDOW_TOP - BELT, 0.1), null, [x, 2, z]));
      parts.push(part(box(0.07, WINDOW_TOP - BELT, 0.34), null, [x, 2, REAR - 0.17]));
      parts.push(part(box(0.09, WINDOW_TOP - BELT, 0.1), null, [side * (W - 0.05), 2, FRONT + 0.03]));
    }
    this.#mesh(merge(parts), this.materials.paint);

    // Side glazing and the wrap-around windscreen.
    const glass = [];
    for (const side of [-1, 1]) glass.push(part(box(0.02, WINDOW_TOP - BELT, REAR - FRONT - 0.3), null, [side * (W - 0.05), 2, 0]));
    this.glass = this.#mesh(merge(glass), this.materials.glass, { shadow: false });
    this.windscreen = this.#mesh(
      part(nose(WINDOW_TOP - BELT + 0.05, 0.38), null, [0, BELT - 0.05, FRONT]),
      this.materials.glass,
      { shadow: false },
    );
  }

  #buildDetails() {
    const black = '#17191b';
    const rubber = '#26292c';
    const chrome = '#c4c9cb';
    const noseZ = FRONT - 0.42;
    const parts = [
      part(nose(0.28, 0.5), rubber, [0, 0.36, FRONT]),
      part(nose(0.26, 0.32), rubber, [0, 0.38, REAR], [0, Math.PI, 0]),
      // Chassis and floor.
      part(box(2.1, 0.3, 9.4), '#222426', [0, 0.55, 0]),
      part(box(W * 2 - 0.12, 0.06, REAR - FRONT), '#5b5d5e', [0, 0.92, 0]),
      // Windscreen divider and wipers.
      part(box(0.05, WINDOW_TOP - BELT, 0.05), black, [0, 2, noseZ]),
      part(box(0.75, 0.025, 0.025), black, [0.5, 1.62, noseZ - 0.03], [0, 0.03, 0.22]),
      part(box(0.75, 0.025, 0.025), black, [-0.5, 1.62, noseZ - 0.03], [0, -0.03, 0.22]),
      // Rear window, exhaust and rear ladder.
      part(box(1.8, 0.72, 0.04), '#101d23', [0, 2.12, REAR + 0.18]),
      part(cylinder(0.05, 0.05, 0.4, 8), '#5b5d5e', [-0.8, 0.36, REAR + 0.1], [HALF_PI, 0, 0]),
      // Roof vents and air-conditioning pod.
      part(box(1.5, 0.2, 2.4), '#e8e6df', [0, 3.22, 1.4]),
      part(box(1.2, 0.05, 1.9), '#8f9698', [0, 3.34, 1.4]),
      part(box(0.7, 0.1, 0.7), '#e8e6df', [0, 3.2, -1.8]),
      // Grille.
      part(box(1.15, 0.34, 0.05), black, [0, 0.86, noseZ]),
    ];
    for (let i = 0; i < 4; i++) parts.push(part(box(1.1, 0.025, 0.03), chrome, [0, 0.74 + i * 0.08, noseZ - 0.035]));

    for (const side of [-1, 1]) {
      parts.push(part(box(0.52, 0.3, 0.1), black, [side * 0.86, 0.88, FRONT - 0.34]));
      parts.push(part(box(0.16, 0.12, 0.06), '#ef8a1a', [side * 1.08, 1.12, FRONT - 0.27]));
      parts.push(part(box(0.16, 0.14, 0.05), '#ef8a1a', [side * 1.02, 1.24, REAR + 0.2]));
      // Window rails and drip rail.
      parts.push(part(box(0.03, 0.035, 9.3), black, [side * (W - 0.02), 2.12, 0.1]));
      parts.push(part(box(0.05, 0.05, 9.8), black, [side * W, WINDOW_TOP + 0.01, 0]));
      parts.push(part(box(0.04, 0.04, 9.8), chrome, [side * W, BELT, 0]));
      // Mirrors on long arms, as on every highway bus here.
      parts.push(part(box(0.5, 0.04, 0.04), black, [side * 1.42, 2.5, FRONT - 0.18], [0, side * 0.35, 0]));
      parts.push(part(box(0.24, 0.42, 0.1), black, [side * 1.62, 2.25, FRONT - 0.26]));
      parts.push(part(box(0.2, 0.36, 0.02), '#9fb6bf', [side * 1.62, 2.25, FRONT - 0.2]));
      for (const axle of [-BUS.frontAxle, BUS.rearAxle]) {
        const arch = new THREE.TorusGeometry(BUS.wheelRadius + 0.12, 0.035, 6, 18, Math.PI);
        parts.push(part(arch, rubber, [side * W, BUS.wheelRadius, axle], [0, HALF_PI, 0]));
      }
    }

    // Folding passenger door on the kerb side, ahead of the front wheel.
    const doorX = -W - 0.012;
    parts.push(part(box(0.03, 2.02, 0.98), black, [doorX, 1.5, -4.36]));
    for (const z of [-4.6, -4.12]) parts.push(part(box(0.03, 1.8, 0.4), '#4f6a75', [doorX - 0.012, 1.5, z]));
    parts.push(part(box(0.05, 0.6, 0.04), chrome, [doorX - 0.03, 1.5, -4.36]));
    this.#mesh(merge(parts), this.materials.trim);

    // Lamps.
    const lens = (x, y, z, radius) => part(cylinder(radius, radius, 0.05, 16), null, [x, y, z], [HALF_PI, 0, 0]);
    const bar = (x, y, w, h) => part(box(w, h, 0.05), null, [x, y, REAR + 0.21]);
    this.#mesh(merge([-1, 1].flatMap((s) => [lens(s * 0.99, 0.88, FRONT - 0.4, 0.105), lens(s * 0.74, 0.88, FRONT - 0.4, 0.105)])), this.materials.head, { shadow: false });
    this.#mesh(merge([bar(-1.02, 1, 0.16, 0.26), bar(1.02, 1, 0.16, 0.26), bar(0, 2.68, 0.5, 0.06)]), this.materials.brake, { shadow: false });
    this.#mesh(merge([bar(-1.02, 0.8, 0.16, 0.1), bar(1.02, 0.8, 0.16, 0.1)]), this.materials.reverse, { shadow: false });
  }

  #buildLettering() {
    const add = (board, x, y, z, rotation) => {
      board.position.set(x, y, z);
      board.rotation.y = rotation;
      this.body.add(board);
    };
    const ink = { color: '#0a3d29' };
    // Name boards above the windows on both sides.
    for (const side of [-1, 1]) {
      add(textBoard(6.4, 0.27, ['IUBAT UNIVERSITY  ·  আইইউবিএটি  ·  UTTARA, DHAKA'], ink), side * (W + 0.012), 2.68, 0.4, side * HALF_PI);
    }
    // Lit destination board, front and rear lettering, number plates.
    const led = { background: '#0b0d0b', color: '#ffb31a', glow: true };
    add(textBoard(1.9, 0.34, ['IUBAT UNIVERSITY'], led), 0, 2.79, FRONT - 0.385, Math.PI);
    add(textBoard(1.7, 0.22, ['IUBAT UNIVERSITY'], ink), 0, 1.25, FRONT - 0.475, Math.PI);
    add(textBoard(1.9, 0.3, ['IUBAT UNIVERSITY'], ink), 0, 1.44, REAR + 0.265, 0);
    const plate = { background: '#f3f3ee', color: '#111111', border: '#111111' };
    const number = ['ঢাকা মেট্রো-ঝ', '১১-১৯৯১'];
    add(textBoard(0.56, 0.26, number, plate), 0, 0.5, FRONT - 0.505, Math.PI);
    add(textBoard(0.56, 0.26, number, plate), 0, 0.96, REAR + 0.265, 0);
  }

  #buildCabin() {
    const dark = '#2b2f33';
    const parts = [
      ...seats(),
      // Dashboard and instrument binnacle.
      part(box(2.3, 0.5, 0.5), dark, [0, 1.24, -4.72]),
      part(box(2.3, 0.05, 0.62), '#3b4146', [0, 1.5, -4.74]),
      part(box(0.66, 0.24, 0.16), '#1b1e21', [0.6, 1.6, -4.58], [-0.3, 0, 0]),
      // Driver's seat, partition and grab rails.
      part(box(0.5, 0.14, 0.5), '#22333c', [0.6, 1.3, -3.4]),
      part(box(0.5, 0.8, 0.1), '#22333c', [0.6, 1.7, -3.12], [0.1, 0, 0]),
      part(box(1, 0.5, 0.04), '#c9b27a', [0.72, 1.2, -2.98]),
      part(cylinder(0.02, 0.02, 7.6, 6), '#d8b23a', [0.24, 2.72, 0.8], [HALF_PI, 0, 0]),
      part(cylinder(0.02, 0.02, 7.6, 6), '#d8b23a', [-0.24, 2.72, 0.8], [HALF_PI, 0, 0]),
      part(cylinder(0.02, 0.02, 1.8, 6), '#d8b23a', [-0.3, 1.84, -3.3]),
      // Interior mirror and steering column.
      part(box(0.5, 0.13, 0.03), '#9fb6bf', [0, 2.42, -4.86]),
      part(cylinder(0.035, 0.035, 0.5, 8), dark, [0.6, 1.4, -4.4], [0.7, 0, 0]),
    ];
    this.#mesh(merge(parts), this.materials.trim, { shadow: false });
    this.driver = this.#mesh(driver(), this.materials.trim, { shadow: false });

    // Steering wheel turns with the input.
    const spokes = [part(new THREE.TorusGeometry(0.25, 0.02, 8, 28), '#121416'), part(cylinder(0.06, 0.06, 0.04, 12), '#121416', [0, 0, 0], [HALF_PI, 0, 0])];
    for (const a of [0, 2.1, -2.1]) spokes.push(part(box(0.03, 0.24, 0.015), '#3b4146', [Math.sin(a) * 0.12, -Math.cos(a) * 0.12, 0], [0, 0, a]));
    const column = new THREE.Group();
    column.position.set(0.6, 1.62, -4.24);
    column.rotation.x = -0.75;
    this.steeringWheel = this.#mesh(merge(spokes), this.materials.trim, { shadow: false, parent: column });
    this.body.add(column);

    // Working speed needle on the dash.
    const dial = makeCanvas(256, 256, (ctx) => {
      ctx.fillStyle = '#0d1012';
      ctx.fillRect(0, 0, 256, 256);
      ctx.translate(128, 128);
      ctx.strokeStyle = '#f6f1e1';
      ctx.fillStyle = '#f6f1e1';
      ctx.lineWidth = 6;
      for (let kmh = 0; kmh <= 100; kmh += 10) {
        const a = (-120 + kmh * 2.4) * (Math.PI / 180);
        ctx.beginPath();
        ctx.moveTo(Math.sin(a) * 100, -Math.cos(a) * 100);
        ctx.lineTo(Math.sin(a) * 118, -Math.cos(a) * 118);
        ctx.stroke();
        if (kmh % 20 === 0) fitText(ctx, String(kmh), Math.sin(a) * 78, -Math.cos(a) * 78, 40, 30);
      }
    });
    const gauge = new THREE.Group();
    gauge.position.set(0.6, 1.615, -4.49);
    gauge.rotation.x = -0.3;
    gauge.add(new THREE.Mesh(new THREE.CircleGeometry(0.1, 28), new THREE.MeshBasicMaterial({ map: toTexture(dial) })));
    const needle = new THREE.PlaneGeometry(0.007, 0.08);
    needle.translate(0, 0.034, 0.004);
    this.needle = new THREE.Mesh(needle, new THREE.MeshBasicMaterial({ color: '#ff4a2a' }));
    gauge.add(this.needle);
    this.body.add(gauge);
  }

  #buildWheels() {
    this.wheels = [];
    const single = wheelGeometry(false);
    const dual = wheelGeometry(true);
    for (const side of [-1, 1]) {
      for (const front of [true, false]) {
        const pivot = new THREE.Group();
        const inset = front ? 0.18 : 0.3;
        pivot.position.set(side * (W - inset), BUS.wheelRadius, front ? -BUS.frontAxle : BUS.rearAxle);
        const wheel = this.#mesh(front ? single : dual, this.materials.trim, { parent: pivot });
        this.root.add(pivot);
        this.wheels.push({ pivot, wheel, front });
      }
    }
  }

  /** Hides what would block the driver's eyes. */
  setFirstPerson(active) {
    this.driver.visible = !active;
    this.windscreen.visible = !active;
    this.materials.glass.opacity = active ? 0.2 : 0.52;
  }

  /** Copies the physics state onto the model. */
  update(state) {
    this.root.position.set(state.x, state.height, state.z);
    this.root.rotation.y = state.heading;
    this.body.rotation.x = state.pitch;
    this.body.rotation.z = state.roll;
    this.body.position.y = state.bounce;
    for (const { pivot, wheel, front } of this.wheels) {
      wheel.rotation.x = -state.wheelSpin;
      if (front) pivot.rotation.y = state.steer;
    }
    this.steeringWheel.rotation.z = state.steer * 5;
    this.needle.rotation.z = ((120 - Math.min(100, Math.abs(state.speed) * 3.6) * 2.4) * Math.PI) / 180;
    this.materials.brake.emissiveIntensity = state.braking ? 2.4 : 0.15;
    this.materials.reverse.emissiveIntensity = state.gear === 'R' ? 1.6 : 0;
  }
}
