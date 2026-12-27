import { describe, expect, it } from "vitest";
import { MOVEMENT_RANGE } from "../src/engine/maps/MovementRange";
import { PhysicsWorld } from "../src/engine/physics/PhysicsWorld";
import { PlayerController } from "../src/engine/player/PlayerController";
import { buildMap } from "../src/engine/world/MapBuilder";
import type { MoveIntent } from "../src/shared/types";

const idle: MoveIntent = { forward: 0, strafe: 0, jump: false, crouch: false, walk: false };
const forward: MoveIntent = { ...idle, forward: 1 };

async function simulate(
  spawn: { x: number; y: number; z: number },
  ticks: number,
  intent: MoveIntent = forward,
) {
  const physics = await PhysicsWorld.create();
  buildMap(MOVEMENT_RANGE, physics);
  const player = new PlayerController(physics, spawn);
  for (let i = 0; i < 10; i += 1) {
    player.tick(idle, 0);
    physics.step();
  }
  for (let i = 0; i < ticks; i += 1) {
    player.tick(intent, 0);
    physics.step();
  }
  const snapshot = player.snapshot(0, 0, 1);
  player.dispose();
  physics.dispose();
  return snapshot;
}

describe("player physics on the movement range", () => {
  it("stops at the lane wall instead of walking through it", async () => {
    const end = await simulate({ x: 0, y: 0.05, z: 16 }, 90);
    expect(end.position.z).toBeGreaterThan(12.2);
    expect(end.grounded).toBe(true);
  });

  it("climbs stairs", async () => {
    const end = await simulate({ x: -16, y: 0.05, z: 10 }, 100);
    expect(end.position.y).toBeGreaterThan(0.6);
  });

  it("climbs the walkable ramp", async () => {
    const end = await simulate({ x: 14, y: 0.05, z: 10 }, 110);
    expect(end.position.y).toBeGreaterThan(1.2);
    expect(end.grounded).toBe(true);
  });

  it("refuses to climb the steep ramp", async () => {
    const end = await simulate({ x: 20, y: 0.05, z: 10 }, 90);
    expect(end.position.y).toBeLessThan(0.45);
  });

  it("fits through the narrow corridor", async () => {
    const end = await simulate({ x: -4.3, y: 0.05, z: 1 }, 90);
    expect(end.position.z).toBeLessThan(-2);
  });

  it("stays on the floor while idle", async () => {
    const end = await simulate({ x: 0, y: 0.05, z: 22 }, 40, idle);
    expect(end.grounded).toBe(true);
    expect(end.position.y).toBeGreaterThan(-0.05);
    expect(end.position.y).toBeLessThan(0.15);
  });

  it("does not jump again while Space stays held", async () => {
    const physics = await PhysicsWorld.create();
    buildMap(MOVEMENT_RANGE, physics);
    const player = new PlayerController(physics, { x: 0, y: 0.05, z: 22 });
    for (let i = 0; i < 10; i += 1) {
      player.tick(idle, 0);
      physics.step();
    }
    let jumps = 0;
    let wasGrounded = true;
    for (let i = 0; i < 90; i += 1) {
      player.tick({ ...idle, jump: true }, 0);
      physics.step();
      const snap = player.snapshot(0, 0, 1);
      if (wasGrounded && !snap.grounded) {
        jumps += 1;
      }
      wasGrounded = snap.grounded;
    }
    const end = player.snapshot(0, 0, 1);
    player.dispose();
    physics.dispose();
    expect(jumps).toBe(1);
    expect(end.grounded).toBe(true);
  });

  it("moves at crouch speed on open ground", async () => {
    const end = await simulate({ x: 0, y: 0.05, z: 22 }, 40, { ...forward, crouch: true });
    expect(end.stance).toBe("crouch");
    expect(end.speed).toBeGreaterThan(1.8);
    expect(end.position.z).toBeLessThan(21);
  });

  it("requires crouching to pass the low tunnel", async () => {
    const standing = await simulate({ x: 5.6, y: 0.05, z: -3 }, 140);
    const crouched = await simulate({ x: 5.6, y: 0.05, z: -3 }, 140, {
      ...forward,
      crouch: true,
    });
    expect(standing.position.z).toBeGreaterThan(-4.4);
    expect(crouched.position.z).toBeLessThan(-6);
  });

  it("leaves the ground when jumping and lands again", async () => {
    const physics = await PhysicsWorld.create();
    buildMap(MOVEMENT_RANGE, physics);
    const player = new PlayerController(physics, { x: 0, y: 0.05, z: 22 });
    for (let i = 0; i < 10; i += 1) {
      player.tick(idle, 0);
      physics.step();
    }
    player.tick({ ...idle, jump: true }, 0);
    physics.step();
    let airborne = false;
    let maxY = 0;
    for (let i = 0; i < 50; i += 1) {
      player.tick(idle, 0);
      physics.step();
      const snap = player.snapshot(0, 0, 1);
      maxY = Math.max(maxY, snap.position.y);
      if (!snap.grounded) {
        airborne = true;
      }
    }
    const landed = player.snapshot(0, 0, 1);
    player.dispose();
    physics.dispose();
    expect(airborne).toBe(true);
    expect(maxY).toBeGreaterThan(0.4);
    expect(landed.grounded).toBe(true);
    expect(landed.position.y).toBeLessThan(0.2);
  });
});
