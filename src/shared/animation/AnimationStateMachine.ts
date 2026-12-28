import {
  ANIM_BLEND,
  RUN_SPEED,
  WALK_SPEED,
  type AnimationInput,
  type AnimationPose,
  type LocomotionClip,
  type UpperClip,
} from "./types";

export function createAnimationPose(): AnimationPose {
  return {
    locomotion: "idle",
    upper: "hold",
    blend: 1,
    crouch: 0,
    jump: 0,
    death: 0,
  };
}

export function stepAnimation(pose: AnimationPose, input: AnimationInput, dt: number): AnimationPose {
  const locomotion = chooseLocomotion(input);
  const upper = chooseUpper(input);
  const crouchTarget = input.crouching && input.alive ? 1 : 0;
  const jumpTarget = !input.grounded && input.alive ? 1 : 0;
  const deathTarget = input.alive ? 0 : 1;
  const changed = locomotion !== pose.locomotion || upper !== pose.upper;
  return {
    locomotion,
    upper,
    blend: changed ? 0 : Math.min(1, pose.blend + dt / ANIM_BLEND),
    crouch: approach(pose.crouch, crouchTarget, dt, 8),
    jump: approach(pose.jump, jumpTarget, dt, 10),
    death: approach(pose.death, deathTarget, dt, 6),
  };
}

export function chooseLocomotion(input: AnimationInput): LocomotionClip {
  if (!input.alive) {
    return "death";
  }
  if (!input.grounded) {
    return "jump";
  }
  if (input.crouching) {
    return input.speed > 0.25 ? "crouch_walk" : "crouch_idle";
  }
  if (input.speed < 0.2) {
    return "idle";
  }
  const running = !input.walking && input.speed >= RUN_SPEED * 0.55;
  const prefix = running || input.speed >= WALK_SPEED * 1.6 ? "run" : "walk";
  return `${prefix}_${directionSuffix(input.localForward, input.localStrafe)}` as LocomotionClip;
}

export function chooseUpper(input: AnimationInput): UpperClip {
  if (!input.alive) {
    return "hold";
  }
  if (input.reloading) {
    return "reload";
  }
  if (input.firing) {
    return "shoot";
  }
  if (input.aiming) {
    return "aim";
  }
  return "hold";
}

export function directionSuffix(forward: number, strafe: number): "fwd" | "back" | "left" | "right" {
  if (Math.abs(forward) >= Math.abs(strafe)) {
    return forward >= 0 ? "fwd" : "back";
  }
  return strafe >= 0 ? "right" : "left";
}

export function localMove(yaw: number, velocityX: number, velocityZ: number): { forward: number; strafe: number } {
  const forwardX = -Math.sin(yaw);
  const forwardZ = -Math.cos(yaw);
  const rightX = Math.cos(yaw);
  const rightZ = -Math.sin(yaw);
  return {
    forward: velocityX * forwardX + velocityZ * forwardZ,
    strafe: velocityX * rightX + velocityZ * rightZ,
  };
}

function approach(current: number, target: number, dt: number, rate: number): number {
  const t = Math.min(1, rate * dt);
  return current + (target - current) * t;
}
