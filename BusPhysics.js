import { BUS, START } from '../config.js';
import { CollisionWorld } from '../world/CollisionWorld.js';

const WHEELBASE = BUS.frontAxle + BUS.rearAxle;
const approach = (value, target, step) =>
  value < target ? Math.min(target, value + step) : Math.max(target, value - step);
const ease = (value, target, rate, dt) => value + (target - value) * (1 - Math.exp(-rate * dt));

/**
 * Bicycle-model bus. Pure state and maths, with no rendering, so the same class
 * can drive traffic buses later. Positive steer and heading turn left.
 */
export class BusPhysics {
  constructor({ network, collision, events }) {
    this.network = network;
    this.collision = collision;
    this.events = events;
    this.reset();
  }

  reset(pose = START) {
    Object.assign(this, {
      x: pose.x,
      z: pose.z,
      heading: pose.heading,
      speed: 0, // signed, metres per second
      steer: 0,
      gear: 'D',
      autoReverse: false,
      throttle: 0,
      braking: false,
      onRoad: true,
      acceleration: 0,
      lateral: 0,
      height: 0,
      pitch: 0,
      roll: 0,
      bounce: 0,
      wheelSpin: 0,
      travelled: 0,
    });
  }

  get kmh() {
    return Math.abs(this.speed) * 3.6;
  }

  /** Requested by the gear button. Only allowed when almost stopped. */
  toggleGear() {
    if (Math.abs(this.speed) > 1) {
      this.events.emit('bus:gear-denied');
      return;
    }
    this.gear = this.gear === 'D' ? 'R' : 'D';
    this.autoReverse = false;
    this.events.emit('bus:gear', this.gear);
  }

  /**
   * Turns raw controls into pedal positions. `back` is the S / Down key: it
   * brakes first, then selects reverse once the bus has stopped.
   */
  #readPedals(input) {
    let throttle = input.throttle;
    let brake = input.brake;

    if (input.back) {
      const manualReverse = this.gear === 'R' && !this.autoReverse;
      if (manualReverse || this.speed > 0.3) {
        brake = 1;
      } else {
        if (this.gear !== 'R') {
          this.gear = 'R';
          this.autoReverse = true;
          this.events.emit('bus:gear', 'R');
        }
        throttle = 1;
      }
    } else if (throttle && this.autoReverse) {
      // Accelerating again after reversing with S: stop, then pull away.
      if (this.speed < -0.3) {
        throttle = 0;
        brake = 1;
      } else {
        this.gear = 'D';
        this.autoReverse = false;
        this.events.emit('bus:gear', 'D');
      }
    }
    return { throttle, brake };
  }

  update(dt, input) {
    const { throttle, brake } = this.#readPedals(input);
    const before = this.speed;
    this.onRoad = this.network.isPaved(this.x, this.z);

    // Longitudinal.
    const direction = this.gear === 'R' ? -1 : 1;
    const top = direction > 0 ? BUS.maxForwardSpeed : BUS.maxReverseSpeed;
    const pace = Math.abs(this.speed);
    if (throttle > 0 && brake === 0) {
      const pull = Math.min(BUS.maxAcceleration, BUS.powerToMass / Math.max(pace, 0.1));
      const headroom = Math.min(1, Math.max(0, (top - this.speed * direction) / 1.5));
      this.speed += direction * throttle * pull * headroom * dt;
    }
    let resistance = BUS.rollingDrag + BUS.airDrag * pace * pace + brake * BUS.brakeDeceleration;
    if (!this.onRoad) {
      resistance += pace > BUS.offRoadMaxSpeed ? BUS.offRoadDrag * 3 : BUS.offRoadDrag * Math.min(1, pace / 4);
    }
    if (throttle === 0 || brake > 0 || !this.onRoad) this.speed = approach(this.speed, 0, resistance * dt);
    this.throttle = throttle;
    this.braking = brake > 0;

    // Steering: less lock and slower hands as speed rises.
    const slow = 1 - Math.min(1, Math.abs(this.speed) / BUS.maxForwardSpeed);
    const limit = BUS.highSpeedSteer + (BUS.maxSteer - BUS.highSpeedSteer) * slow * slow;
    const target = input.steer * limit;
    const returning = Math.abs(target) < Math.abs(this.steer);
    this.steer = approach(this.steer, target, BUS.steerRate * limit * (returning ? 1.7 : 1) * dt);

    let yawRate = (this.speed / WHEELBASE) * Math.tan(this.steer);
    const maxYaw = BUS.maxLateralAcceleration / Math.max(Math.abs(this.speed), 0.5);
    yawRate = Math.max(-maxYaw, Math.min(maxYaw, yawRate));

    // Move the rear axle along the heading, then swing the body round it.
    let fx = -Math.sin(this.heading);
    let fz = -Math.cos(this.heading);
    const rearX = this.x - fx * BUS.rearAxle + fx * this.speed * dt;
    const rearZ = this.z - fz * BUS.rearAxle + fz * this.speed * dt;
    this.heading += yawRate * dt;
    fx = -Math.sin(this.heading);
    fz = -Math.cos(this.heading);
    this.x = rearX + fx * BUS.rearAxle;
    this.z = rearZ + fz * BUS.rearAxle;
    this.travelled += Math.abs(this.speed) * dt;

    this.#resolveCollisions(fx, fz);
    this.#settleBody(dt, before, yawRate);
  }

  #resolveCollisions(fx, fz) {
    const body = { x: this.x, z: this.z, fx, fz, halfLength: BUS.length / 2, halfWidth: BUS.width / 2 };
    let impact = 0;
    for (let pass = 0; pass < 2; pass++) {
      for (const box of this.collision.near(body.x, body.z, 7)) {
        const hit = CollisionWorld.overlap(body, box);
        if (!hit) continue;
        body.x += hit.nx * hit.depth;
        body.z += hit.nz * hit.depth;
        const along = fx * hit.nx + fz * hit.nz;
        const into = -this.speed * along;
        if (into > 0.05) {
          impact = Math.max(impact, into);
          // Head-on hits stop the bus with a small rebound; glancing ones scrub speed.
          this.speed *= 1 - 1.12 * along * along;
        }
      }
    }
    this.x = body.x;
    this.z = body.z;
    if (impact > 0.8) {
      this.bounce -= Math.min(0.06, impact * 0.012);
      this.events.emit('bus:collision', { impact });
    }
  }

  /** Suspension lean, squat and road shake. Visual only. */
  #settleBody(dt, before, yawRate) {
    const acceleration = Math.max(-8, Math.min(8, (this.speed - before) / dt));
    this.acceleration = ease(this.acceleration, acceleration, 6, dt);
    this.lateral = ease(this.lateral, this.speed * yawRate, 5, dt);
    this.pitch = this.acceleration * 0.006;
    this.roll = -this.lateral * 0.012;
    const rough = this.onRoad ? 0.004 : 0.03;
    const shake = Math.sin(this.travelled * 2.3) * Math.sin(this.travelled * 0.9) * rough;
    this.bounce = ease(this.bounce, shake * Math.min(1, Math.abs(this.speed) / 4), 12, dt);
    this.height = ease(this.height, this.onRoad ? 0 : 0.12, 8, dt);
    this.wheelSpin = (this.wheelSpin + (this.speed / BUS.wheelRadius) * dt) % (Math.PI * 2);
  }
}
