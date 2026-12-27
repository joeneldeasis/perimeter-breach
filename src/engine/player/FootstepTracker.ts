import { FOOTSTEP } from "../../shared/constants";
import type { FootstepEvent, Stance } from "../../shared/types";
import type { Vec3 } from "../../shared/math";

export class FootstepTracker {
  private distance = 0;
  count = 0;
  lastEvent: FootstepEvent | null = null;
  private readonly listeners = new Set<(event: FootstepEvent) => void>();

  onFootstep(listener: (event: FootstepEvent) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  update(
    dt: number,
    grounded: boolean,
    speed: number,
    stance: Stance,
    walking: boolean,
    position: Vec3,
  ): FootstepEvent | null {
    if (!grounded || speed < FOOTSTEP.minSpeed) {
      this.distance = 0;
      return null;
    }

    this.distance += speed * dt;
    const stride =
      stance === "crouch" ? FOOTSTEP.crouchStride : walking ? FOOTSTEP.walkStride : FOOTSTEP.runStride;
    if (this.distance < stride) {
      return null;
    }

    this.distance -= stride;
    const event: FootstepEvent = {
      position: { x: position.x, y: position.y, z: position.z },
      speed,
      stance,
      walking,
    };
    this.count += 1;
    this.lastEvent = event;
    for (const listener of this.listeners) {
      listener(event);
    }
    return event;
  }
}
