import RAPIER from "@dimforge/rapier3d-compat";
import { TICK_DT } from "../../shared/constants";

export class PhysicsWorld {
  readonly rapier: typeof RAPIER;
  readonly world: RAPIER.World;

  private constructor(rapier: typeof RAPIER, world: RAPIER.World) {
    this.rapier = rapier;
    this.world = world;
  }

  static async create(): Promise<PhysicsWorld> {
    await RAPIER.init();
    const world = new RAPIER.World({ x: 0, y: -20.32, z: 0 });
    world.timestep = TICK_DT;
    return new PhysicsWorld(RAPIER, world);
  }

  step(): void {
    this.world.step();
  }

  dispose(): void {
    this.world.free();
  }
}
