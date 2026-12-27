import RAPIER from "@dimforge/rapier3d-compat";
import { TICK_DT } from "../../shared/constants";
import { EngineError } from "../core/EngineError";

export class PhysicsWorld {
  readonly rapier: typeof RAPIER;
  readonly world: RAPIER.World;

  private constructor(rapier: typeof RAPIER, world: RAPIER.World) {
    this.rapier = rapier;
    this.world = world;
  }

  static async create(): Promise<PhysicsWorld> {
    try {
      await RAPIER.init();
      const world = new RAPIER.World({ x: 0, y: -20.32, z: 0 });
      world.timestep = TICK_DT;
      return new PhysicsWorld(RAPIER, world);
    } catch (cause) {
      throw new EngineError("physics_init", "Failed to initialize Rapier physics.", cause);
    }
  }

  step(): void {
    this.world.step();
  }

  dispose(): void {
    this.world.free();
  }
}
