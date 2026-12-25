import * as THREE from 'three';
import { box, cylinder, merge, part } from './mergeParts.js';

const blob = (radius) => new THREE.IcosahedronGeometry(radius, 1);
const QUARTER = Math.PI / 2;

function tree() {
  return merge([
    part(cylinder(0.13, 0.22, 3.8, 6), '#6b4d35', [0, 1.9, 0]),
    part(blob(1.9), '#4d7434', [0, 4.9, 0]),
    part(blob(1.35), '#5f8a3f', [1.1, 5.5, 0.5]),
    part(blob(1.25), '#456a30', [-0.9, 5.7, -0.7]),
  ]);
}

function palm() {
  const parts = [part(cylinder(0.14, 0.24, 7, 6), '#8a7558', [0, 3.5, 0])];
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const leaf = part(box(0.42, 0.05, 2.7), i % 2 ? '#5b8a3a' : '#4a7731', [0, 0, 1.25]);
    leaf.applyMatrix4(new THREE.Matrix4().makeRotationX(0.42));
    leaf.applyMatrix4(new THREE.Matrix4().makeRotationY(angle));
    leaf.translate(0, 7, 0);
    parts.push(leaf);
  }
  return merge(parts);
}

/** Street lamp. Arms reach along local ±X. */
function lamp(sides) {
  const parts = [part(cylinder(0.07, 0.13, 8.4, 6), '#7f8a8c', [0, 4.2, 0]), part(cylinder(0.24, 0.28, 0.5, 6), '#5e6668', [0, 0.25, 0])];
  for (const side of sides) {
    parts.push(part(box(2.3, 0.09, 0.09), '#7f8a8c', [side * 1.1, 8.45, 0], [0, 0, side * 0.1]));
    parts.push(part(box(0.9, 0.12, 0.32), '#5e6668', [side * 2.4, 8.56, 0]));
    parts.push(part(box(0.7, 0.04, 0.24), '#fff3c9', [side * 2.4, 8.48, 0]));
  }
  return merge(parts);
}

function powerPole() {
  return merge([
    part(cylinder(0.12, 0.2, 9.4, 6), '#a7a296', [0, 4.7, 0]),
    part(box(1.8, 0.1, 0.12), '#6f6a60', [0, 8.9, 0]),
    part(box(1.4, 0.1, 0.12), '#6f6a60', [0, 8.1, 0]),
    part(cylinder(0.32, 0.32, 0.9, 8), '#6d7a7c', [0.45, 7.2, 0]),
  ]);
}

function tank() {
  return merge([
    part(cylinder(0.55, 0.55, 1.3, 10), '#1f2226', [0, 0.65, 0]),
    part(cylinder(0.2, 0.55, 0.25, 10), '#2b2f34', [0, 1.42, 0]),
  ]);
}

const wheel = (radius, width, position) => part(cylinder(radius, radius, width, 12), '#1d1d1f', position, [0, 0, QUARTER]);

/** Green CNG auto-rickshaw, facing -Z. */
function cng() {
  const green = '#1c7a43';
  return merge([
    part(box(1.25, 0.55, 1.5), green, [0, 0.68, 0.45]),
    part(box(0.95, 0.75, 0.55), green, [0, 0.75, -0.75]),
    part(box(1.28, 0.12, 2), '#17683a', [0, 1.66, 0.12]),
    part(box(1.22, 0.62, 0.06), green, [0, 1.3, 1.15]),
    part(box(1, 0.5, 0.05), '#33454d', [0, 1.36, -0.92], [0.22, 0, 0]),
    part(box(0.06, 0.7, 0.06), '#d8b23a', [0.58, 1.3, -0.2]),
    part(box(0.06, 0.7, 0.06), '#d8b23a', [-0.58, 1.3, -0.2]),
    part(box(1.1, 0.28, 0.5), '#2a2a2a', [0, 1.02, 0.6]),
    part(cylinder(0.1, 0.1, 0.06, 10), '#fff6d8', [0, 0.95, -1.05], [QUARTER, 0, 0]),
    wheel(0.24, 0.12, [0, 0.24, -0.95]),
    wheel(0.24, 0.12, [0.56, 0.24, 0.7]),
    wheel(0.24, 0.12, [-0.56, 0.24, 0.7]),
  ]);
}

