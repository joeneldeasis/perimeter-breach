import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { compileMap } from "../src/engine/maps/compileMap";
import { DEV_YARD_MAP } from "../src/engine/maps/definitions/devYard";
import { SIROCCO_MAP } from "../src/engine/maps/definitions/sirocco";
import { buildNavMesh, findNavPath, navReachable, navWalkableCount } from "../src/engine/maps/NavMesh";
import { PhysicsWorld } from "../src/engine/physics/PhysicsWorld";
import { createStaticColliders } from "../src/engine/physics/StaticColliders";
import { PlayerController } from "../src/engine/player/PlayerController";

describe("sirocco map document", () => {
  it("defines two team spawns, two sites, and connecting routes", () => {
    expect(SIROCCO_MAP.spawns.filter((spawn) => spawn.team === "attack").length).toBeGreaterThan(0);
    expect(SIROCCO_MAP.spawns.filter((spawn) => spawn.team === "defend").length).toBeGreaterThan(0);
    expect(SIROCCO_MAP.sites.map((site) => site.id).sort()).toEqual(["site-a", "site-b"]);
    expect(SIROCCO_MAP.walls.some((wall) => wall.openings?.some((opening) => opening.kind === "arch"))).toBe(true);
    expect(SIROCCO_MAP.walls.some((wall) => wall.openings?.some((opening) => opening.kind === "door"))).toBe(true);
    expect(SIROCCO_MAP.stairs.length).toBeGreaterThan(0);
    expect(SIROCCO_MAP.props.some((prop) => prop.kind === "crate")).toBe(true);
  });

  it("builds a navmesh that connects spawns to both sites", () => {
    const compiled = compileMap(SIROCCO_MAP);
    const mesh = buildNavMesh(SIROCCO_MAP, compiled.colliders);
    expect(navWalkableCount(mesh)).toBeGreaterThan(400);
    const attack = SIROCCO_MAP.spawns.find((spawn) => spawn.team === "attack")!;
    const defend = SIROCCO_MAP.spawns.find((spawn) => spawn.team === "defend")!;
    expect(navReachable(mesh, attack.position, SIROCCO_MAP.sites[0].position)).toBe(true);
    expect(navReachable(mesh, attack.position, SIROCCO_MAP.sites[1].position)).toBe(true);
    expect(navReachable(mesh, defend.position, SIROCCO_MAP.sites[0].position)).toBe(true);
    expect(navReachable(mesh, attack.position, defend.position)).toBe(true);
    expect(findNavPath(mesh, { x: attack.position[0], z: attack.position[2] }, { x: defend.position[0], z: defend.position[2] }).length).toBeGreaterThan(4);
  });

  it("ships a GLB and a data-driven map file", () => {
    const glb = readFileSync("public/maps/sirocco/sirocco.glb");
    expect(glb.subarray(0, 4).toString()).toBe("glTF");
    const json = JSON.parse(readFileSync("public/maps/sirocco/sirocco.json", "utf8")) as {
      colliders: unknown[];
      sites: unknown[];
    };
    expect(json.colliders.length).toBeGreaterThan(40);
    expect(json.sites).toHaveLength(2);
  });
});

describe("dev yard", () => {
  it("stays smaller than the competitive map and remains navigable", () => {
    const compiled = compileMap(DEV_YARD_MAP);
    const mesh = buildNavMesh(DEV_YARD_MAP, compiled.colliders);
    expect(compiled.colliders.length).toBeLessThan(compileMap(SIROCCO_MAP).colliders.length);
    expect(navReachable(mesh, [0, 0.05, 9], [0, 0.95, -6.4])).toBe(true);
    const glb = readFileSync("public/maps/dev-yard/dev-yard.glb");
    expect(glb.byteLength).toBeLessThan(readFileSync("public/maps/sirocco/sirocco.glb").byteLength);
  });
});

describe("sirocco collision", () => {
  it("lets the player leave attack spawn without falling through the floor", async () => {
    const compiled = compileMap(SIROCCO_MAP);
    const physics = await PhysicsWorld.create();
    createStaticColliders(physics, compiled.colliders);
    const player = new PlayerController(physics, { x: -1.1, y: 0.05, z: 35.2 });
    const idle = { forward: 0, strafe: 0, jump: false, crouch: false, walk: false };
    for (let i = 0; i < 12; i += 1) {
      player.tick(idle, 0);
      physics.step();
    }
    for (let i = 0; i < 80; i += 1) {
      player.tick({ ...idle, forward: 1 }, 0);
      physics.step();
    }
    const snap = player.snapshot(0, 0, 1);
    player.dispose();
    physics.dispose();
    expect(snap.grounded).toBe(true);
    expect(snap.position.y).toBeGreaterThan(-0.05);
    expect(snap.position.z).toBeLessThan(32);
  });
});
