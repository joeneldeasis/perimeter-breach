import { performance } from "node:perf_hooks";
import RAPIER from "@dimforge/rapier3d-compat";
import { MOVEMENT_RANGE } from "../src/engine/maps/MovementRange.ts";
import { buildNavMeshFromBounds } from "../src/engine/maps/NavMesh.ts";
import { findNavPath } from "../src/engine/maps/NavMesh.ts";

function boxesFromMap() {
  return MOVEMENT_RANGE.brushes.map((brush) => ({
    id: brush.id,
    min: [
      brush.position[0] - brush.size[0] / 2,
      brush.position[1] - brush.size[1] / 2,
      brush.position[2] - brush.size[2] / 2,
    ],
    max: [
      brush.position[0] + brush.size[0] / 2,
      brush.position[1] + brush.size[1] / 2,
      brush.position[2] + brush.size[2] / 2,
    ],
  }));
}

function time(label, iterations, fn) {
  const start = performance.now();
  for (let i = 0; i < iterations; i += 1) {
    fn(i);
  }
  const elapsed = performance.now() - start;
  return {
    label,
    iterations,
    totalMs: elapsed,
    perCallMs: elapsed / iterations,
  };
}

await RAPIER.init();
const world = new RAPIER.World({ x: 0, y: -20.32, z: 0 });
world.timestep = 1 / 64;
for (const brush of MOVEMENT_RANGE.brushes) {
  const body = world.createRigidBody(
    RAPIER.RigidBodyDesc.fixed().setTranslation(brush.position[0], brush.position[1], brush.position[2]),
  );
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(brush.size[0] / 2, brush.size[1] / 2, brush.size[2] / 2),
    body,
  );
}

const boxes = boxesFromMap();
const navStart = performance.now();
const navmesh = buildNavMeshFromBounds([-28, -1, -28], [28, 8, 28], boxes);
const navBuildMs = performance.now() - navStart;

const physicsStep = time("rapier movement-range step", 640, () => {
  world.step();
});

const pathfind = time("movement-range A* pathfind", 200, (i) => {
  findNavPath(navmesh, { x: 0, z: 20 }, { x: (i % 20) - 10, z: (i % 17) - 8 });
});

const los = time("rapier line-of-sight ray", 2000, (i) => {
  const ray = new RAPIER.Ray({ x: 0, y: 1.55, z: 20 }, { x: 0, y: 0, z: -1 });
  world.castRayAndGetNormal(ray, 40 + (i % 5), true);
});

const allocations = time("combatant-array allocation", 10000, () => {
  const list = [];
  for (let i = 0; i < 11; i += 1) {
    list.push({
      id: `bot-${i}`,
      pose: { position: { x: i, y: 0, z: i }, yaw: 0, stance: "stand" },
    });
  }
  return list.map((entry) => ({ ...entry, pose: { ...entry.pose } }));
});

const report = {
  recordedAt: new Date().toISOString(),
  host: "Cloud Agent VM CPU microbenchmark; not the Ryzen 7 7735HS target",
  navBuildMs,
  walkableCells: navmesh.walkable.reduce((sum, value) => sum + value, 0),
  navCells: navmesh.walkable.length,
  measurements: [physicsStep, pathfind, los, allocations],
};

console.log(JSON.stringify(report, null, 2));
world.free();
