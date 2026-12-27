import { describe, expect, it } from "vitest";
import {
  applyDamage,
  buildHitboxes,
  computeHitDamage,
  createCombatant,
  falloffMultiplier,
  parseDamageProfile,
  raycastHitboxes,
  resolveCharacterHit,
} from "../src/shared/combat";
import { CombatSystem } from "../src/engine/combat/CombatSystem";
import { PhysicsWorld } from "../src/engine/physics/PhysicsWorld";
import { parseWeaponDefinition } from "../src/engine/weapons/WeaponDefinition";
import { readFileSync } from "node:fs";

const kestrel = parseWeaponDefinition(JSON.parse(readFileSync("public/weapons/kestrel.json", "utf8")));

const attacker = createCombatant({
  id: "local",
  name: "You",
  team: "attack",
  pose: { position: { x: 0, y: 0, z: 0 }, yaw: 0, stance: "stand" },
});

describe("hitboxes", () => {
  it("builds head, torso, arm, and leg zones", () => {
    const zones = new Set(buildHitboxes(attacker.pose).map((box) => box.zone));
    expect([...zones].sort()).toEqual(["arm", "head", "leg", "torso"]);
  });

  it("hits the head when aiming at standing eye height", () => {
    const hit = raycastHitboxes(
      { x: 0, y: 1.68, z: 2 },
      { x: 0, y: 0, z: -1 },
      10,
      "dummy",
      { position: { x: 0, y: 0, z: 0 }, yaw: 0, stance: "stand" },
    );
    expect(hit?.zone).toBe("head");
  });

  it("hits the torso when aiming at chest height", () => {
    const hit = raycastHitboxes(
      { x: 0, y: 1.22, z: 2 },
      { x: 0, y: 0, z: -1 },
      10,
      "dummy",
      { position: { x: 0, y: 0, z: 0 }, yaw: 0, stance: "stand" },
    );
    expect(hit?.zone).toBe("torso");
  });
});

describe("damage math", () => {
  it("applies zone multipliers and distance falloff", () => {
    const profile = kestrel.combat;
    expect(computeHitDamage(profile, "head", 4)).toBeGreaterThan(computeHitDamage(profile, "torso", 4));
    expect(falloffMultiplier(profile, 4)).toBe(1);
    expect(falloffMultiplier(profile, profile.falloffEnd + 1)).toBe(profile.minFalloff);
    expect(computeHitDamage(profile, "torso", profile.falloffEnd + 4)).toBeLessThan(
      computeHitDamage(profile, "torso", 4),
    );
  });

  it("lets armor absorb part of a hit", () => {
    const victim = createCombatant({
      id: "dummy",
      name: "Dummy",
      team: "defend",
      pose: { position: { x: 0, y: 0, z: -4 }, yaw: 0, stance: "stand" },
    });
    const result = applyDamage({
      attacker,
      victim,
      weaponId: "kestrel",
      profile: kestrel.combat,
      zone: "torso",
      distance: 4,
      friendlyFire: false,
    });
    expect(result.event.healthDamage).toBeGreaterThan(0);
    expect(result.event.armorDamage).toBeGreaterThan(0);
    expect(result.victim.health).toBeLessThan(100);
    expect(result.victim.armor).toBeLessThan(100);
  });

  it("blocks friendly fire and spawn protection", () => {
    const teammate = createCombatant({
      id: "ally",
      name: "Ally",
      team: "attack",
      pose: attacker.pose,
    });
    const friendly = applyDamage({
      attacker,
      victim: teammate,
      weaponId: "kestrel",
      profile: kestrel.combat,
      zone: "torso",
      distance: 3,
      friendlyFire: false,
    });
    expect(friendly.event.blockedByFriendlyFire).toBe(true);
    expect(friendly.victim.health).toBe(100);

    const protectedVictim = createCombatant({
      id: "dummy",
      name: "Dummy",
      team: "defend",
      pose: attacker.pose,
      spawnProtection: 2,
    });
    const blocked = applyDamage({
      attacker,
      victim: protectedVictim,
      weaponId: "kestrel",
      profile: kestrel.combat,
      zone: "head",
      distance: 3,
      friendlyFire: false,
    });
    expect(blocked.event.blockedByProtection).toBe(true);
    expect(blocked.victim.alive).toBe(true);
  });

  it("kills when health reaches zero and records the zone", () => {
    const victim = createCombatant({
      id: "dummy",
      name: "Dummy",
      team: "defend",
      pose: attacker.pose,
      health: 20,
      armor: 0,
    });
    const result = applyDamage({
      attacker,
      victim,
      weaponId: "kestrel",
      profile: parseDamageProfile(undefined, 52),
      zone: "head",
      distance: 2,
      friendlyFire: false,
    });
    expect(result.event.killed).toBe(true);
    expect(result.event.headshot).toBe(true);
    expect(result.victim.alive).toBe(false);
  });
});

