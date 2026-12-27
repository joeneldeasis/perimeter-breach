import { CAMERA, RENDER, TICK_RATE } from "../../shared/constants";

export const ENGINE_CONFIG = {
  tickRate: TICK_RATE,
  maxSimStepsPerPump: 8,
  hudHz: 10,
  camera: CAMERA,
  render: RENDER,
  physics: {
    gravity: { x: 0, y: -20.32, z: 0 },
  },
} as const;
