/**
 * Weapon runtime boundary. Phase 1 keeps this system present and inactive.
 * No firearms, recoil, or damage are implemented yet.
 */
export class WeaponSystem {
  readonly enabled = false;

  update(_dt: number): void {
    // Intentionally idle until the weapons phase.
  }

  getActiveWeaponId(): string | null {
    return null;
  }
}
