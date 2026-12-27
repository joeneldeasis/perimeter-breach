import * as THREE from "three/webgpu";
import type { ShotEvent } from "./WeaponSystem";

interface Timed {
  object: THREE.Object3D;
  life: number;
}

export class WeaponEffects {
  private readonly items: Timed[] = [];
  private readonly flash: THREE.PointLight;

  constructor(private readonly scene: THREE.Scene) {
    this.flash = new THREE.PointLight(0xffd29a, 0, 5);
    scene.add(this.flash);
  }

  onShot(event: ShotEvent, muzzle: { x: number; y: number; z: number }): void {
    this.flash.position.set(muzzle.x, muzzle.y, muzzle.z);
    this.flash.intensity = 7;

    if (!event.hit) {
      return;
    }

    const mark = new THREE.Mesh(
      new THREE.CircleGeometry(0.07, 12),
      new THREE.MeshBasicMaterial({
        color: 0x1a140f,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      }),
    );
    mark.position.set(
      event.hit.point.x + event.hit.normal.x * 0.012,
      event.hit.point.y + event.hit.normal.y * 0.012,
      event.hit.point.z + event.hit.normal.z * 0.012,
    );
    mark.lookAt(
      event.hit.point.x + event.hit.normal.x,
      event.hit.point.y + event.hit.normal.y,
      event.hit.point.z + event.hit.normal.z,
    );
    this.scene.add(mark);
    this.items.push({ object: mark, life: 8 });

    const spark = new THREE.Mesh(
      new THREE.SphereGeometry(0.025, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xffc978 }),
    );
    spark.position.copy(mark.position);
    this.scene.add(spark);
    this.items.push({ object: spark, life: 0.09 });

    for (let i = 0; i < 4; i += 1) {
      const chip = new THREE.Mesh(
        new THREE.BoxGeometry(0.012, 0.012, 0.012),
        new THREE.MeshBasicMaterial({ color: 0xc4b49a }),
      );
      chip.position.copy(mark.position);
      chip.userData.velocity = new THREE.Vector3(
        event.hit.normal.x * 1.4 + (Math.random() - 0.5),
        event.hit.normal.y * 1.4 + Math.random() * 0.8,
        event.hit.normal.z * 1.4 + (Math.random() - 0.5),
      );
      this.scene.add(chip);
      this.items.push({ object: chip, life: 0.28 });
    }
  }

  update(dt: number): void {
    this.flash.intensity = Math.max(0, this.flash.intensity - dt * 42);

    for (let i = this.items.length - 1; i >= 0; i -= 1) {
      const item = this.items[i];
      item.life -= dt;
      const velocity = item.object.userData.velocity as THREE.Vector3 | undefined;
      if (velocity) {
        velocity.y -= 9.8 * dt;
        item.object.position.addScaledVector(velocity, dt);
      }
      if (item.life <= 0) {
        this.scene.remove(item.object);
        disposeObject(item.object);
        this.items.splice(i, 1);
      }
    }
  }

  dispose(): void {
    for (const item of this.items) {
      this.scene.remove(item.object);
      disposeObject(item.object);
    }
    this.items.length = 0;
    this.scene.remove(this.flash);
  }
}

function disposeObject(object: THREE.Object3D): void {
  if (!(object instanceof THREE.Mesh)) {
    return;
  }
  object.geometry.dispose();
  const material = object.material;
  if (Array.isArray(material)) {
    material.forEach((entry) => entry.dispose());
  } else {
    material.dispose();
  }
}
