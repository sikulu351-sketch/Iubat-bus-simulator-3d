// Every tunable number for the prototype lives here.
// Units: metres, seconds, radians. North is -Z, east is +X.

export const BUS = {
  length: 10.6,
  width: 2.5,
  height: 3.15,
  frontAxle: 3.1, // distance ahead of the body centre
  rearAxle: 2.6, // distance behind the body centre
  wheelRadius: 0.5,

  maxForwardSpeed: 22.5, // 81 km/h
  maxReverseSpeed: 4.5, // 16 km/h
  maxAcceleration: 2.3,
  powerToMass: 14, // limits acceleration at speed (m²/s³)
  brakeDeceleration: 7,
  rollingDrag: 0.35,
  airDrag: 0.0014,
  offRoadDrag: 1.6,
  offRoadMaxSpeed: 6.5,

  maxSteer: 0.72, // at walking pace
  highSpeedSteer: 0.09, // at top speed
  steerRate: 1.9, // how fast the wheel follows the input
  maxLateralAcceleration: 4.6,
};

export const START = { x: 226, z: 126, heading: 0 };

export const DESTINATION = {
  name: 'IUBAT University',
  roadId: 'campus',
  along: -372, // position along the campus road
  x: -372,
  z: -795,
  radius: 9,
  stopSpeed: 0.4,
};

// Hard edges of the playable area. They sit just outside the last kerbs.
export const BOUNDS = { minX: -431.5, maxX: 242.5, minZ: -958, maxZ: 236 };

export const CAMERA = {
  thirdPerson: { distance: 13.5, height: 5, lookHeight: 2.1, fov: 58 },
  firstPerson: { x: 0.6, y: 2.12, z: -3.72, pitch: -0.1, fov: 72 },
};

const touch =
  window.matchMedia('(pointer: coarse)').matches ||
  (navigator.maxTouchPoints > 0 && !window.matchMedia('(pointer: fine)').matches);

export const DEVICE = { touch };

export const QUALITY = touch
  ? { pixelRatio: 1.5, shadowSize: 1024, shadowRadius: 45, viewDistance: 430, antialias: true }
  : { pixelRatio: 2, shadowSize: 2048, shadowRadius: 65, viewDistance: 640, antialias: true };
