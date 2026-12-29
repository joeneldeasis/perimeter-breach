import type { Vec3 } from "../math";
import { RECONCILE_BLEND, RECONCILE_SNAP_DISTANCE } from "./config";
import { distance3 } from "./input";

export interface PredictedPose {
  position: Vec3;
  velocity: Vec3;
  yaw: number;
  pitch: number;
}

export interface AuthoritativePose {
  position: Vec3;
  velocity: Vec3;
  yaw: number;
  pitch: number;
  lastProcessedSeq: number;
}

export function shouldReconcile(predicted: Vec3, authoritative: Vec3): boolean {
  return distance3(predicted, authoritative) > 0.04;
}

export function reconcilePose(
  predicted: PredictedPose,
  authoritative: AuthoritativePose,
): PredictedPose {
  const error = distance3(predicted.position, authoritative.position);
  if (error > RECONCILE_SNAP_DISTANCE) {
    return {
      position: { ...authoritative.position },
      velocity: { ...authoritative.velocity },
      yaw: authoritative.yaw,
      pitch: authoritative.pitch,
    };
  }
  const blend = RECONCILE_BLEND;
  return {
    position: {
      x: predicted.position.x + (authoritative.position.x - predicted.position.x) * blend,
      y: predicted.position.y + (authoritative.position.y - predicted.position.y) * blend,
      z: predicted.position.z + (authoritative.position.z - predicted.position.z) * blend,
    },
    velocity: {
      x: predicted.velocity.x + (authoritative.velocity.x - predicted.velocity.x) * blend,
      y: predicted.velocity.y + (authoritative.velocity.y - predicted.velocity.y) * blend,
      z: predicted.velocity.z + (authoritative.velocity.z - predicted.velocity.z) * blend,
    },
    yaw: authoritative.yaw,
    pitch: authoritative.pitch,
  };
}