import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  applyAimError,
  chooseBehavior,
  DIFFICULTY,
  inFieldOfView,
  selectTarget,
  shouldReload,
} from "../src/shared/ai";
import { AiRuntime, THINK_BUDGET } from "../src/engine/ai/AiRuntime";
import { hasLineOfSight } from "../src/engine/ai/LineOfSight";
import { CombatSystem } from "../src/engine/combat/CombatSystem";
import { compileMap } from "../src/engine/maps/compileMap";
import { DEV_YARD_MAP } from "../src/engine/maps/definitions/devYard";
import { SIROCCO_MAP } from "../src/engine/maps/definitions/sirocco";
import { buildNavMesh, buildNavMeshFromBounds, buildOpenNavMesh, findNavPath } from "../src/engine/maps/NavMesh";
import { PhysicsWorld } from "../src/engine/physics/PhysicsWorld";
import { createStaticColliders } from "../src/engine/physics/StaticColliders";
import { parseWeaponDefinition } from "../src/engine/weapons/WeaponDefinition";

const kestrel = parseWeaponDefinition(JSON.parse(readFileSync("public/weapons/kestrel.json", "utf8")));
const needle = parseWeaponDefinition(JSON.parse(readFileSync("public/weapons/needle.json", "utf8")));

describe("difficulty and behaviors", () => {
  it("differentiates reaction time and never grants perfect aim", () => {
    expect(DIFFICULTY.easy.reactionSeconds).toBeGreaterThan(DIFFICULTY.normal.reactionSeconds);
    expect(DIFFICULTY.normal.reactionSeconds).toBeGreaterThan(DIFFICULTY.hard.reactionSeconds);
    expect(DIFFICULTY.hard.reactionSeconds).toBeGreaterThan(DIFFICULTY.expert.reactionSeconds);
    expect(DIFFICULTY.easy.aimError).toBeGreaterThan(DIFFICULTY.expert.aimError);
    for (const profile of Object.values(DIFFICULTY)) {
      expect(profile.aimError).toBeGreaterThan(0);
      expect(profile.reactionSeconds).toBeGreaterThan(0);
    }
  });

  it("selects patrol, engage, reload, retreat, and pursuit from state", () => {
    expect(
      chooseBehavior({
        alive: true,
        health: 100,
        magazine: 7,
        reserve: 20,
        reloading: false,
        hasLos: false,
        hasTarget: false,
        hasLastKnown: false,
        recentlyHurt: false,
        allyContact: false,
      }),
    ).toBe("patrol");
    expect(
      chooseBehavior({
        alive: true,
        health: 100,
        magazine: 7,
        reserve: 20,
        reloading: false,
        hasLos: true,
        hasTarget: true,
        hasLastKnown: true,
        recentlyHurt: false,
        allyContact: false,
      }),
    ).toBe("engage");
    expect(
      chooseBehavior({
        alive: true,
        health: 100,
        magazine: 0,
        reserve: 12,
        reloading: false,
        hasLos: true,
        hasTarget: true,
        hasLastKnown: true,
        recentlyHurt: false,
        allyContact: false,
      }),
    ).toBe("reload");
    expect(
      chooseBehavior({
        alive: true,
        health: 20,
        magazine: 4,
        reserve: 12,
        reloading: false,
        hasLos: true,
        hasTarget: true,
        hasLastKnown: true,
        recentlyHurt: true,
        allyContact: false,
      }),
    ).toBe("retreat");
    expect(
      chooseBehavior({
        alive: true,
        health: 80,
        magazine: 6,
        reserve: 12,
        reloading: false,
        hasLos: false,
        hasTarget: true,
        hasLastKnown: true,
        recentlyHurt: false,
        allyContact: true,
      }),
    ).toBe("pursue");
  });

  it("ignores teammates and prefers visible enemies", () => {
    const target = selectTarget("bot-1", "attack", { x: 0, y: 0, z: 0 }, [
      { id: "ally", team: "attack", alive: true, position: { x: 0, y: 0, z: -2 }, visible: true },
      { id: "far", team: "defend", alive: true, position: { x: 0, y: 0, z: -18 }, visible: true },
      { id: "hidden", team: "defend", alive: true, position: { x: 1, y: 0, z: -3 }, visible: false },
    ]);
    expect(target).toBe("far");
  });

  it("requires a facing cone and applies non-zero aim error", () => {
    expect(inFieldOfView(0, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -4 }, 80)).toBe(true);
    expect(inFieldOfView(0, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 4 }, 80)).toBe(false);
    const aimed = applyAimError({ x: 0, y: 0, z: -1 }, 0.08, () => 1);
    expect(aimed.x === 0 && aimed.z === -1).toBe(false);
    expect(shouldReload(0, 7, 14, true)).toBe(true);
    expect(shouldReload(6, 7, 14, true)).toBe(false);
  });
});

