import type RAPIER from "@dimforge/rapier3d-compat";
import { MOVE, PLAYER, TICK_DT } from "../../shared/constants";
import { copyVec3, expSmooth, length2, length3, lerp, lerpVec3, type Vec3 } from "../../shared/math";
import type { FootstepEvent, MoveIntent, PlayerSnapshot, Stance } from "../../shared/types";
import type { PhysicsWorld } from "../physics/PhysicsWorld";
import { FootstepTracker } from "./FootstepTracker";
import { HeadBob } from "./HeadBob";
import { integrateMovement, type MoveState } from "./movement";

export class PlayerController {
  readonly body: RAPIER.RigidBody;
  readonly collider: RAPIER.Collider;
  readonly footsteps = new FootstepTracker();
  private readonly controller: RAPIER.KinematicCharacterController;
  private readonly physics: PhysicsWorld;
  private readonly previousPosition: Vec3;
  private readonly currentPosition: Vec3;
  private readonly moveState: MoveState;
  private readonly headBob = new HeadBob();
  private readonly spawn: Vec3;
  private previousEyeHeight: number = PLAYER.standEye;
  private eyeHeight: number = PLAYER.standEye;
  private crouchHeld = false;
  private jumpLocked = false;
  private walking = false;
  private headBobEnabled = true;
  private speedScale = 1;

  constructor(physics: PhysicsWorld, spawn: Vec3) {
    this.physics = physics;
    this.spawn = copyVec3(spawn);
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
      physics.rapier.ColliderDesc.capsule(PLAYER.standHalfHeight, PLAYER.radius)
        .setFriction(0)
        .setRestitution(0),
      this.body,
    );

