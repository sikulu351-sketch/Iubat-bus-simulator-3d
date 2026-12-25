import * as THREE from 'three';
import { BUS_STOPS } from '../world/cityData.js';

const CAPACITY = 36;
const FARE = 20;
const STOP_RADIUS = 22;
const STOP_SPEED = 0.7;
const BOARD_TIME = 1.15;

function makePassenger(index) {
  const group = new THREE.Group();
  const skin = ['#8d5a3c', '#b87952', '#70452f', '#c18a65'][index % 4];
  const shirt = ['#2563a6', '#a83232', '#27734e', '#d28a22', '#6c4b91'][index % 5];
  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.16, 0.48, 3, 7),
    new THREE.MeshStandardMaterial({ color: shirt, roughness: 0.9 }),
  );
  body.position.y = 0.72;
  body.castShadow = true;
  group.add(body);
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 10, 8),
    new THREE.MeshStandardMaterial({ color: skin, roughness: 0.95 }),
  );
  head.position.y = 1.12;
  head.castShadow = true;
  group.add(head);
  const legs = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.42, 0.16),
    new THREE.MeshStandardMaterial({ color: '#263442', roughness: 1 }),
  );
  legs.position.y = 0.22;
  group.add(legs);
  group.userData.legs = legs;
  return group;
}

/**
 * Lightweight procedural passenger flow. Stops are gameplay markers on the
 * stylised map; this does not claim to represent verified official bus stops.
 */
export class PassengerSystem {
  init(game) {
    this.game = game;
    this.scene = game.scene;
    this.events = game.events;
    this.stopIndex = -1;
    this.stops = BUS_STOPS;
    this.waiting = [];
    this.moving = [];
    this.riders = [];
    this.totalBoarded = 0;
    this.totalDropped = 0;
    this.earnings = 0;
    this.activeStop = null;
    this.cooldown = 0;
    this.lastToastStop = null;
    this.completedStops = new Set();
    this.spawnedStops = new Set();
    this.#createHud();
    this.reset();
  }

  reset() {
    for (const p of [...this.waiting, ...this.moving]) this.scene.remove(p.mesh);
    this.waiting = [];
    this.moving = [];
    for (const p of this.riders) if (p.mesh) this.scene.remove(p.mesh);
    this.riders = [];
    this.totalBoarded = 0;
    this.totalDropped = 0;
    this.earnings = 0;
    this.stopIndex = -1;
    this.activeStop = null;
    this.cooldown = 0;
    this.completedStops.clear();
    this.spawnedStops.clear();
    this.readyStops = new Set();
    this.#updateHud();
  }