describe("navigation and line of sight", () => {
  it("finds a walkable path between Sirocco spawns", () => {
    const compiled = compileMap(SIROCCO_MAP);
    const mesh = buildNavMesh(SIROCCO_MAP, compiled.colliders);
    const path = findNavPath(mesh, { x: -1.1, z: 35.2 }, { x: -1.1, z: -35.2 });
    expect(path.length).toBeGreaterThan(4);
    expect(path[0].z).toBeGreaterThan(30);
    expect(path[path.length - 1].z).toBeLessThan(-30);
  });

  it("blocks sight through a wall and allows a clear lane", async () => {
    const physics = await PhysicsWorld.create();
    createStaticColliders(physics, [
      { id: "floor", min: [-8, -0.4, -8], max: [8, 0, 8] },
      { id: "wall", min: [-2, 0, -1.2], max: [2, 3, -0.8] },
    ]);
    physics.step();
    expect(hasLineOfSight(physics, { x: 0, y: 1.55, z: 2 }, { x: 0, y: 1.55, z: -2 }, 20)).toBe(false);
    expect(hasLineOfSight(physics, { x: 4, y: 1.55, z: 2 }, { x: 4, y: 1.55, z: -2 }, 20)).toBe(true);
    physics.dispose();
  });
});

describe("bot runtime", () => {
  it("spawns at least ten bots and budgets expensive thinking", async () => {
    const compiled = compileMap(DEV_YARD_MAP);
    const physics = await PhysicsWorld.create();
    createStaticColliders(physics, compiled.colliders);
    physics.step();
    const combat = new CombatSystem({ position: { x: 0, y: 0.05, z: 9 }, yaw: 0 }, "bots");
    combat.setWeapons([kestrel, needle]);
    const ai = new AiRuntime();
    ai.start({
      combat,
      physics,
      navmesh: buildNavMesh(DEV_YARD_MAP, compiled.colliders),
      spawns: DEV_YARD_MAP.spawns,
      weapons: [kestrel, needle],
      difficulty: "normal",
    });
    expect(ai.agentCount).toBeGreaterThanOrEqual(10);
    expect(combat.combatants().length).toBeGreaterThanOrEqual(11);
    expect(combat.combatants().some((entry) => entry.id === "dummy-sentry")).toBe(false);

    const start = ai.botsSnapshot().map((bot) => ({ id: bot.id, x: bot.position.x, z: bot.position.z }));
    for (let i = 0; i < 48; i += 1) {
      combat.tick(1 / 64, physics, { x: 0, y: 1.64, z: 9 });
      ai.update(1 / 64);
      expect(ai.lastThinkCount).toBeLessThanOrEqual(THINK_BUDGET);
      physics.step();
    }
    const moved = ai.botsSnapshot().some((bot) => {
      const origin = start.find((entry) => entry.id === bot.id);
      return origin ? Math.hypot(bot.position.x - origin.x, bot.position.z - origin.z) > 0.4 : false;
    });
    expect(moved).toBe(true);
    ai.dispose();
    physics.dispose();
  });

  it("does not fire through walls or before the reaction delay", async () => {
    const physics = await PhysicsWorld.create();
    const boxes = [
      { id: "floor", min: [-10, -0.4, -10] as [number, number, number], max: [10, 0, 10] as [number, number, number] },
      { id: "wall", min: [-10, 0, -0.3] as [number, number, number], max: [10, 3, 0.3] as [number, number, number] },
    ];
    createStaticColliders(physics, boxes);
    physics.step();
    const combat = new CombatSystem({ position: { x: 0, y: 0.05, z: 4 }, yaw: Math.PI }, "bots");
    combat.setWeapons([needle]);
    const ai = new AiRuntime();
    ai.start({
      combat,
      physics,
      navmesh: buildNavMeshFromBounds([-10, -1, -10], [10, 4, 10], boxes),
      spawns: [
        { id: "attack", team: "attack", position: [0, 0.05, 4], yaw: 0 },
        { id: "defend", team: "defend", position: [0, 0.05, -4], yaw: Math.PI },
      ],
      weapons: [needle],
      difficulty: "expert",
      count: 10,
    });

    for (let i = 0; i < 64 * 8; i += 1) {
      combat.syncLocalPose({ x: 0, y: 0.05, z: 4 }, Math.PI, "stand");
      combat.tick(1 / 64, physics, { x: 0, y: 1.64, z: 4 });
      ai.update(1 / 64);
      physics.step();
    }
    expect(combat.hud().health).toBe(100);
    expect(combat.recentDamage().some((event) => event.victimId === "local")).toBe(false);

    const open = await PhysicsWorld.create();
    createStaticColliders(open, [{ id: "floor", min: [-10, -0.4, -10], max: [10, 0, 10] }]);
    open.step();
    const openCombat = new CombatSystem({ position: { x: 0, y: 0.05, z: 3 }, yaw: Math.PI }, "bots");
    openCombat.setWeapons([needle]);
    const openAi = new AiRuntime();
    openAi.start({
      combat: openCombat,
      physics: open,
      navmesh: buildOpenNavMesh(-10, 10, -10, 10, 0.05),
      spawns: [
        { id: "attack", team: "attack", position: [4, 0.05, 3], yaw: Math.PI },
        { id: "defend", team: "defend", position: [0, 0.05, -3], yaw: 0 },
      ],
      weapons: [needle],
      difficulty: "easy",
    });
    for (let i = 0; i < 6; i += 1) {
      openCombat.syncLocalPose({ x: 0, y: 0.05, z: 3 }, Math.PI, "stand");
      openCombat.tick(1 / 64, open, { x: 0, y: 1.64, z: 3 });
      openAi.update(1 / 64);
      open.step();
    }
    expect(openAi.botsSnapshot().every((bot) => bot.magazine === bot.magazineSize)).toBe(true);

    openAi.dispose();
    open.dispose();
    ai.dispose();
    physics.dispose();
  });
});
