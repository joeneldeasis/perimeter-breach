import { HEAD_BOB, MOVE } from "../../shared/constants";
import type { Stance } from "../../shared/types";

export class HeadBob {
  private phase = 0;
  x = 0;
  y = 0;

  update(dt: number, enabled: boolean, grounded: boolean, speed: number, stance: Stance): void {
    if (!enabled || !grounded || speed < 0.35 || stance === "crouch") {
      this.x *= Math.max(0, 1 - 10 * dt);
      this.y *= Math.max(0, 1 - 10 * dt);
      return;
    }

    const frequency = speed > MOVE.walkSpeed + 0.2 ? HEAD_BOB.runFrequency : HEAD_BOB.walkFrequency;
    this.phase += dt * frequency * Math.min(1.25, speed / MOVE.maxSpeed + 0.35);
    const scale = Math.min(1, speed / MOVE.maxSpeed);
    this.x = Math.cos(this.phase * 0.5) * HEAD_BOB.horizontal * scale;
    this.y = Math.sin(this.phase) * HEAD_BOB.vertical * scale;
  }
}