    this.controller = physics.world.createCharacterController(0.02);
    this.controller.enableAutostep(MOVE.stepHeight, 0.2, true);
    this.controller.enableSnapToGround(0.35);
    this.controller.setMaxSlopeClimbAngle((MOVE.maxSlopeClimbDeg * Math.PI) / 180);
    this.controller.setMinSlopeSlideAngle((38 * Math.PI) / 180);
    this.controller.setApplyImpulsesToDynamicBodies(true);
  }

  setHeadBobEnabled(enabled: boolean): void {
    this.headBobEnabled = enabled;
  }

  setSpeedScale(scale: number): void {
    this.speedScale = Math.max(0.25, Math.min(1.25, scale));
  }

  onFootstep(listener: (event: FootstepEvent) => void): () => void {
    return this.footsteps.onFootstep(listener);
  }

  tick(intent: MoveIntent, yaw: number): void {
    this.previousPosition.x = this.currentPosition.x;
    this.previousPosition.y = this.currentPosition.y;
    this.previousPosition.z = this.currentPosition.z;
    this.previousEyeHeight = this.eyeHeight;
    this.walking = intent.walk;

    if (!intent.jump) {
      this.jumpLocked = false;
    }

    this.updateStance(intent.crouch);
    const gatedIntent = { ...intent, jump: intent.jump && !this.jumpLocked };
    const jumped = integrateMovement(this.moveState, gatedIntent, yaw, TICK_DT, this.speedScale);
    if (jumped) {
      this.jumpLocked = true;
    }

    this.moveWithSubsteps();
    this.recoverIfFallen();

    const speed = length2(this.moveState.velocity.x, this.moveState.velocity.z);
    this.footsteps.update(
      TICK_DT,
      this.moveState.grounded,
      speed,
      this.moveState.stance,
      this.walking,
      this.currentPosition,
    );
    this.headBob.update(
      TICK_DT,
      this.headBobEnabled,
      this.moveState.grounded,
      speed,
      this.moveState.stance,
    );

    const targetEye = this.moveState.stance === "crouch" ? PLAYER.crouchEye : PLAYER.standEye;
    this.eyeHeight = expSmooth(this.eyeHeight, targetEye, MOVE.eyeTransitionRate, TICK_DT);
  }

  applyNetworkCorrection(feet: Vec3, velocity: Vec3, stance: Stance): void {
    this.moveState.velocity = copyVec3(velocity);
    this.moveState.stance = stance;
    this.currentPosition.x = feet.x;
    this.currentPosition.y = feet.y;
    this.currentPosition.z = feet.z;
    this.previousPosition.x = feet.x;
    this.previousPosition.y = feet.y;
    this.previousPosition.z = feet.z;
    const center = {
      x: feet.x,
      y: feet.y + this.capsuleCenterY(stance),
      z: feet.z,
    };
    this.body.setTranslation(center, true);
    this.body.setNextKinematicTranslation(center);
  }

  respawn(feet: Vec3): void {
    this.spawn.x = feet.x;
    this.spawn.y = feet.y;
    this.spawn.z = feet.z;
    this.moveState.velocity = { x: 0, y: 0, z: 0 };
    this.moveState.grounded = false;
    this.moveState.stance = "stand";
    this.collider.setHalfHeight(PLAYER.standHalfHeight);
    this.crouchHeld = false;
    this.jumpLocked = false;
    const center = {
      x: feet.x,
      y: feet.y + this.capsuleCenterY("stand"),
      z: feet.z,
    };
    this.body.setTranslation(center, true);
    this.body.setNextKinematicTranslation(center);
    this.previousPosition.x = feet.x;
    this.previousPosition.y = feet.y;
    this.previousPosition.z = feet.z;
    this.currentPosition.x = feet.x;
    this.currentPosition.y = feet.y;
    this.currentPosition.z = feet.z;
    this.eyeHeight = PLAYER.standEye;
    this.previousEyeHeight = PLAYER.standEye;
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
      eyeHeight: lerp(this.previousEyeHeight, this.eyeHeight, alpha),
      speed: length2(this.moveState.velocity.x, this.moveState.velocity.z),
      bobX: this.headBob.x,
      bobY: this.headBob.y,
      footsteps: this.footsteps.count,
    };
  }

  dispose(): void {
    this.physics.world.removeCharacterController(this.controller);
    this.physics.world.removeCollider(this.collider, true);
    this.physics.world.removeRigidBody(this.body);
  }

  private moveWithSubsteps(): void {
    const desired = {
      x: this.moveState.velocity.x * TICK_DT,
      y: this.moveState.velocity.y * TICK_DT,
      z: this.moveState.velocity.z * TICK_DT,
    };
    const distance = length3(desired);
    const steps = Math.max(1, Math.ceil(distance / MOVE.maxSubstepDistance));
    const slice = {
      x: desired.x / steps,
      y: desired.y / steps,
      z: desired.z / steps,
    };

    let grounded = this.moveState.grounded;
    let moved = { x: 0, y: 0, z: 0 };

    for (let i = 0; i < steps; i += 1) {
      this.controller.computeColliderMovement(this.collider, slice);
      const movement = this.controller.computedMovement();
      grounded = this.controller.computedGrounded();
      const translation = this.body.translation();
      const next = {
        x: translation.x + movement.x,
        y: translation.y + movement.y,
        z: translation.z + movement.z,
      };
      this.body.setTranslation(next, true);
      moved.x += movement.x;
      moved.y += movement.y;
      moved.z += movement.z;
    }

    this.body.setNextKinematicTranslation(this.body.translation());

    if (Math.abs(desired.x) > 1e-6) {
      this.moveState.velocity.x = moved.x / TICK_DT;
    }
    if (Math.abs(desired.z) > 1e-6) {
      this.moveState.velocity.z = moved.z / TICK_DT;
    }
    if (grounded && this.moveState.velocity.y < 0) {
      this.moveState.velocity.y = 0;
    } else if (!grounded) {
      this.moveState.velocity.y = moved.y / TICK_DT;
    }

    this.moveState.grounded = grounded && this.moveState.velocity.y <= 0.05;
    this.syncFeetFromBody(this.body.translation());
  }

  private recoverIfFallen(): void {
    if (this.currentPosition.y >= -4) {
      return;
    }
    const reset = {
      x: this.spawn.x,
      y: this.spawn.y + this.capsuleCenterY(this.moveState.stance),
      z: this.spawn.z,
    };
    this.body.setTranslation(reset, true);
    this.moveState.velocity = { x: 0, y: 0, z: 0 };
    this.syncFeetFromBody(reset);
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
    const nextHalf = stance === "crouch" ? PLAYER.crouchHalfHeight : PLAYER.standHalfHeight;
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
