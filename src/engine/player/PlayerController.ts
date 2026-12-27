import type RAPIER from "@dimforge/rapier3d-compat";
import { MOVE, PLAYER, TICK_DT } from "../../shared/constants";
import { copyVec3, length2, lerp, lerpVec3, type Vec3 } from "../../shared/math";
import type { MoveIntent, PlayerSnapshot, Stance } from "../../shared/types";
import type { PhysicsWorld } from "../physics/PhysicsWorld";
import { integrateMovement, type MoveState } from "./movement";

export class PlayerController {
  readonly body: RAPIER.RigidBody;
  readonly collider: RAPIER.Collider;
  private readonly controller: RAPIER.KinematicCharacterController;
  private readonly physics: PhysicsWorld;
  private readonly previousPosition: Vec3;
  private readonly currentPosition: Vec3;
  private readonly moveState: MoveState;
  private eyeHeight: number = PLAYER.standEye;
  private crouchHeld = false;

  constructor(physics: PhysicsWorld, spawn: Vec3) {
    this.physics = physics;
    this.currentPosition = copyVec3(spawn);
    this.previousPosition = copyVec3(spawn);
    this.moveState = {
      velocity: { x: 0, y: 0, z: 0 },
      grounded: false,
      stance: "stand",
    };

    this.body = physics.world.createRigidBody(
      physics.rapier.RigidBodyDesc.kinematicPositionBased().setTranslation(
        spawn.x,
        spawn.y + this.capsuleCenterY("stand"),
        spawn.z,
      ),
    );
    this.collider = physics.world.createCollider(
      physics.rapier.ColliderDesc.capsule(PLAYER.standHalfHeight, PLAYER.radius).setFriction(0),
      this.body,
    );

    this.controller = physics.world.createCharacterController(0.02);
    this.controller.enableAutostep(MOVE.stepHeight, 0.2, true);
    this.controller.enableSnapToGround(0.35);
    this.controller.setMaxSlopeClimbAngle((MOVE.maxSlopeClimbDeg * Math.PI) / 180);
    this.controller.setMinSlopeSlideAngle((38 * Math.PI) / 180);
    this.controller.setApplyImpulsesToDynamicBodies(true);
  }

  tick(intent: MoveIntent, yaw: number): void {
    this.previousPosition.x = this.currentPosition.x;
    this.previousPosition.y = this.currentPosition.y;
    this.previousPosition.z = this.currentPosition.z;

    this.updateStance(intent.crouch);
    integrateMovement(this.moveState, intent, yaw, TICK_DT);

    const desired = {
      x: this.moveState.velocity.x * TICK_DT,
      y: this.moveState.velocity.y * TICK_DT,
      z: this.moveState.velocity.z * TICK_DT,
    };

    this.controller.computeColliderMovement(this.collider, desired);
    const movement = this.controller.computedMovement();
    const grounded = this.controller.computedGrounded();

    const translation = this.body.translation();
    const next = {
      x: translation.x + movement.x,
      y: translation.y + movement.y,
      z: translation.z + movement.z,
    };
    this.body.setNextKinematicTranslation(next);

    if (Math.abs(desired.x) > 1e-6) {
      this.moveState.velocity.x = movement.x / TICK_DT;
    }
    if (Math.abs(desired.z) > 1e-6) {
      this.moveState.velocity.z = movement.z / TICK_DT;
    }
    if (grounded && this.moveState.velocity.y < 0) {
      this.moveState.velocity.y = 0;
    } else if (!grounded) {
      this.moveState.velocity.y = movement.y / TICK_DT;
    }

    this.moveState.grounded = grounded;
    this.syncFeetFromBody(next);
    this.eyeHeight = lerp(
      this.eyeHeight,
      this.moveState.stance === "crouch" ? PLAYER.crouchEye : PLAYER.standEye,
      0.35,
    );
  }

  snapshot(yaw: number, pitch: number, alpha: number): PlayerSnapshot {
    const position = lerpVec3(this.previousPosition, this.currentPosition, alpha);
    return {
      position,
      velocity: copyVec3(this.moveState.velocity),
      yaw,
      pitch,
      grounded: this.moveState.grounded,
      stance: this.moveState.stance,
      eyeHeight: this.eyeHeight,
      speed: length2(this.moveState.velocity.x, this.moveState.velocity.z),
    };
  }

  dispose(): void {
    this.physics.world.removeCharacterController(this.controller);
    this.physics.world.removeCollider(this.collider, true);
    this.physics.world.removeRigidBody(this.body);
  }

  private updateStance(wantsCrouch: boolean): void {
    if (wantsCrouch) {
      this.setStance("crouch");
      this.crouchHeld = true;
      return;
    }

    if (this.crouchHeld && this.canStand()) {
      this.setStance("stand");
      this.crouchHeld = false;
    } else if (this.crouchHeld) {
      this.moveState.stance = "crouch";
    }
  }

  private setStance(stance: Stance): void {
    if (this.moveState.stance === stance) {
      return;
    }

    const previousCenter = this.capsuleCenterY(this.moveState.stance);
    this.moveState.stance = stance;
    const nextHalf =
      stance === "crouch" ? PLAYER.crouchHalfHeight : PLAYER.standHalfHeight;
    this.collider.setHalfHeight(nextHalf);

    const translation = this.body.translation();
    const nextCenter = this.capsuleCenterY(stance);
    const adjusted = {
      x: translation.x,
      y: translation.y + (nextCenter - previousCenter),
      z: translation.z,
    };
    this.body.setTranslation(adjusted, true);
    this.syncFeetFromBody(adjusted);
  }

  private canStand(): boolean {
    const feet = this.currentPosition;
    const standCenter = {
      x: feet.x,
      y: feet.y + this.capsuleCenterY("stand"),
      z: feet.z,
    };
    const shape = new this.physics.rapier.Capsule(PLAYER.standHalfHeight, PLAYER.radius * 0.95);
    const hit = this.physics.world.intersectionWithShape(
      standCenter,
      { x: 0, y: 0, z: 0, w: 1 },
      shape,
      undefined,
      undefined,
      this.collider,
      this.body,
    );
    return hit === null;
  }

  private capsuleCenterY(stance: Stance): number {
    const half = stance === "crouch" ? PLAYER.crouchHalfHeight : PLAYER.standHalfHeight;
    return half + PLAYER.radius;
  }

  private syncFeetFromBody(center: Vec3): void {
    this.currentPosition.x = center.x;
    this.currentPosition.y = center.y - this.capsuleCenterY(this.moveState.stance);
    this.currentPosition.z = center.z;
  }
}
