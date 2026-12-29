import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applySpread, currentSpread, lookDirection } from "../src/engine/weapons/ballistics";
import { castHitscan } from "../src/engine/weapons/Hitscan";
import { fireInterval, parseWeaponDefinition } from "../src/engine/weapons/WeaponDefinition";
import { WeaponSystem } from "../src/engine/weapons/WeaponSystem";
import { PhysicsWorld } from "../src/engine/physics/PhysicsWorld";
import type { PlayerSnapshot } from "../src/shared/types";

const kestrel = parseWeaponDefinition(JSON.parse(readFileSync("public/weapons/kestrel.json", "utf8")));
const needle = parseWeaponDefinition(JSON.parse(readFileSync("public/weapons/needle.json", "utf8")));

const standing: PlayerSnapshot = {
  position: { x: 0, y: 0, z: 0 },
  velocity: { x: 0, y: 0, z: 0 },
  yaw: 0,
  pitch: 0,
  grounded: true,
  stance: "stand",
  eyeHeight: 1.64,
  speed: 0,
  bobX: 0,
  bobY: 0,
  footsteps: 0,
};

const idleIntent = {
  fireHeld: false,
  firePressed: false,
  reloadPressed: false,
  aimHeld: false,
  dropPressed: false,
  slot: null,
};

describe("weapon definitions", () => {
  it("loads the original pistol loadout from external files", () => {
    const loadout = JSON.parse(readFileSync("public/weapons/loadout.json", "utf8")) as {
      weapons: string[];
    };
    expect(loadout.weapons).toEqual(["kestrel", "needle"]);
    expect(kestrel.kind).toBe("pistol");
    expect(kestrel.fireMode).toBe("semi");
    expect(kestrel.magazineSize).toBe(7);
    expect(kestrel.reserveAmmo).toBe(35);
    expect(needle.slot).toBe(2);
    expect(needle.magazineSize).toBe(8);
    expect(needle.category).toBe("heavy_pistol");
  });

  it("rejects incomplete weapon data", () => {
    expect(() => parseWeaponDefinition({ id: "broken" })).toThrow(/missing required fields/);
  });
});

describe("accuracy and ballistics", () => {
  it("tightens spread while crouching and opens it while moving or airborne", () => {
    expect(currentSpread(kestrel, { speed: 0, grounded: true, stance: "crouch", walking: false })).toBe(
      kestrel.spread.crouch,
    );
    expect(currentSpread(kestrel, { speed: 0, grounded: true, stance: "stand", walking: false })).toBe(
      kestrel.spread.base,
    );
    expect(currentSpread(kestrel, { speed: 2.2, grounded: true, stance: "stand", walking: true })).toBe(
      kestrel.spread.walk,
    );
    expect(currentSpread(kestrel, { speed: 4.8, grounded: true, stance: "stand", walking: false })).toBe(
      kestrel.spread.move,
    );
    expect(currentSpread(kestrel, { speed: 1, grounded: false, stance: "stand", walking: false })).toBe(
      kestrel.spread.air,
    );
    expect(kestrel.spread.crouch).toBeLessThan(kestrel.spread.base);
    expect(kestrel.spread.base).toBeLessThan(kestrel.spread.move);
  });

  it("keeps a zero-spread shot on the look direction", () => {
    const direction = lookDirection(0, 0);
    expect(direction.z).toBeCloseTo(-1);
    const shot = applySpread(direction, 0, () => 0.5);
    expect(shot.x).toBeCloseTo(0);
    expect(shot.y).toBeCloseTo(0);
    expect(shot.z).toBeCloseTo(-1);
  });
});

