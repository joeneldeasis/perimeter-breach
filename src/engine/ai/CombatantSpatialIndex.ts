import type { CombatantState } from "../../shared/combat";

const CELL = 8;

/**
 * Coarse 2D grid so bots only LOS-test nearby combatants (measured reduction in ray volume).
 */
export class CombatantSpatialIndex {
  private readonly cells = new Map<string, CombatantState[]>();

  clear(): void {
    this.cells.clear();
  }

  rebuild(combatants: CombatantState[]): void {
    this.cells.clear();
    for (const combatant of combatants) {
      if (!combatant.alive) {
        continue;
      }
      const key = cellKey(combatant.pose.position.x, combatant.pose.position.z);
      const bucket = this.cells.get(key) ?? [];
      bucket.push(combatant);
      this.cells.set(key, bucket);
    }
  }

  nearby(x: number, z: number, radius: number): CombatantState[] {
    const span = Math.max(1, Math.ceil(radius / CELL));
    const cx = Math.floor(x / CELL);
    const cz = Math.floor(z / CELL);
    const out: CombatantState[] = [];
    const seen = new Set<string>();
    for (let dz = -span; dz <= span; dz += 1) {
      for (let dx = -span; dx <= span; dx += 1) {
        const list = this.cells.get(`${cx + dx}:${cz + dz}`);
        if (!list) {
          continue;
        }
        for (const combatant of list) {
          if (seen.has(combatant.id)) {
            continue;
          }
          seen.add(combatant.id);
          const dxp = combatant.pose.position.x - x;
          const dzp = combatant.pose.position.z - z;
          if (dxp * dxp + dzp * dzp <= radius * radius) {
            out.push(combatant);
          }
        }
      }
    }
    return out;
  }
}

function cellKey(x: number, z: number): string {
  return `${Math.floor(x / CELL)}:${Math.floor(z / CELL)}`;
}