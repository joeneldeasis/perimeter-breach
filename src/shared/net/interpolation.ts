import type { Vec3 } from "../math";
import { NET_TICK_DT } from "./config";

export interface RemoteSnapshot {
  timeMs: number;
  position: Vec3;
  yaw: number;
  pitch: number;
  stance: "stand" | "crouch";
  alive: boolean;
}

const MAX_BUFFER_MS = 500;

export class RemoteInterpolationBuffer {
  private readonly samples: RemoteSnapshot[] = [];

  push(sample: RemoteSnapshot): void {
    this.samples.push(sample);
    const cutoff = sample.timeMs - MAX_BUFFER_MS;
    while (this.samples.length > 2 && this.samples[0].timeMs < cutoff) {
      this.samples.shift();
    }
  }

  sample(renderTimeMs: number): RemoteSnapshot | null {
    if (this.samples.length === 0) {
      return null;
    }
    const delay = 100;
    const target = renderTimeMs - delay;
    if (this.samples.length === 1 || target <= this.samples[0].timeMs) {
      return this.samples[0];
    }
    const last = this.samples[this.samples.length - 1];
    if (target >= last.timeMs) {
      return last;
    }
    for (let i = 0; i < this.samples.length - 1; i += 1) {
      const a = this.samples[i];
      const b = this.samples[i + 1];
      if (target >= a.timeMs && target <= b.timeMs) {
        const t = (target - a.timeMs) / Math.max(1, b.timeMs - a.timeMs);
        return {
          timeMs: target,
          position: {
            x: a.position.x + (b.position.x - a.position.x) * t,
            y: a.position.y + (b.position.y - a.position.y) * t,
            z: a.position.z + (b.position.z - a.position.z) * t,
          },
          yaw: a.yaw + (b.yaw - a.yaw) * t,
          pitch: a.pitch + (b.pitch - a.pitch) * t,
          stance: t < 0.5 ? a.stance : b.stance,
          alive: t < 0.5 ? a.alive : b.alive,
        };
      }
    }
    return last;
  }

  clear(): void {
    this.samples.length = 0;
  }
}

export function extrapolationGuard(dt: number): number {
  return Math.min(dt, NET_TICK_DT * 4);
}