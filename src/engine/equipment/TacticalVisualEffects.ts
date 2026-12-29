import * as THREE from "three/webgpu";
import type { ActiveWorldEffect } from "../../shared/equipment";
import type { QualityLevel } from "../../shared/types";

interface SmokePuff {
  mesh: THREE.Mesh;
  life: number;
}

export class TacticalVisualEffects {
  private readonly root = new THREE.Group();
  private readonly smokes: SmokePuff[] = [];
  private readonly fires: THREE.Mesh[] = [];
  private readonly grenadeMeshes = new Map<number, THREE.Mesh>();
  private readonly maxSmoke: number;
  private knownEffects = new Set<string>();

  constructor(quality: QualityLevel) {
    this.maxSmoke =
      quality === "low" ? 6 : quality === "medium" ? 10 : quality === "high" ? 14 : 18;
  }

  attach(scene: THREE.Scene): void {
    scene.add(this.root);
  }

  detach(): void {
    this.root.removeFromParent();
  }

  syncWorldEffects(effects: ActiveWorldEffect[]): void {
    for (const effect of effects) {
      if (this.knownEffects.has(effect.id)) {
        continue;
      }
      this.knownEffects.add(effect.id);
      if (effect.kind === "smoke") {
        this.spawnSmoke(effect.position, effect.radius);
      }
      if (effect.kind === "incendiary_zone") {
        this.spawnFire(effect.position, effect.radius);
      }
    }
    this.knownEffects = new Set(effects.map((effect) => effect.id));
  }

  syncProjectiles(projectiles: Array<{ id: number; x: number; y: number; z: number }>): void {
    const seen = new Set<number>();
    for (const projectile of projectiles) {
      seen.add(projectile.id);
      let mesh = this.grenadeMeshes.get(projectile.id);
      if (!mesh) {
        mesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.05, 8, 8),
          new THREE.MeshStandardMaterial({ color: 0x6b705c, metalness: 0.35, roughness: 0.55 }),
        );
        this.root.add(mesh);
        this.grenadeMeshes.set(projectile.id, mesh);
      }
      mesh.position.set(projectile.x, projectile.y, projectile.z);
    }
    for (const [id, mesh] of this.grenadeMeshes) {
      if (!seen.has(id)) {
        mesh.removeFromParent();
        this.grenadeMeshes.delete(id);
      }
    }
  }

  update(dt: number): void {
    for (let i = this.smokes.length - 1; i >= 0; i -= 1) {
      const puff = this.smokes[i];
      puff.life -= dt;
      puff.mesh.scale.multiplyScalar(1 + dt * 0.6);
      const material = puff.mesh.material as THREE.MeshBasicMaterial;
      material.opacity = Math.max(0, puff.life / 4) * 0.45;
      if (puff.life <= 0) {
        puff.mesh.removeFromParent();
        this.smokes.splice(i, 1);
      }
    }
    for (const fire of this.fires) {
      fire.rotation.y += dt * 2.4;
      const material = fire.material as THREE.MeshBasicMaterial;
      material.opacity = 0.35 + Math.sin(performance.now() * 0.01) * 0.08;
    }
  }

  private spawnSmoke(position: { x: number; y: number; z: number }, radius: number): void {
  while (this.smokes.length >= this.maxSmoke) {
      const oldest = this.smokes.shift();
      oldest?.mesh.removeFromParent();
    }
    for (let i = 0; i < 3; i += 1) {
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(radius * 0.22, 8, 8),
        new THREE.MeshBasicMaterial({
          color: 0xb8b8b0,
          transparent: true,
          opacity: 0.4,
          depthWrite: false,
        }),
      );
      mesh.position.set(
        position.x + (Math.random() - 0.5) * radius * 0.35,
        position.y + 0.4 + Math.random() * 0.6,
        position.z + (Math.random() - 0.5) * radius * 0.35,
      );
      this.root.add(mesh);
      this.smokes.push({ mesh, life: 14 + Math.random() * 4 });
    }
  }

  private spawnFire(position: { x: number; y: number; z: number }, radius: number): void {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.75, radius * 0.9, 0.12, 12),
      new THREE.MeshBasicMaterial({
        color: 0xff6b2b,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
    );
    mesh.position.set(position.x, position.y + 0.06, position.z);
    this.root.add(mesh);
    this.fires.push(mesh);
  }
}