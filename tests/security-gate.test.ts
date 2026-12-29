import { describe, expect, it } from "vitest";
import { ClientSecurityGate } from "../server/src/security/ClientSecurityGate";
import type { PlayerInputFrame } from "../src/shared/net/input";

const frame = (seq: number): PlayerInputFrame => ({
  seq,
  clientTimeMs: Date.now(),
  forward: 0,
  strafe: 0,
  jump: false,
  crouch: false,
  walk: false,
  yaw: 0,
  pitch: 0,
  firePressed: false,
  fireHeld: false,
  reloadPressed: false,
  aimHeld: false,
  slot: null,
  interact: false,
});

describe("ClientSecurityGate", () => {
  it("drops replayed input sequences", () => {
    const gate = new ClientSecurityGate();
    gate.register({ sessionId: "a" } as never, "guest");
    expect(gate.acceptInput("a", frame(1), 0, 0)).toBe(true);
    expect(gate.acceptInput("a", frame(1), 1, 0)).toBe(false);
    expect(gate.acceptInput("a", frame(2), 1, 0)).toBe(true);
  });

  it("flags movement teleports", () => {
    const gate = new ClientSecurityGate();
    gate.register({ sessionId: "a" } as never, "guest");
    gate.validateMovement("a", { x: 0, y: 0, z: 0 }, 0.016);
    expect(gate.validateMovement("a", { x: 0, y: 0, z: 5 }, 0.016)).toBe(false);
  });
});