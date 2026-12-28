import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FOUNDRY_MAP } from "../src/engine/maps/foundry/foundryDocument";
import { buildNavMesh, navReachable, navWalkableCount } from "../src/engine/maps/NavMesh";
import { PhysicsWorld } from "../src/engine/physics/PhysicsWorld";
import { createStaticColliders } from "../src/engine/physics/StaticColliders";
import { PlayerController } from "../src/engine/player/PlayerController";
import { DEFAULT_MATCH_CONFIG, MATCH_MAPS } from "../src/shared/match";

describe("foundry production map", () => {
  it("is the default deathmatch map and keeps Movement Range off the match list", () => {
    expect(DEFAULT_MATCH_CONFIG.mapId).toBe("foundry");
    expect(MATCH_MAPS.some((map) => map.id === "foundry")).toBe(true);
    expect(MATCH_MAPS.map((map) => map.id as string)).not.toContain("movement-range");
  });

  it("authors modular visuals, separate collision, and twelve spawns", () => {
    expect(FOUNDRY_MAP.modules.length).toBeGreaterThan(280);
    expect(FOUNDRY_MAP.surfaces.length).toBeGreaterThan(8);
    expect(FOUNDRY_MAP.colliders.length).toBeGreaterThan(80);
    expect(FOUNDRY_MAP.spawns.length).toBeGreaterThanOrEqual(12);
    expect(FOUNDRY_MAP.spawns.filter((spawn) => spawn.team === "attack").length).toBeGreaterThanOrEqual(6);
    expect(FOUNDRY_MAP.spawns.filter((spawn) => spawn.team === "defend").length).toBeGreaterThanOrEqual(6);
    expect(FOUNDRY_MAP.views.map((view) => view.id)).toEqual([
      "view-yard",
      "view-hall",
      "view-west",
      "view-dock",
      "view-mezz",
    ]);
    expect(FOUNDRY_MAP.spawns.some((spawn) => spawn.id.startsWith("view-"))).toBe(false);
    const json = JSON.parse(readFileSync("public/maps/foundry/foundry.json", "utf8")) as {
      modules: unknown[];
      colliders: unknown[];
    };
    expect(json.modules.length).toBe(FOUNDRY_MAP.modules.length);
    expect(json.colliders.length).toBe(FOUNDRY_MAP.colliders.length);
  });

  it("connects yard, hall, wings, alley, dock, and mezzanine on the navmesh", () => {
    const mesh = buildNavMesh(FOUNDRY_MAP, FOUNDRY_MAP.colliders, 4.2);
    expect(navWalkableCount(mesh)).toBeGreaterThan(800);
    const yard = FOUNDRY_MAP.spawns.find((spawn) => spawn.id === "attack-yard-c")!;
    const hall: [number, number, number] = [0, 0.05, 0];
    const west = FOUNDRY_MAP.spawns.find((spawn) => spawn.id === "defend-west")!;
    const alley = FOUNDRY_MAP.spawns.find((spawn) => spawn.id === "defend-alley-n")!;
    const dock = FOUNDRY_MAP.spawns.find((spawn) => spawn.id === "attack-dock")!;
    const mezz = FOUNDRY_MAP.spawns.find((spawn) => spawn.id === "defend-mezz")!;
    expect(navReachable(mesh, yard.position, hall)).toBe(true);
    expect(navReachable(mesh, hall, west.position)).toBe(true);
    expect(navReachable(mesh, hall, alley.position)).toBe(true);
    expect(navReachable(mesh, hall, dock.position)).toBe(true);
    expect(navReachable(mesh, hall, mezz.position)).toBe(true);
  });

  it("keeps a player on the hall floor after walking forward", async () => {
    const physics = await PhysicsWorld.create();
    createStaticColliders(physics, FOUNDRY_MAP.colliders);
    const player = new PlayerController(physics, { x: 0, y: 0.05, z: 2 });
    const idle = { forward: 0, strafe: 0, jump: false, crouch: false, walk: false };
    for (let i = 0; i < 12; i += 1) {
      player.tick(idle, 0);
      physics.step();
    }
    for (let i = 0; i < 40; i += 1) {
      player.tick({ ...idle, forward: 1 }, 0);
      physics.step();
    }
    const snap = player.snapshot(0, 0, 1);
    player.dispose();
    physics.dispose();
    expect(snap.grounded).toBe(true);
    expect(snap.position.y).toBeGreaterThan(-0.05);
  });
});
