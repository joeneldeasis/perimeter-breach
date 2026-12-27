/** Simulation rate. Matches classic tactical shooters and keeps movement deterministic. */
export const TICK_RATE = 64;
export const TICK_DT = 1 / TICK_RATE;

/**
 * Source-style movement converted from hammer units (1 hu = 1 inch = 0.0254 m).
 * Values are original tunings inspired by the feel of classic tactical shooters.
 */
export const HU = 0.0254;

export const MOVE = {
  gravity: 800 * HU,
  maxSpeed: 250 * HU,
  walkSpeed: 130 * HU,
  crouchSpeed: 85 * HU,
  accelerate: 5.5,
  airAccelerate: 12,
  airSpeedCap: 30 * HU,
  friction: 5.2,
  stopSpeed: 100 * HU,
  jumpVelocity: 302 * HU,
  stepHeight: 18 * HU,
  maxSlopeClimbDeg: 45.57,
} as const;

export const PLAYER = {
  radius: 16 * HU,
  standHalfHeight: 20 * HU,
  crouchHalfHeight: 8 * HU,
  standEye: 64 * HU,
  crouchEye: 46 * HU,
  mass: 85,
} as const;

export const CAMERA = {
  defaultFov: 90,
  minFov: 70,
  maxFov: 110,
  near: 0.05,
  far: 220,
} as const;

export const RENDER = {
  maxPixelRatio: 1.5,
  shadowMapSize: {
    low: 512,
    medium: 1024,
    high: 2048,
  },
} as const;
