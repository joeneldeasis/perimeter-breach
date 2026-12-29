import type { Vec3 } from "../../shared/math";
import type { DroppedWeaponState } from "./WeaponSystem";

export interface WeaponPickupState extends DroppedWeaponState {
  id: string;
  position: Vec3;
}

const PICKUP_RADIUS = 1.35;

export class WeaponPickupWorld {
  private nextId = 1;
  private pickups: WeaponPickupState[] = [];

  list(): WeaponPickupState[] {
    return this.pickups;
  }

  clear(): void {
    this.pickups = [];
  }

  spawn(position: Vec3, state: DroppedWeaponState): WeaponPickupState {
    const pickup: WeaponPickupState = {
      id: `pickup-${this.nextId++}`,
      position: { ...position },
      ...state,
    };
    this.pickups.push(pickup);
    return pickup;
  }

  tryPickup(playerPosition: Vec3, definitionId?: string): WeaponPickupState | null {
    let best: WeaponPickupState | null = null;
    let bestDist = PICKUP_RADIUS;
    for (const pickup of this.pickups) {
      if (definitionId && pickup.definitionId !== definitionId) {
        continue;
      }
      const dx = pickup.position.x - playerPosition.x;
      const dz = pickup.position.z - playerPosition.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= bestDist) {
        best = pickup;
        bestDist = dist;
      }
    }
    if (!best) {
      return null;
    }
    this.pickups = this.pickups.filter((entry) => entry.id !== best.id);
    return best;
  }

  nearest(playerPosition: Vec3): { pickup: WeaponPickupState; distance: number } | null {
    let best: WeaponPickupState | null = null;
    let bestDist = Number.POSITIVE_INFINITY;
    for (const pickup of this.pickups) {
      const dx = pickup.position.x - playerPosition.x;
      const dz = pickup.position.z - playerPosition.z;
      const dist = Math.hypot(dx, dz);
      if (dist < bestDist) {
        best = pickup;
        bestDist = dist;
      }
    }
    if (!best) {
      return null;
    }
    return { pickup: best, distance: bestDist };
  }
}