/** Saloon car, facing -Z. White body so the instance colour can tint it. */
function car() {
  const parts = [
    part(box(1.7, 0.55, 4.1), '#ffffff', [0, 0.62, 0]),
    part(box(1.5, 0.52, 2.1), '#2c3a42', [0, 1.12, 0.25]),
    part(box(1.46, 0.08, 1.8), '#ffffff', [0, 1.41, 0.25]),
    part(box(1.4, 0.14, 0.05), '#fff6d8', [0, 0.7, -2.06]),
    part(box(1.4, 0.14, 0.05), '#a11f1a', [0, 0.72, 2.06]),
  ];
  for (const x of [-0.78, 0.78]) for (const z of [-1.3, 1.3]) parts.push(wheel(0.32, 0.2, [x, 0.32, z]));
  return merge(parts);
}

/** Cycle rickshaw with a painted hood, facing -Z. */
function rickshaw() {
  const rim = () => new THREE.TorusGeometry(0.33, 0.035, 5, 14);
  const parts = [
    part(box(0.95, 0.1, 0.8), '#c5281f', [0, 0.72, 0.65]),
    part(box(0.95, 0.5, 0.1), '#1b6fa3', [0, 1.02, 1.05]),
    part(box(0.9, 0.14, 0.5), '#e7b13a', [0, 0.84, 0.72]),
    part(box(1.02, 0.06, 0.62), '#c5281f', [0, 1.78, 0.78]),
    part(box(1.02, 0.7, 0.06), '#0b6b47', [0, 1.5, 1.12], [-0.12, 0, 0]),
    part(box(0.05, 0.05, 1.7), '#26335c', [0, 0.62, -0.35], [-0.12, 0, 0]),
    part(box(0.05, 0.55, 0.05), '#26335c', [0, 0.72, -1.1]),
    part(box(0.55, 0.04, 0.04), '#c9c9c9', [0, 1.02, -1.08]),
    part(box(0.2, 0.08, 0.3), '#2a2a2a', [0, 0.98, -0.35]),
  ];
  for (const [x, z] of [[0, -1.15], [0.5, 0.75], [-0.5, 0.75]]) parts.push(part(rim(), '#1d1d1f', [x, 0.36, z], [0, QUARTER, 0]));
  return merge(parts);
}

/** Roadside tea stall ("tong"), open towards -Z. */
function teaStall() {
  return merge([
    part(box(2.2, 0.9, 1.1), '#6d4a2e', [0, 0.6, 0]),
    part(box(2.2, 1.3, 0.08), '#3f7fa8', [0, 1.6, 0.55]),
    part(box(2.7, 0.06, 2), '#c8743a', [0, 2.35, -0.25], [0.1, 0, 0]),
    part(box(0.07, 2.2, 0.07), '#4a3626', [-1.1, 1.15, -1]),
    part(box(0.07, 2.2, 0.07), '#4a3626', [1.1, 1.15, -1]),
    part(box(2, 0.08, 0.32), '#8a6a4a', [0, 0.45, -1.35]),
    part(cylinder(0.14, 0.18, 0.3, 8), '#c9c9c9', [-0.5, 1.2, 0]),
    part(cylinder(0.08, 0.08, 0.28, 8), '#d8a136', [0.4, 1.19, 0.1]),
    part(cylinder(0.08, 0.08, 0.28, 8), '#c8443a', [0.65, 1.19, 0.1]),
  ]);
}

/** Bus shelter, open towards +X. */
function shelter() {
  const parts = [
    part(box(2.2, 0.14, 7), '#0b6b47', [0, 2.75, 0]),
    part(box(0.08, 1.7, 6.6), '#9db8bd', [-0.95, 1.55, 0]),
    part(box(0.45, 0.08, 5.4), '#c9b27a', [-0.55, 0.55, 0]),
    part(box(0.35, 0.45, 0.1), '#5e6668', [-0.55, 0.3, -2.2]),
    part(box(0.35, 0.45, 0.1), '#5e6668', [-0.55, 0.3, 2.2]),
  ];
  for (const z of [-3.2, 0, 3.2]) parts.push(part(cylinder(0.06, 0.06, 2.7, 6), '#5e6668', [-0.95, 1.4, z]));
  return merge(parts);
}

export function createPropGeometries() {
  return {
    tree: tree(),
    palm: palm(),
    lamp: lamp([1]),
    lampDouble: lamp([1, -1]),
    powerPole: powerPole(),
    tank: tank(),
    cng: cng(),
    car: car(),
    rickshaw: rickshaw(),
    teaStall: teaStall(),
    shelter: shelter(),
  };
}
