import type RAPIER from "@dimforge/rapier3d-compat";
import type { PlayerSnapshot } from "../../../src/shared/types.js";
import type { Vec3 } from "../../../src/shared/math.js";
import type { WeaponDefinition } from "../../../src/engine/weapons/WeaponDefinition.js";
import {
  WeaponSystem,
  type ShotEvent,
  type WeaponIntent,
} from "../../../src/engine/weapons/WeaponSystem.js";
import type { PhysicsWorld } from "../../../src/engine/physics/PhysicsWorld.js";
import type { PlayerInputFrame } from "../../../src/shared/net/input.js";

/** Server-side weapons: magazine, fire cadence, and shot events are authoritative. */
export class ServerWeaponAuthority {
  readonly weapons = new WeaponSystem();
  private shotHandler: ((shot: ShotEvent) => void) | null = null;

  constructor(catalog: Map<string, WeaponDefinition>, loadoutIds: string[]) {
    const defs = loadoutIds.map((id) => catalog.get(id)).filter((d): d is WeaponDefinition => Boolean(d));
    if (defs.length === 0) {
      throw new Error("Server weapon loadout is empty.");
    }
    this.weapons.registerCatalog([...catalog.values()]);
    this.weapons.load(defs);
    this.weapons.onShot((shot) => this.shotHandler?.(shot));
  }

  onShot(handler: (shot: ShotEvent) => void): void {
    this.shotHandler = handler;
  }

  tick(
    dt: number,
    frame: PlayerInputFrame,
    snapshot: PlayerSnapshot,
    eye: Vec3,
    physics: PhysicsWorld,
    exclude: RAPIER.Collider | undefined,
    walking: boolean,
  ): void {
    const intent: WeaponIntent = {
      fireHeld: frame.fireHeld,
      firePressed: frame.firePressed,
      reloadPressed: frame.reloadPressed,
      aimHeld: frame.aimHeld,
      dropPressed: false,
      slot: frame.slot,
    };
    this.weapons.tick(dt, intent, snapshot, eye, physics, exclude, walking);
  }

  hud() {
    return this.weapons.hud();
  }

  movementMultiplier(): number {
    return this.weapons.movementMultiplier();
  }
}