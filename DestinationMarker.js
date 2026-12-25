import * as THREE from 'three';
import { DESTINATION } from '../config.js';

/** Soft column of light and a pulsing ring over the arrival bay. */
export class DestinationMarker {
  constructor(scene) {
    const material = (opacity) =>
      new THREE.MeshBasicMaterial({ color: '#ffd21f', transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false });
    this.group = new THREE.Group();
    this.group.position.set(DESTINATION.x, 0.1, DESTINATION.z);
    const column = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 9, 32, 1, true), material(0.13));
    column.position.y = 4.5;
    this.ring = new THREE.Mesh(new THREE.RingGeometry(5.6, 6.2, 40), material(0.75));
    this.ring.rotation.x = -Math.PI / 2;
    this.group.add(column, this.ring);
    scene.add(this.group);
  }

  update(time) {
    this.ring.scale.setScalar(1 + Math.sin(time * 3) * 0.06);
  }
}
