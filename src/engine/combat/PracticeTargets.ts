import type { Vec3 } from "../../shared/math";

export type TargetMotion = "stationary" | "moving" | "sentry";

export interface PracticeTargetDef {
  id: string;
  name: string;
  motion: TargetMotion;
  team: "attack" | "defend";
  origin: Vec3;
  yaw: number;
  amplitude: number;
  speed: number;
}

export function shootingRangeTargetsForSpawn(spawn: Vec3, yaw: number): PracticeTargetDef[] {
  const forwardX = -Math.sin(yaw);
  const forwardZ = -Math.cos(yaw);
  const rightX = Math.cos(yaw);
  const rightZ = -Math.sin(yaw);
  const place = (forward: number, right: number): Vec3 => ({
    x: spawn.x + forwardX * forward + rightX * right,
    y: spawn.y,
    z: spawn.z + forwardZ * forward + rightZ * right,
  });

  return [
    {
      id: "range-near",
      name: "Lane Popper",
      motion: "stationary",
      team: "defend",
      origin: place(7.5, -1.4),
      yaw: yaw + Math.PI,
      amplitude: 0,
      speed: 0,
    },
    {
      id: "range-mid",
      name: "Lane Mid",
      motion: "moving",
      team: "defend",
      origin: place(12.5, 0.6),
      yaw: yaw + Math.PI,
      amplitude: 1.2,
      speed: 1.05,
    },
    {
      id: "range-far",
      name: "Lane Far",
      motion: "stationary",
      team: "defend",
      origin: place(18.5, -0.4),
      yaw: yaw + Math.PI,
      amplitude: 0,
      speed: 0,
    },
    {
      id: "range-sentry",
      name: "Lane Sentry",
      motion: "sentry",
      team: "defend",
      origin: place(15.0, 2.4),
      yaw: yaw + Math.PI,
      amplitude: 0,
      speed: 0,
    },
  ];
}

export function practiceTargetsForSpawn(spawn: Vec3, yaw: number): PracticeTargetDef[] {
  const forwardX = -Math.sin(yaw);
  const forwardZ = -Math.cos(yaw);
  const rightX = Math.cos(yaw);
  const rightZ = -Math.sin(yaw);
  const place = (forward: number, right: number): Vec3 => ({
    x: spawn.x + forwardX * forward + rightX * right,
    y: spawn.y,
    z: spawn.z + forwardZ * forward + rightZ * right,
  });

  return [
    {
      id: "dummy-stationary",
      name: "Aegis Rifleman",
      motion: "stationary",
      team: "defend",
      origin: place(5.2, -2.0),
      yaw: yaw + Math.PI,
      amplitude: 0,
      speed: 0,
    },
    {
      id: "dummy-moving",
      name: "Aegis Strafer",
      motion: "moving",
      team: "defend",
      origin: place(6.0, 2.2),
      yaw: yaw + Math.PI,
      amplitude: 1.8,
      speed: 1.15,
    },
    {
      id: "dummy-sentry",
      name: "Aegis Sentry",
      motion: "sentry",
      team: "defend",
      origin: place(6.8, 0.2),
      yaw: yaw + Math.PI,
      amplitude: 0,
      speed: 0,
    },
    {
      id: "dummy-friendly",
      name: "Vesper Spotter",
      motion: "stationary",
      team: "attack",
      origin: place(4.6, 3.4),
      yaw: yaw + Math.PI,
      amplitude: 0,
      speed: 0,
    },
  ];
}

export function movingTargetPosition(def: PracticeTargetDef, time: number): Vec3 {
  if (def.motion !== "moving") {
    return { ...def.origin };
  }
  const rightX = Math.cos(def.yaw + Math.PI);
  const rightZ = -Math.sin(def.yaw + Math.PI);
  const offset = Math.sin(time * def.speed) * def.amplitude;
  return {
    x: def.origin.x + rightX * offset,
    y: def.origin.y,
    z: def.origin.z + rightZ * offset,
  };
}
