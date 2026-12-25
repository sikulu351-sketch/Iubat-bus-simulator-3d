import * as THREE from 'three';
import { CAMERA } from '../config.js';

const LOOK_RETURN_DELAY = 1.6;

/** Third-person chase, first-person cab and the slow orbit behind the menus. */
export class CameraRig {
  constructor(camera, canvas, collision) {
    this.camera = camera;
    this.collision = collision;
    this.mode = 'third';
    this.orbiting = true;
    this.heading = 0;
    this.pull = 1;
    this.lookYaw = 0;
    this.lookPitch = 0;
    this.idle = 0;
    this.dragging = null;
    this.target = new THREE.Vector3();
    this.euler = new THREE.Euler(0, 0, 0, 'YXZ');
    this.#bindLook(canvas);
  }

  /** Drag anywhere on the view to look around. It recentres by itself. */
  #bindLook(canvas) {
    let last = null;
    canvas.addEventListener('pointerdown', (event) => {
      this.dragging = event.pointerId;
      last = { x: event.clientX, y: event.clientY };
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', (event) => {
      if (event.pointerId !== this.dragging) return;
      this.lookYaw -= (event.clientX - last.x) * 0.006;
      this.lookPitch -= (event.clientY - last.y) * 0.004;
      this.lookPitch = Math.max(-0.5, Math.min(0.5, this.lookPitch));
      last = { x: event.clientX, y: event.clientY };
      this.idle = 0;
    });
    const stop = (event) => {
      if (event.pointerId === this.dragging) this.dragging = null;
    };
    canvas.addEventListener('pointerup', stop);
    canvas.addEventListener('pointercancel', stop);
  }

  toggle() {
    this.mode = this.mode === 'third' ? 'first' : 'third';
    this.lookYaw = this.lookPitch = 0;
    return this.mode;
  }

  /** Jump straight behind the bus, for starts and resets. */
  snap(bus) {
    this.heading = bus.heading;
    this.lookYaw = this.lookPitch = 0;
    this.pull = 1;
  }

  update(dt, bus, model, time) {
    if (this.orbiting) return this.#orbit(bus, time);

    this.idle += dt;
    if (this.dragging === null && this.idle > LOOK_RETURN_DELAY) {
      const keep = Math.exp(-3.5 * dt);
      this.lookYaw = Math.atan2(Math.sin(this.lookYaw), Math.cos(this.lookYaw)) * keep;
      this.lookPitch *= keep;
    }
    if (this.mode === 'first') this.#first(bus, model);
    else this.#third(dt, bus);
  }

  #setFov(fov) {
    // Keep a sensible horizontal view when a phone is held upright.
    const wanted = this.camera.aspect < 1 ? Math.min(88, fov * 1.22) : fov;
    if (Math.abs(this.camera.fov - wanted) < 0.05) return;
    this.camera.fov = wanted;
    this.camera.updateProjectionMatrix();
  }

  #orbit(bus, time) {
    // Starts at the kerb side looking past the bus towards the terminal.
    const angle = Math.PI * 1.22 + Math.sin(time * 0.09) * 0.55;
    this.camera.position.set(bus.x + Math.sin(angle) * 13, 2.7, bus.z + Math.cos(angle) * 13);
    // Leave room for the menu: beside the bus on wide screens, below it on tall ones.
    const aside = this.camera.aspect > 1 ? 3.4 : 0;
    const y = this.camera.aspect > 1 ? 2.9 : 0.6;
    this.camera.lookAt(bus.x - Math.cos(angle) * aside, y, bus.z + Math.sin(angle) * aside);
    this.#setFov(52);
  }

  #first(bus, model) {
    const { x, y, z, pitch, fov } = CAMERA.firstPerson;
    model.root.updateMatrixWorld(true);
    this.camera.position.set(x, y, z).applyMatrix4(model.body.matrixWorld);
    this.euler.set(pitch + this.lookPitch + bus.pitch, bus.heading + this.lookYaw + bus.steer * 0.12, bus.roll);
    this.camera.quaternion.setFromEuler(this.euler);
    this.#setFov(fov);
  }

  #third(dt, bus) {
    const { distance, height, lookHeight, fov } = CAMERA.thirdPerson;
    const drift = Math.atan2(Math.sin(bus.heading - this.heading), Math.cos(bus.heading - this.heading));
    this.heading += drift * (1 - Math.exp(-3.2 * dt));

    const yaw = this.heading + this.lookYaw;
    const dx = Math.sin(yaw);
    const dz = Math.cos(yaw);
    const y = Math.max(1.2, height - this.lookPitch * 8);

    // Pull in when a building would come between the camera and the bus.
    let clear = 1;
    for (let t = 0.5; t <= 1.001; t += 0.1) {
      if (this.collision.blocks(bus.x + dx * distance * t, y, bus.z + dz * distance * t)) {
        clear = Math.max(0.45, t - 0.1);
        break;
      }
    }
    this.pull += (clear - this.pull) * (1 - Math.exp(-(clear < this.pull ? 14 : 2.5) * dt));

    const reach = distance * this.pull;
    this.camera.position.set(bus.x + dx * reach, y, bus.z + dz * reach);
    this.target.set(bus.x - dx * 3.5, lookHeight, bus.z - dz * 3.5);
    this.camera.lookAt(this.target);
    this.#setFov(fov + Math.min(9, Math.abs(bus.speed) * 0.4));
  }
}
