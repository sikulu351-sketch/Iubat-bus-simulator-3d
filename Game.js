import * as THREE from 'three';
import { DESTINATION, DEVICE, QUALITY } from '../config.js';
import { EventBus } from './EventBus.js';
import { AdaptiveQuality } from './AdaptiveQuality.js';
import { RoadNetwork, roadHeading, roadPoint, leftSide } from '../world/RoadNetwork.js';
import { CollisionWorld } from '../world/CollisionWorld.js';
import { buildCity } from '../world/City.js';
import { Sky } from '../world/Sky.js';
import { DestinationMarker } from '../world/DestinationMarker.js';
import { BusModel } from '../vehicle/BusModel.js';
import { BusPhysics } from '../vehicle/BusPhysics.js';
import { Input } from '../input/Input.js';
import { CameraRig } from '../camera/CameraRig.js';
import { BusAudio } from '../audio/BusAudio.js';
import { NavigationSystem } from '../systems/NavigationSystem.js';
import { PassengerSystem } from '../systems/PassengerSystem.js';
import { Hud, formatDistance } from '../ui/Hud.js';

const STEP = 1 / 60;

/** Owns the loop and the game state. Features plug in through addSystem(). */
export class Game {
  constructor(canvas) {
    this.events = new EventBus();
    this.systems = [];
    this.time = 0;
    this.leftover = 0;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: QUALITY.antialias, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, QUALITY.pixelRatio));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(58, 1, 0.25, QUALITY.viewDistance);
    this.network = new RoadNetwork(DESTINATION);
    this.collision = new CollisionWorld();
    this.sky = new Sky(this.scene, this.renderer, QUALITY);
    buildCity(this);
    this.marker = new DestinationMarker(this.scene);

    this.bus = new BusPhysics(this);
    this.busModel = new BusModel();
    this.scene.add(this.busModel.root);

    this.input = new Input(this.events);
    this.cameraRig = new CameraRig(this.camera, canvas, this.collision);
    this.audio = new BusAudio();
    this.hud = new Hud(this.network, this.events);
    this.quality = new AdaptiveQuality(this.renderer, this.sky.sun);
    this.navigation = this.addSystem(new NavigationSystem());
    this.passengers = this.addSystem(new PassengerSystem());

    this.focus = new THREE.Vector3();
    this.#resetTrip();
    this.#bindEvents();
    this.#bindScreens();
    this.#resize();
    window.addEventListener('resize', () => this.#resize());
  }

  /**
   * Registers a feature. A system may define init(game), update(dt) and reset().
   * update runs at a fixed 60 Hz while the player is driving.
   */
  addSystem(system) {
    this.systems.push(system);
    system.init?.(this);
    return system;
  }

  start() {
    this.setState('menu');
    let previous = performance.now();
    this.renderer.setAnimationLoop((now) => {
      const dt = Math.min(0.1, Math.max(0, (now - previous) / 1000));
      previous = now;
      this.#frame(dt);
    });
  }

  setState(state) {
    this.state = state;
    document.body.dataset.state = state;
    this.input.setEnabled(state === 'driving');
    if (state === 'paused') this.audio.suspend();
    this.events.emit('game:state', state);
  }

  #frame(dt) {
    this.time += dt;
    const running = this.state !== 'paused';
    const controls = this.input.state;

    if (running) {
      this.leftover = Math.min(this.leftover + dt, STEP * 6);
      while (this.leftover >= STEP) {
        this.leftover -= STEP;
        this.bus.update(STEP, controls);
        if (this.state === 'driving') {
          this.trip.time += STEP;
          this.trip.topSpeed = Math.max(this.trip.topSpeed, this.bus.kmh);
          for (const system of this.systems) system.update?.(STEP);
        }
      }
      this.busModel.update(this.bus);
      this.audio.update(this.bus, controls.horn);
    }

    this.input.update(dt);
    this.cameraRig.update(running ? dt : 0, this.bus, this.busModel, this.time);
    this.hud.update(dt, this.bus, this.navigation.guidance);
    this.marker.update(this.time);
    this.sky.update(this.focus.set(this.bus.x, 0, this.bus.z), this.camera);
    this.renderer.render(this.scene, this.camera);
    this.quality.update(dt);
  }

  #resetTrip() {
    this.bus.reset();
    this.trip = { time: 0, topSpeed: 0, bumps: 0, lastBump: -10 };
    for (const system of this.systems) system.reset?.();
    this.cameraRig.snap(this.bus);
    this.busModel.update(this.bus);
  }

  /** Places the bus in the left lane of the nearest road, facing the route. */
  #recover() {
    const { edge, t } = this.network.nearest(this.bus.x, this.bus.z);
    const { road, a, b, length } = edge;
    // Stay clear of the junctions at either end.
    const margin = Math.min(length / 2, 22);
    const offset = Math.min(length - margin, Math.max(margin, t));
    const dir = length - offset + b.distance <= offset + a.distance ? 1 : -1;
    const along = (road.axis === 'x' ? a.x : a.z) + offset;
    const lane = leftSide(road, dir) * (road.median ? 7 : road.width / 4);
    const { travelled } = this.bus;
    this.bus.reset({ ...roadPoint(road, along, lane), heading: roadHeading(road, dir) });
    this.bus.travelled = travelled;
    this.cameraRig.snap(this.bus);
  }

  #drive() {
    this.audio.start();
    document.activeElement?.blur();
    this.cameraRig.orbiting = false;
    this.setState('driving');
  }

  #bindEvents() {
    const { events } = this;
    const whenDriving = (handler) => (payload) => this.state === 'driving' && handler(payload);

    events.on('action:gear', whenDriving(() => this.bus.toggleGear()));
    events.on('action:camera', whenDriving(() => {
      const mode = this.cameraRig.toggle();
      this.busModel.setFirstPerson(mode === 'first');
      document.getElementById('camera-button').textContent = mode === 'first' ? 'Outside view' : 'Cab view';
    }));
    events.on('action:mute', () => {
      this.audio.setMuted(!this.audio.muted);
      document.getElementById('mute-button').textContent = this.audio.muted ? 'Sound off' : 'Sound on';
    });
    events.on('action:pause', () => {
      if (this.state === 'driving') this.setState('paused');
      else if (this.state === 'paused') this.#drive();
    });

    events.on('bus:gear-denied', () => this.hud.toast('Stop the bus before changing gear'));
    events.on('bus:gear', (gear) => this.hud.toast(gear === 'R' ? 'Reverse' : 'Drive', 1));
    events.on('bus:collision', ({ impact }) => {
      if (this.trip.time - this.trip.lastBump < 0.7) return;
      this.trip.lastBump = this.trip.time;
      this.trip.bumps += 1;
      this.audio.collision(impact);
      if (DEVICE.touch) navigator.vibrate?.(Math.min(120, 30 + impact * 10));
    });

    events.on('nav:arrived', () => {
      const { time, topSpeed, bumps } = this.trip;
      const seconds = Math.round(time);
      const show = (id, text) => (document.getElementById(id).textContent = text);
      show('result-time', `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`);
      show('result-distance', formatDistance(this.bus.travelled));
      show('result-speed', `${Math.round(topSpeed)} km/h`);
      show('result-bumps', String(bumps));
      const passengerStats = this.passengers.summary;
      show('result-passengers', String(passengerStats.boarded));
      show('result-earnings', `৳${passengerStats.earnings}`);
      this.setState('arrived');
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'driving') this.setState('paused');
    });
  }

  #bindScreens() {
    const onClick = (id, handler) => document.getElementById(id).addEventListener('click', handler);
    const restart = () => {
      this.#resetTrip();
      this.#drive();
    };

    onClick('start-button', () => {
      if (DEVICE.touch) this.#enterFullscreen();
      this.cameraRig.snap(this.bus);
      this.#drive();
      this.hud.toast(DEVICE.touch ? 'Hold Accel to pull away' : 'Hold W to pull away', 4);
    });
    onClick('resume-button', () => this.#drive());
    onClick('recover-button', () => {
      this.#recover();
      this.#drive();
    });
    onClick('restart-button', restart);
    onClick('again-button', restart);
    onClick('roam-button', () => this.#drive());

    document.querySelectorAll('[data-action]').forEach((button) =>
      button.addEventListener('click', () => {
        this.events.emit(button.dataset.action);
        button.blur(); // so Space keeps braking instead of pressing the button
      }),
    );
  }

  /** Landscape fullscreen where the browser allows it. Never blocks play. */
  async #enterFullscreen() {
    try {
      await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
      await screen.orientation?.lock?.('landscape');
    } catch {
      // iPhones and some in-app browsers refuse; the layout works either way.
    }
  }

  #resize() {
    const { innerWidth: width, innerHeight: height } = window;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }
}