  #createHud() {
    if (document.getElementById('passenger-hud')) return;
    const panel = document.createElement('section');
    panel.id = 'passenger-hud';
    panel.innerHTML = '<b>PASSENGERS</b><span id="passenger-count">0 / 36</span><span id="passenger-stop">Next stop: Airport</span><span id="passenger-fare">Fare: ৳0</span>';
    document.getElementById('hud').append(panel);
  }

  #spawnAtStop(stop, count) {
    const heading = stop.heading ?? 0;
    const side = new THREE.Vector3(-1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), heading);
    const forward = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), heading);
    for (let i = 0; i < count; i++) {
      const mesh = makePassenger(i + this.totalBoarded + this.totalDropped);
      const row = Math.floor(i / 3);
      const col = i % 3;
      mesh.position.set(
        stop.x + side.x * (5.5 + row * 1.1) + forward.x * ((col - 1) * 1.1),
        0,
        stop.z + side.z * (5.5 + row * 1.1) + forward.z * ((col - 1) * 1.1),
      );
      this.scene.add(mesh);
      this.waiting.push({ mesh, destination: Math.min(this.stops.length - 1, this.stopIndex + 1 + (i % 2)), stop });
    }
  }

  #nearStop() {
    const bus = this.game.bus;
    let best = null;
    let distance = Infinity;
    for (let i = 0; i < this.stops.length; i++) {
      const stop = this.stops[i];
      const d = Math.hypot(bus.x - stop.x, bus.z - stop.z);
      if (d < distance) { best = { stop, index: i, distance: d }; distance = d; }
    }
    return best && distance < STOP_RADIUS ? best : null;
  }

  #beginStop(found) {
    if (this.completedStops.has(found.index)) return;
    if (this.activeStop?.index === found.index) return;
    if (this.activeStop) return;
    this.activeStop = found;
    this.stopIndex = Math.max(this.stopIndex, found.index);
    if (this.stopIndex < this.stops.length - 1 && !this.spawnedStops.has(found.index)) {
      const count = Math.min(6, Math.max(2, 3 + (found.index % 4)));
      this.spawnedStops.add(found.index);
      this.#spawnAtStop(found.stop, count);
    }
    this.events.emit('passenger:stop', found.stop);
    this.game.hud.toast(`${found.stop.name}: Stop the bus to board passengers`, 3);
  }

  update(dt) {
    const bus = this.game.bus;
    this.cooldown = Math.max(0, this.cooldown - dt);
    const found = this.#nearStop();
    if (found && Math.abs(bus.speed) < STOP_SPEED && !this.completedStops.has(found.index)) this.#beginStop(found);
    if ((!found || this.completedStops.has(found.index)) && this.activeStop) this.activeStop = null;

    if (this.activeStop && Math.abs(bus.speed) < STOP_SPEED) {
      const stop = this.activeStop.stop;
      // Drop off riders whose assigned destination has been reached.
      const leaving = this.riders.filter(p => p.destination <= this.activeStop.index);
      for (const p of leaving) {
        this.scene.remove(p.mesh);
        this.riders.splice(this.riders.indexOf(p), 1);
        this.totalDropped++;
      }
      if (this.waiting.length && this.riders.length < CAPACITY && this.cooldown <= 0) {
        const p = this.waiting.shift();
        p.from = p.mesh.position.clone();
        // Kerb-side entrance, relative to the bus's current position.
        p.to = new THREE.Vector3(bus.x - 1.45, 0, bus.z + 3.8);
        p.elapsed = 0;
        p.duration = BOARD_TIME;
        this.moving.push(p);
        this.cooldown = 0.22;
      }
      if (!this.waiting.length && !this.moving.length && !this.readyStops.has(this.activeStop.index)) {
        this.readyStops.add(this.activeStop.index);
        this.completedStops.add(this.activeStop.index);
        this.events.emit('passenger:ready', stop);
        this.game.hud.toast(`${stop.name}: Boarding complete`, 2);
      }
    }

    for (const p of [...this.moving]) {
      p.elapsed += dt;
      const t = Math.min(1, p.elapsed / p.duration);
      p.mesh.position.lerpVectors(p.from, p.to, t);
      p.mesh.position.y = Math.sin(t * Math.PI) * 0.12;
      p.mesh.userData.legs.rotation.x = Math.sin(p.elapsed * 9) * 0.25;
      if (t >= 1) {
        this.scene.remove(p.mesh);
        this.moving.splice(this.moving.indexOf(p), 1);
        if (this.riders.length < CAPACITY) {
          this.riders.push({ destination: p.destination });
          this.totalBoarded++;
          this.earnings += FARE;
        }
      }
    }
    this.#updateHud();
  }

  #updateHud() {
    const count = this.riders.length;
    const countEl = document.getElementById('passenger-count');
    const stopEl = document.getElementById('passenger-stop');
    const fareEl = document.getElementById('passenger-fare');
    const nextStop = this.stops.find((stop, index) => !this.completedStops.has(index));
    if (countEl) countEl.textContent = `${count} / ${CAPACITY}`;
    if (stopEl) {
      const label = this.activeStop ? `${this.activeStop.stop.name}: boarding` : (nextStop ? `Next: ${nextStop.name}` : 'All stops completed');
      stopEl.textContent = `${label} · Waiting ${this.waiting.length}`;
    }
    if (fareEl) fareEl.textContent = `Fare: ৳${this.earnings}`;
  }

  get summary() {
    return { onboard: this.riders.length, boarded: this.totalBoarded, dropped: this.totalDropped, earnings: this.earnings };
  }
}