describe("hit detection", () => {
  it("prefers a closer character hit over empty space and ignores the shooter", () => {
    const dummy = createCombatant({
      id: "dummy",
      name: "Dummy",
      team: "defend",
      pose: { position: { x: 0, y: 0, z: -4 }, yaw: 0, stance: "stand" },
    });
    const hit = resolveCharacterHit(
      { x: 0, y: 1.22, z: 0 },
      { x: 0, y: 0, z: -1 },
      20,
      null,
      "local",
      [attacker, dummy],
    );
    expect(hit?.combatantId).toBe("dummy");
    expect(hit?.zone).toBe("torso");
  });

  it("lets a nearer wall block the character", () => {
    const dummy = createCombatant({
      id: "dummy",
      name: "Dummy",
      team: "defend",
      pose: { position: { x: 0, y: 0, z: -4 }, yaw: 0, stance: "stand" },
    });
    const hit = resolveCharacterHit(
      { x: 0, y: 1.22, z: 0 },
      { x: 0, y: 0, z: -1 },
      20,
      1.5,
      "local",
      [attacker, dummy],
    );
    expect(hit).toBeNull();
  });
});

describe("combat runtime", () => {
  it("spawns practice targets and respawns the local player after death", async () => {
    const physics = await PhysicsWorld.create();
    physics.step();
    const combat = new CombatSystem({ position: { x: 0, y: 0, z: 0 }, yaw: 0 });
    combat.setWeapons([kestrel]);
    expect(combat.combatants().length).toBeGreaterThan(3);
    expect(combat.hud().health).toBe(100);

    const dummy = combat.combatants().find((entry) => entry.id === "dummy-stationary");
    expect(dummy).toBeTruthy();
    const shot = combat.resolvePlayerShot({
      weaponId: "kestrel",
      origin: { x: dummy!.pose.position.x, y: 1.22, z: dummy!.pose.position.z + 2 },
      direction: { x: 0, y: 0, z: -1 },
      hit: null,
      damage: 52,
    });
    expect(shot.damage?.victimId).toBe("dummy-stationary");
    expect(shot.damage?.healthDamage).toBeGreaterThan(0);

    const sentry = combat.combatants().find((entry) => entry.id === "dummy-sentry");
    expect(sentry).toBeTruthy();

    for (let i = 0; i < 64 * 12; i += 1) {
      combat.syncLocalPose({ x: 0, y: 0, z: 0 }, 0, "stand");
      combat.tick(1 / 64, physics, { x: 0, y: 1.64, z: 0 });
      combat.consumeRespawn();
      if (!combat.localAlive()) {
        break;
      }
    }
    expect(combat.localAlive()).toBe(false);
    expect(combat.hud().killFeed.length).toBeGreaterThan(0);

    for (let i = 0; i < 64 * 4; i += 1) {
      combat.tick(1 / 64, physics, { x: 0, y: 1.64, z: 0 });
    }
    const respawn = combat.consumeRespawn();
    expect(combat.localAlive()).toBe(true);
    expect(respawn).not.toBeNull();
    expect(combat.hud().spawnProtected).toBe(true);
    physics.dispose();
  });
});
