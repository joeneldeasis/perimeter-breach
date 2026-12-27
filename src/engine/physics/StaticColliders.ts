import type RAPIER from "@dimforge/rapier3d-compat";
import type { CollisionBox } from "../maps/mapDocument";
import type { PhysicsWorld } from "./PhysicsWorld";

export function createStaticColliders(physics: PhysicsWorld, boxes: CollisionBox[]): RAPIER.Collider[] {
  return boxes.map((box) => {
    const hx = (box.max[0] - box.min[0]) / 2;
    const hy = (box.max[1] - box.min[1]) / 2;
    const hz = (box.max[2] - box.min[2]) / 2;
    const body = physics.world.createRigidBody(
      physics.rapier.RigidBodyDesc.fixed().setTranslation(
        box.min[0] + hx,
        box.min[1] + hy,
        box.min[2] + hz,
      ),
    );
    return physics.world.createCollider(
      physics.rapier.ColliderDesc.cuboid(hx, hy, hz).setFriction(0.9),
      body,
    );
  });
}
