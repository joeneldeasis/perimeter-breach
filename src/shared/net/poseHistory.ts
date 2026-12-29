import type { Vec3 } from "../math";
import { LAG_COMPENSATION_SECONDS, NET_TICK_RATE, POSE_HISTORY_SECONDS } from "./config";

export interface HistoryPose {
  time: number;
  position: Vec3;
  yaw: number;
}

export class PoseHistory {
  private readonly samples: HistoryPose[] = [];
  private readonly maxSamples: number;

  constructor(tickRate = NET_TICK_RATE, seconds = POSE_HISTORY_SECONDS) {
    this.maxSamples = Math.ceil(tickRate * seconds);
  }

  record(time: number, position: Vec3, yaw: number): void {
    this.samples.push({ time, position: { ...position }, yaw });
    if (this.samples.length > this.maxSamples) {
      this.samples.shift();
    }
  }

  rewind(time: number): HistoryPose | null {
    if (this.samples.length === 0) {
      return null;
    }
    const minTime = this.samples[0].time;
    const clamped = Math.max(minTime, Math.min(time, this.samples[this.samples.length - 1].time));
    for (let i = this.samples.length - 1; i >= 0; i -= 1) {
      if (this.samples[i].time <= clamped) {
        return this.samples[i];
      }
    }
    return this.samples[0];
  }

  boundedRewind(requestedTime: number, now: number): HistoryPose | null {
    const earliest = now - LAG_COMPENSATION_SECONDS;
    return this.rewind(Math.max(earliest, requestedTime));
  }
}