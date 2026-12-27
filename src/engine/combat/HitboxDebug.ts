import * as THREE from "three/webgpu";
import { buildHitboxes, type CombatantState, type HitZone } from "../../shared/combat";

const ZONE_COLOR: Record<HitZone, number> = {
  head: 0xff5a5a,
  torso: 0xffd166,
  arm: 0x7bdff2,
  leg: 0x9bffb0,
};

export class HitboxDebug {
  readonly group = new THREE.Group();
  private readonly lines: THREE.LineSegments[] = [];

  setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  sync(combatants: CombatantState[], enabled: boolean): void {
    this.group.visible = enabled;
    if (!enabled) {
      return;
    }
    for (const line of this.lines) {
      this.group.remove(line);
      line.geometry.dispose();
      (line.material as THREE.Material).dispose();
    }
    this.lines.length = 0;

    for (const combatant of combatants) {
      if (!combatant.alive || combatant.id === "local") {
        continue;
      }
      for (const box of buildHitboxes(combatant.pose)) {
        const geometry = new THREE.EdgesGeometry(
          new THREE.BoxGeometry(box.half.x * 2, box.half.y * 2, box.half.z * 2),
        );
        const material = new THREE.LineBasicMaterial({ color: ZONE_COLOR[box.zone] });
        const line = new THREE.LineSegments(geometry, material);
        line.position.set(box.center.x, box.center.y, box.center.z);
        this.group.add(line);
        this.lines.push(line);
      }
    }
  }

  dispose(): void {
    for (const line of this.lines) {
      line.geometry.dispose();
      (line.material as THREE.Material).dispose();
    }
    this.lines.length = 0;
    this.group.clear();
  }
}