describe("hitscan collision", () => {
  it("hits a wall and reports the impact point", async () => {
    const physics = await PhysicsWorld.create();
    const body = physics.world.createRigidBody(
      physics.rapier.RigidBodyDesc.fixed().setTranslation(0, 1.64, -4),
    );
    physics.world.createCollider(physics.rapier.ColliderDesc.cuboid(1.5, 1.5, 0.15), body);
    physics.step();

    const hit = castHitscan(physics, { x: 0, y: 1.64, z: 0 }, { x: 0, y: 0, z: -1 }, 20);
    expect(hit).not.toBeNull();
    expect(hit?.distance).toBeGreaterThan(3.7);
    expect(hit?.distance).toBeLessThan(4);
    expect(hit?.point.z).toBeLessThan(-3.7);
    physics.dispose();
  });

  it("misses when the ray is shorter than the target", async () => {
    const physics = await PhysicsWorld.create();
    const body = physics.world.createRigidBody(
      physics.rapier.RigidBodyDesc.fixed().setTranslation(0, 1.64, -8),
    );
    physics.world.createCollider(physics.rapier.ColliderDesc.cuboid(1, 1, 0.15), body);
    physics.step();
    expect(castHitscan(physics, { x: 0, y: 1.64, z: 0 }, { x: 0, y: 0, z: -1 }, 2)).toBeNull();
    expect(castHitscan(physics, { x: 0, y: 1.64, z: 0 }, { x: 1, y: 0, z: 0 }, 20)).toBeNull();
    physics.dispose();
  });
});

describe("weapon runtime", () => {
  it("consumes magazine ammo, respects fire rate, and reloads from reserve", async () => {
    const physics = await PhysicsWorld.create();
    const weapons = new WeaponSystem();
    weapons.load([kestrel, needle]);
    expect(weapons.enabled).toBe(true);
    expect(weapons.getActiveWeaponId()).toBe("kestrel");
    expect(weapons.hud()).toMatchObject({ magazine: 7, reserve: 35 });

    const eye = { x: 0, y: 1.64, z: 0 };
    const dt = 1 / 64;
    for (let i = 0; i < 50; i += 1) {
      weapons.tick(dt, idleIntent, standing, eye, physics);
    }

    weapons.tick(dt, { ...idleIntent, firePressed: true, fireHeld: true }, standing, eye, physics);
    expect(weapons.hud()?.magazine).toBe(6);

    weapons.tick(dt, { ...idleIntent, firePressed: true, fireHeld: true }, standing, eye, physics);
    expect(weapons.hud()?.magazine).toBe(6);

    const intervalTicks = Math.ceil(fireInterval(kestrel) / dt) + 1;
    for (let i = 0; i < intervalTicks; i += 1) {
      weapons.tick(dt, idleIntent, standing, eye, physics);
    }
    weapons.tick(dt, { ...idleIntent, firePressed: true, fireHeld: true }, standing, eye, physics);
    expect(weapons.hud()?.magazine).toBe(5);

    weapons.tick(dt, { ...idleIntent, reloadPressed: true }, standing, eye, physics);
    expect(weapons.hud()?.reloading).toBe(true);
    const reloadTicks = Math.ceil(kestrel.reloadSeconds / dt) + 2;
    for (let i = 0; i < reloadTicks; i += 1) {
      weapons.tick(dt, idleIntent, standing, eye, physics);
    }
    expect(weapons.hud()).toMatchObject({ magazine: 7, reserve: 33, reloading: false });
    physics.dispose();
  });

  it("switches to the second pistol slot", async () => {
    const physics = await PhysicsWorld.create();
    const weapons = new WeaponSystem();
    weapons.load([kestrel, needle]);
    weapons.tick(1 / 64, { ...idleIntent, slot: 2 }, standing, { x: 0, y: 1.64, z: 0 }, physics);
    expect(weapons.getActiveWeaponId()).toBe("needle");
    expect(weapons.hud()).toMatchObject({ name: "Needle", magazine: 8, reserve: 32 });
    physics.dispose();
  });
});

describe("arsenal definitions", () => {
  it("loads all eight weapon categories from data files", () => {
    const arsenal = JSON.parse(readFileSync("public/weapons/arsenal.json", "utf8")) as { weapons: string[] };
    expect(arsenal.weapons).toHaveLength(8);
    const vanguard = parseWeaponDefinition(
      JSON.parse(readFileSync("public/weapons/vanguard.json", "utf8")),
    );
    const breachlock = parseWeaponDefinition(
      JSON.parse(readFileSync("public/weapons/breachlock.json", "utf8")),
    );
    const cleaver = parseWeaponDefinition(JSON.parse(readFileSync("public/weapons/cleaver.json", "utf8")));
    expect(vanguard.fireMode).toBe("auto");
    expect(vanguard.category).toBe("assault_rifle");
    expect(breachlock.shotgun?.pellets).toBeGreaterThan(1);
    expect(cleaver.fireMode).toBe("melee");
    expect(cleaver.melee?.range).toBeGreaterThan(1);
  });
});
