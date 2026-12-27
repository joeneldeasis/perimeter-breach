import * as THREE from "three/webgpu";
import type { CombatantState } from "../../shared/combat";

export class TargetView {
  readonly group = new THREE.Group();
  private readonly meshes = new Map<string, THREE.Group>();

  sync(combatants: CombatantState[]): void {
    const seen = new Set<string>();
    for (const combatant of combatants) {
      if (combatant.id === "local") {
        continue;
      }
      seen.add(combatant.id);
      let mesh = this.meshes.get(combatant.id);
      if (!mesh) {
        mesh = createTargetMesh(combatant.team === "attack");
        this.meshes.set(combatant.id, mesh);
        this.group.add(mesh);
      }
      mesh.visible = combatant.alive;
      mesh.position.set(combatant.pose.position.x, combatant.pose.position.y, combatant.pose.position.z);
      mesh.rotation.y = combatant.pose.yaw;
    }
    for (const [id, mesh] of this.meshes) {
      if (!seen.has(id)) {
        this.group.remove(mesh);
        this.meshes.delete(id);
      }
    }
  }

  dispose(): void {
    this.group.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose();
        const material = object.material;
        if (Array.isArray(material)) {
          material.forEach((entry) => entry.dispose());
        } else {
          material.dispose();
        }
      }
    });
    this.group.clear();
    this.meshes.clear();
  }
}

function createTargetMesh(friendly: boolean): THREE.Group {
  const root = new THREE.Group();
  const cloth = new THREE.MeshStandardMaterial({
    color: friendly ? 0x3d6f8f : 0x8a4a32,
    roughness: 0.72,
    metalness: 0.08,
  });
  const skin = new THREE.MeshStandardMaterial({ color: 0xc2a07a, roughness: 0.64, metalness: 0.04 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a2d31, roughness: 0.55, metalness: 0.2 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.56, 0.22), cloth);
  torso.position.set(0, 1.22, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), skin);
  head.position.set(0, 1.68, 0);
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.52, 0.12), cloth);
  armL.position.set(-0.28, 1.18, 0);
  const armR = armL.clone();
  armR.position.x = 0.28;
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.88, 0.16), dark);
  legL.position.set(-0.1, 0.46, 0);
  const legR = legL.clone();
  legR.position.x = 0.1;
  root.add(torso, head, armL, armR, legL, legR);
  root.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });
  return root;
}
