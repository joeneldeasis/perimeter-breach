import { describe, expect, it } from "vitest";
import { MOVE } from "../src/shared/constants";
import {
  accelerate,
  airAccelerate,
  applyFriction,
  applyGravity,
  integrateMovement,
  tryJump,
  wishDirection,
  wishSpeedFor,
  type MoveState,
} from "../src/engine/player/movement";

describe("wish direction", () => {
  it("normalizes diagonal input so speed is not boosted", () => {
    const wish = wishDirection({ forward: 1, strafe: 1, jump: false, crouch: false, walk: false }, 0);
    expect(wish.length).toBeCloseTo(1, 5);
    expect(Math.hypot(wish.x, wish.z)).toBeCloseTo(1, 5);
  });

  it("faces -Z when yaw is 0 and moving forward", () => {
    const wish = wishDirection({ forward: 1, strafe: 0, jump: false, crouch: false, walk: false }, 0);
    expect(wish.x).toBeCloseTo(0, 5);
    expect(wish.z).toBeCloseTo(-1, 5);
  });
});

describe("speed caps", () => {
  it("uses crouch speed over walk and run", () => {
    expect(wishSpeedFor({ forward: 1, strafe: 0, jump: false, crouch: true, walk: true }, "crouch")).toBe(
      MOVE.crouchSpeed,
    );
    expect(wishSpeedFor({ forward: 1, strafe: 0, jump: false, crouch: false, walk: true }, "stand")).toBe(
      MOVE.walkSpeed,
    );
    expect(wishSpeedFor({ forward: 1, strafe: 0, jump: false, crouch: false, walk: false }, "stand")).toBe(
      MOVE.maxSpeed,
    );
  });
});

describe("friction and acceleration", () => {
  it("reduces grounded horizontal speed", () => {
    const velocity = { x: MOVE.maxSpeed, y: 0, z: 0 };
    applyFriction(velocity, 1 / 64, true);
    expect(Math.hypot(velocity.x, velocity.z)).toBeLessThan(MOVE.maxSpeed);
  });

  it("does not apply friction in the air", () => {
    const velocity = { x: MOVE.maxSpeed, y: 0, z: 0 };
    applyFriction(velocity, 1 / 64, false);
    expect(velocity.x).toBeCloseTo(MOVE.maxSpeed, 6);
  });

  it("accelerates toward wish speed without overshooting", () => {
    const velocity = { x: 0, y: 0, z: 0 };
    accelerate(velocity, 0, -1, MOVE.maxSpeed, MOVE.accelerate, 1 / 64);
    expect(velocity.z).toBeLessThan(0);
    expect(Math.abs(velocity.z)).toBeLessThanOrEqual(MOVE.maxSpeed);
  });

  it("caps air acceleration wish speed", () => {
    const velocity = { x: 0, y: 0, z: 0 };
    airAccelerate(velocity, 1, 0, MOVE.maxSpeed, 1 / 64);
    const gained = Math.hypot(velocity.x, velocity.z);
    expect(gained).toBeLessThan(MOVE.airSpeedCap);
  });
});

describe("jump and gravity", () => {
  it("applies jump impulse only when grounded and standing", () => {
    const grounded: MoveState = {
      velocity: { x: 0, y: 0, z: 0 },
      grounded: true,
      stance: "stand",
    };
    expect(tryJump(grounded, { forward: 0, strafe: 0, jump: true, crouch: false, walk: false })).toBe(true);
    expect(grounded.velocity.y).toBeCloseTo(MOVE.jumpVelocity, 5);

    const crouched: MoveState = {
      velocity: { x: 0, y: 0, z: 0 },
      grounded: true,
      stance: "crouch",
    };
    expect(tryJump(crouched, { forward: 0, strafe: 0, jump: true, crouch: true, walk: false })).toBe(false);
  });

  it("pulls airborne players downward", () => {
    const velocity = { x: 0, y: 0, z: 0 };
    applyGravity(velocity, 1 / 64, false);
    expect(velocity.y).toBeLessThan(0);
  });
});

describe("integrateMovement", () => {
  it("reaches near max ground speed after a short run", () => {
    const state: MoveState = {
      velocity: { x: 0, y: 0, z: 0 },
      grounded: true,
      stance: "stand",
    };
    const intent = { forward: 1, strafe: 0, jump: false, crouch: false, walk: false };
    for (let i = 0; i < 64; i += 1) {
      state.grounded = true;
      integrateMovement(state, intent, 0, 1 / 64);
    }
    expect(Math.hypot(state.velocity.x, state.velocity.z)).toBeGreaterThan(MOVE.maxSpeed * 0.9);
    expect(Math.hypot(state.velocity.x, state.velocity.z)).toBeLessThanOrEqual(MOVE.maxSpeed + 0.05);
  });
});
