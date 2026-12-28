export type LocomotionClip =
  | "idle"
  | "walk_fwd"
  | "walk_back"
  | "walk_left"
  | "walk_right"
  | "run_fwd"
  | "run_back"
  | "run_left"
  | "run_right"
  | "crouch_idle"
  | "crouch_walk"
  | "jump"
  | "death";

export type UpperClip = "hold" | "aim" | "shoot" | "reload";

export interface AnimationInput {
  speed: number;
  walking: boolean;
  grounded: boolean;
  crouching: boolean;
  alive: boolean;
  firing: boolean;
  reloading: boolean;
  aiming: boolean;
  localForward: number;
  localStrafe: number;
}

export interface AnimationPose {
  locomotion: LocomotionClip;
  upper: UpperClip;
  blend: number;
  crouch: number;
  jump: number;
  death: number;
}

export const WALK_SPEED = 1.4;
export const RUN_SPEED = 3.4;
export const ANIM_BLEND = 0.18;
