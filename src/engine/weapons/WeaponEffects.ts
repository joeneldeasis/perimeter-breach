import * as THREE from "three/webgpu";
import type { AssetManager } from "../assets/AssetManager";
import type { GraphicsPreset } from "../render/GraphicsPresets";
import type { ShotEvent } from "./WeaponSystem";
import { EffectObjectPool } from "./EffectObjectPool";

type ImpactSurface = "metal" | "masonry" | "dirt";

interface Timed {
  object: THREE.Object3D;
  life: number;
}

interface ImpactMaterials {
  metal: THREE.MeshStandardMaterial;
  masonry: THREE.MeshStandardMaterial;
  dirt: THREE.MeshStandardMaterial;
}

export class WeaponEffects {
  private readonly items: Timed[] = [];
  private readonly flash: THREE.PointLight;
  private readonly muzzleSprite: THREE.Mesh;
  private decalCount = 0;
  private readonly maxDecals: number;
  private readonly maxParticles: number;
  private readonly muzzleFlare: boolean;
  private readonly impactMaterials: ImpactMaterials;
  private readonly sparkPool: EffectObjectPool<THREE.Mesh>;
  private readonly dustPool: EffectObjectPool<THREE.Mesh>;
  private readonly decalGeometry = new THREE.CircleGeometry(0.1, 14);

