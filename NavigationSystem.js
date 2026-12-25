import { DESTINATION } from '../config.js';

const INTERVAL = 0.15;

/**
 * Follows the bus along the shortest route and announces arrival.
 * It is also the pattern for later systems: init / update / reset.
 */
export class NavigationSystem {
  init({ network, events, bus }) {
    this.network = network;
    this.events = events;
    this.bus = bus;
    this.reset();
  }

  reset() {
    this.timer = 0;
    this.arrived = false;
    this.guidance = this.#plan();
  }

  update(dt) {
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = INTERVAL;
      this.guidance = this.#plan();
      this.events.emit('nav:update', this.guidance);
    }
    const gap = Math.hypot(this.bus.x - DESTINATION.x, this.bus.z - DESTINATION.z);
    if (!this.arrived && gap < DESTINATION.radius) {
      if (Math.abs(this.bus.speed) < DESTINATION.stopSpeed) {
        this.arrived = true;
        this.events.emit('nav:arrived');
      }
    }
  }

  #plan() {
    const { bus } = this;
    const { points, length, road } = this.network.route(bus.x, bus.z, bus.heading);

    // Directions of each leg, ignoring the zero-length ones at corners.
    const legs = [];
    for (let i = 1; i < points.length; i++) {
      const dx = points[i].x - points[i - 1].x;
      const dz = points[i].z - points[i - 1].z;
      const size = Math.hypot(dx, dz);
      if (size > 0.5) legs.push({ dx: dx / size, dz: dz / size, size });
    }

    let turn = 'arrive';
    let distance = length;
    let run = 0;
    const facing = { dx: -Math.sin(bus.heading), dz: -Math.cos(bus.heading) };
    const alignment = () => facing.dx * legs[0].dx + facing.dz * legs[0].dz;
    // Inside a junction the nearest road can be the one being crossed. Skip that
    // short sideways or backward leg, or it would show as a false turn.
    if (legs.length > 1 && legs[0].size <= 14 && alignment() < 0.5) legs.shift();
    if (legs.length > 0 && alignment() < -0.6) {
      turn = 'uturn';
      distance = 0;
    } else {
      for (let i = 0; i < legs.length - 1; i++) {
        run += legs[i].size;
        const cross = legs[i].dx * legs[i + 1].dz - legs[i].dz * legs[i + 1].dx;
        if (Math.abs(cross) < 0.5) continue;
        // +X east and +Z south, so a positive cross product is a right turn.
        turn = cross > 0 ? 'right' : 'left';
        distance = run;
        break;
      }
    }
    return { points, remaining: length, road: road.name, turn, distance };
  }
}
