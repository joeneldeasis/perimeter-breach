import { describe, expect, it } from "vitest";
import { FootstepTracker } from "../src/engine/player/FootstepTracker";
import { HeadBob } from "../src/engine/player/HeadBob";
import { integrateMovement, tryJump, type MoveState } from "../src/engine/player/movement";
import { MOVEMENT_RANGE } from "../src/engine/maps/MovementRange";
import { MOVE } from "../src/shared/constants";

describe("jump gating", () => {
  it("does not jump while airborne", () => {
    const state: MoveState = {
      velocity: { x: 0, y: 1, z: 0 },
      grounded: false,
      stance: "stand",
    };
    expect(tryJump(state, { forward: 0, strafe: 0, jump: true, crouch: false, walk: false })).toBe(
      false,
    );
  });
});

describe("footsteps", () => {
  it("emits a step after a run stride and ignores air movement", () => {
    const tracker = new FootstepTracker();
    const events: number[] = [];
    tracker.onFootstep(() => events.push(tracker.count));
    tracker.update(0.4, false, MOVE.maxSpeed, "stand", false, { x: 0, y: 0, z: 0 });
    expect(events).toHaveLength(0);
    tracker.update(0.4, true, MOVE.maxSpeed, "stand", false, { x: 0, y: 0, z: 0 });
    expect(events.length).toBeGreaterThan(0);
  });
});

describe("head bob", () => {
  it("stays still when disabled and offsets when running", () => {
    const bob = new HeadBob();
    bob.update(0.1, false, true, MOVE.maxSpeed, "stand");
    expect(Math.abs(bob.y)).toBeLessThan(0.001);
    for (let i = 0; i < 12; i += 1) {
      bob.update(1 / 64, true, true, MOVE.maxSpeed, "stand");
    }
    expect(Math.abs(bob.y) + Math.abs(bob.x)).toBeGreaterThan(0.001);
  });
});

describe("movement range", () => {
  it("includes stairs, ramps, a corridor, and a crouch tunnel", () => {
    const ids = MOVEMENT_RANGE.brushes.map((brush) => brush.id);
    expect(ids.some((id) => id.startsWith("stair-"))).toBe(true);
    expect(ids).toContain("ramp-walk");
    expect(ids).toContain("ramp-steep");
    expect(ids).toContain("corridor-l");
    expect(ids).toContain("crouch-ceil");
    expect(MOVEMENT_RANGE.brushes.find((brush) => brush.id === "ramp-walk")?.rotation).toBeTruthy();
  });
});

describe("crouch acceleration", () => {
  it("can overcome ground friction and approach crouch speed", () => {
    const state: MoveState = {
      velocity: { x: 0, y: 0, z: 0 },
      grounded: true,
      stance: "crouch",
    };
    const intent = { forward: 1, strafe: 0, jump: false, crouch: true, walk: false };
    for (let i = 0; i < 28; i += 1) {
      integrateMovement(state, intent, 0, 1 / 64);
    }
    const speed = Math.hypot(state.velocity.x, state.velocity.z);
    expect(speed).toBeGreaterThan(MOVE.crouchSpeed * 0.9);
  });
});

describe("integrateMovement return", () => {
  it("reports a successful jump", () => {
    const state: MoveState = {
      velocity: { x: 0, y: 0, z: 0 },
      grounded: true,
      stance: "stand",
    };
    expect(
      integrateMovement(state, { forward: 0, strafe: 0, jump: true, crouch: false, walk: false }, 0, 1 / 64),
    ).toBe(true);
  });
});