  private constructor(
    private readonly scene: THREE.Scene,
    preset: GraphicsPreset,
    impactMaterials: ImpactMaterials,
  ) {
    this.maxDecals = preset.impactDecals;
    this.maxParticles = preset.impactParticles;
    this.muzzleFlare = preset.muzzleFlare;
    this.impactMaterials = impactMaterials;
    this.flash = new THREE.PointLight(0xffd29a, 0, 5.5);
    this.muzzleSprite = new THREE.Mesh(
      new THREE.PlaneGeometry(0.22, 0.22),
      new THREE.MeshBasicMaterial({
        color: 0xffe8bc,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.muzzleSprite.visible = false;
    scene.add(this.flash, this.muzzleSprite);
    const sparkMaterial = new THREE.MeshBasicMaterial({ color: 0xffc978 });
    this.sparkPool = new EffectObjectPool(
      () => new THREE.Mesh(new THREE.SphereGeometry(0.018, 5, 5), sparkMaterial.clone()),
      24,
    );
    this.dustPool = new EffectObjectPool(
      () =>
        new THREE.Mesh(
          new THREE.SphereGeometry(0.04, 5, 5),
          new THREE.MeshBasicMaterial({
            color: 0x8a7d6c,
            transparent: true,
            opacity: 0.35,
            depthWrite: false,
          }),
        ),
      16,
    );
  }

  static async create(
    scene: THREE.Scene,
    assets: AssetManager,
    preset: GraphicsPreset,
  ): Promise<WeaponEffects> {
    const impactMaterials = await loadImpactMaterials(assets);
    return new WeaponEffects(scene, preset, impactMaterials);
  }

  onShot(
    event: ShotEvent,
    muzzle: { x: number; y: number; z: number },
    viewForward?: { x: number; y: number; z: number },
  ): void {
    this.flash.position.set(muzzle.x, muzzle.y, muzzle.z);
    this.flash.intensity = event.melee ? 0 : 9;
    if (this.muzzleFlare && !event.melee && viewForward) {
      this.muzzleSprite.position.set(muzzle.x, muzzle.y, muzzle.z);
      const forward = new THREE.Vector3(viewForward.x, viewForward.y, viewForward.z);
      this.muzzleSprite.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), forward);
      const mat = this.muzzleSprite.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.85;
      this.muzzleSprite.visible = true;
    }

    if (!event.hit) {
      return;
    }

    const surface = classifyImpact(event.hit.normal);
    this.spawnImpactDecal(event.hit.point, event.hit.normal, surface);
    if (this.maxParticles > 0) {
      this.spawnImpactParticles(event.hit.point, event.hit.normal, surface);
      if (surface !== "metal") {
        this.spawnDust(event.hit.point, event.hit.normal);
      }
    }
  }

  update(dt: number): void {
    this.flash.intensity = Math.max(0, this.flash.intensity - dt * 48);
    const muzzleMat = this.muzzleSprite.material as THREE.MeshBasicMaterial;
    if (muzzleMat.opacity > 0) {
      muzzleMat.opacity = Math.max(0, muzzleMat.opacity - dt * 7.5);
      if (muzzleMat.opacity <= 0.02) {
        this.muzzleSprite.visible = false;
      }
    }

    for (let i = this.items.length - 1; i >= 0; i -= 1) {
      const item = this.items[i];
      item.life -= dt;
      const velocity = item.object.userData.velocity as THREE.Vector3 | undefined;
      if (velocity) {
        velocity.y -= 9.8 * dt;
        item.object.position.addScaledVector(velocity, dt);
      }
      const fade = item.object.userData.fade as number | undefined;
      if (fade && item.object instanceof THREE.Mesh) {
        const material = item.object.material;
        if (material instanceof THREE.MeshStandardMaterial) {
          material.opacity = Math.max(0, item.life / fade);
        }
      }
      if (item.life <= 0) {
        this.scene.remove(item.object);
        if (item.object.userData.pooled === "spark") {
          this.sparkPool.release(item.object as THREE.Mesh);
        } else if (item.object.userData.pooled === "dust") {
          this.dustPool.release(item.object as THREE.Mesh);
        } else {
          disposeObject(item.object);
        }
        this.items.splice(i, 1);
        if (item.object.userData.decal) {
          this.decalCount = Math.max(0, this.decalCount - 1);
        }
      }
    }
  }

  dispose(): void {
    for (const item of this.items) {
      this.scene.remove(item.object);
      disposeObject(item.object);
    }
    this.items.length = 0;
    this.sparkPool.dispose(disposeObject);
    this.dustPool.dispose(disposeObject);
    this.decalGeometry.dispose();
    this.scene.remove(this.flash, this.muzzleSprite);
    disposeObject(this.muzzleSprite);
    for (const material of Object.values(this.impactMaterials)) {
      material.dispose();
    }
  }

  private spawnImpactDecal(
    point: { x: number; y: number; z: number },
    normal: { x: number; y: number; z: number },
    surface: ImpactSurface,
  ): void {
    if (this.decalCount >= this.maxDecals) {
      const oldest = this.items.find((entry) => entry.object.userData.decal);
      if (oldest) {
        oldest.life = 0;
      }
    }
    const material = this.impactMaterials[surface].clone();
    material.transparent = true;
    material.depthWrite = false;
    material.polygonOffset = true;
    material.polygonOffsetFactor = -2;
    material.opacity = surface === "metal" ? 0.92 : 0.88;
    const size = surface === "metal" ? 0.09 : 0.11;
    const mark = new THREE.Mesh(this.decalGeometry, material);
    mark.scale.set(size / 0.1, size / 0.1, 1);
    mark.userData.decal = true;
    mark.userData.sharedGeometry = true;
    mark.userData.fade = 7.5;
    mark.position.set(
      point.x + normal.x * 0.014,
      point.y + normal.y * 0.014,
      point.z + normal.z * 0.014,
    );
    mark.lookAt(point.x + normal.x, point.y + normal.y, point.z + normal.z);
    mark.rotateZ(Math.random() * Math.PI * 2);
    this.scene.add(mark);
    this.items.push({ object: mark, life: 10 });
    this.decalCount += 1;
  }

  private spawnImpactParticles(
    point: { x: number; y: number; z: number },
    normal: { x: number; y: number; z: number },
    surface: ImpactSurface,
  ): void {
    const sparks = surface === "metal" ? 6 : 4;
    const sparkColor = surface === "metal" ? 0xffc978 : 0xc4b49a;
    for (let i = 0; i < sparks; i += 1) {
      const spark = this.sparkPool.acquire();
      (spark.material as THREE.MeshBasicMaterial).color.setHex(sparkColor);
      spark.userData.pooled = "spark";
      spark.position.set(point.x, point.y, point.z);
      spark.userData.velocity = new THREE.Vector3(
        normal.x * 2.2 + (Math.random() - 0.5) * 1.2,
        normal.y * 2.2 + Math.random() * 0.9,
        normal.z * 2.2 + (Math.random() - 0.5) * 1.2,
      );
      this.scene.add(spark);
      this.items.push({ object: spark, life: 0.22 + Math.random() * 0.12 });
    }
  }

  private spawnDust(
    point: { x: number; y: number; z: number },
    normal: { x: number; y: number; z: number },
  ): void {
    const puffs = Math.min(5, Math.round(this.maxParticles * 0.35));
    for (let i = 0; i < puffs; i += 1) {
      const dust = this.dustPool.acquire();
      dust.userData.pooled = "dust";
      dust.position.set(point.x, point.y, point.z);
      dust.userData.velocity = new THREE.Vector3(
        normal.x * 0.6 + (Math.random() - 0.5) * 0.8,
        0.35 + Math.random() * 0.55,
        normal.z * 0.6 + (Math.random() - 0.5) * 0.8,
      );
      dust.userData.fade = 0.45;
      this.scene.add(dust);
      this.items.push({ object: dust, life: 0.35 + Math.random() * 0.25 });
    }
  }
}

function classifyImpact(normal: { x: number; y: number; z: number }): ImpactSurface {
  if (normal.y > 0.72) {
    return "dirt";
  }
  if (Math.abs(normal.y) < 0.25) {
    return "metal";
  }
  return "masonry";
}

async function loadImpactMaterials(assets: AssetManager): Promise<ImpactMaterials> {
  const masonry = await assets.loadTexture("/assets/decals/stain_color.jpg");
  const masonryNormal = await assets.loadTexture("/assets/decals/stain_normal.jpg");
  const masonryRough = await assets.loadTexture("/assets/decals/stain_roughness.jpg");
  const dirtColor = await assets.loadTexture("/assets/decals/dirt_color.jpg");
  const dirtNormal = await assets.loadTexture("/assets/decals/dirt_normal.jpg");
  const dirtOpacity = await assets.loadTexture("/assets/decals/dirt_opacity.jpg");
  configureColor(masonry);
  configureData(masonryNormal);
  configureData(masonryRough);
  configureColor(dirtColor);
  configureData(dirtNormal);
  configureData(dirtOpacity);

  return {
    metal: new THREE.MeshStandardMaterial({
      color: 0x2a2622,
      metalness: 0.55,
      roughness: 0.42,
      envMapIntensity: 1,
    }),
    masonry: new THREE.MeshStandardMaterial({
      map: masonry,
      normalMap: masonryNormal,
      roughnessMap: masonryRough,
      metalness: 0.08,
      roughness: 0.92,
      envMapIntensity: 0.45,
    }),
    dirt: new THREE.MeshStandardMaterial({
      map: dirtColor,
      normalMap: dirtNormal,
      alphaMap: dirtOpacity,
      transparent: true,
      metalness: 0,
      roughness: 1,
      envMapIntensity: 0.25,
    }),
  };
}

function configureColor(texture: THREE.Texture): void {
  texture.colorSpace = THREE.SRGBColorSpace;
}

function configureData(texture: THREE.Texture): void {
  texture.colorSpace = THREE.NoColorSpace;
}

function disposeObject(object: THREE.Object3D): void {
  if (!(object instanceof THREE.Mesh)) {
    return;
  }
  if (!object.userData.sharedGeometry) {
    object.geometry.dispose();
  }
  const material = object.material;
  if (Array.isArray(material)) {
    material.forEach((entry) => entry.dispose());
  } else {
    material.dispose();
  }
}