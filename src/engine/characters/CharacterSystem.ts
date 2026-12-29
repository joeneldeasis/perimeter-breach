import * as THREE from "three/webgpu";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import { localMove } from "../../shared/animation";
import type { CombatantState } from "../../shared/combat";
import type { PlayerSnapshot } from "../../shared/types";
import type { AssetManager } from "../assets/AssetManager";
import type { WeaponDefinition } from "../weapons/WeaponDefinition";
import { CharacterActor } from "./CharacterActor";
import { PRODUCTION, REQUIRED_CHARACTER_CLIPS } from "../assets/ProductionCatalog";
import { EngineError } from "../core/EngineError";
import type { PistolModel } from "../weapons/createPistolModel";
import { weaponModelFromGltf } from "../weapons/loadWeaponModel";
import { prepareProductionObject } from "../assets/prepareProductionObject";
import { TEAMS, teamForCombat, type TeamModelId } from "./CharacterCatalog";

const EMPTY_IDS = new Set<string>();

interface LoadedTeam {
  lods: GLTF[];
}

export class CharacterSystem {
  readonly group = new THREE.Group();
  private readonly actors = new Map<string, CharacterActor>();
  private readonly teams = new Map<TeamModelId, LoadedTeam>();
  private readonly previous = new Map<string, { x: number; z: number }>();
  private hands: GLTF | null = null;
  private pistol: PistolModel | null = null;
  private weapon: WeaponDefinition | null = null;
  private localFiring = false;
  private localReloading = false;

  async load(assets: AssetManager): Promise<void> {
    const animations = await assets.loadGltf(PRODUCTION.animations);
    const clipNames = new Set(animations.animations.map((clip) => clip.name));
    for (const clip of REQUIRED_CHARACTER_CLIPS) {
      if (!clipNames.has(clip)) {
        throw new EngineError("asset_load", `Production animation library is missing clip ${clip}.`);
      }
    }
    for (const team of Object.values(TEAMS)) {
      const lods = await Promise.all([
        assets.loadGltf(team.lod0),
        assets.loadGltf(team.lod1),
        assets.loadGltf(team.lod2),
      ]);
      shareLodTextures(lods[0], lods[1]);
      shareLodTextures(lods[0], lods[2]);
      for (const lod of lods) {
        lod.animations = animations.animations;
        prepareProductionObject(lod.scene);
        assertProductionCharacter(lod, team.id);
      }
      this.teams.set(team.id, { lods });
    }
    this.hands = await assets.loadGltf(PRODUCTION.arms);
    this.hands.animations = mergeArmClips(this.hands.animations, animations.animations);
    prepareProductionObject(this.hands.scene);
    assertProductionArms(this.hands);
    const pistolGltf = await assets.loadGltf(PRODUCTION.pistol);
    prepareProductionObject(pistolGltf.scene);
    this.pistol = weaponModelFromGltf(pistolGltf);
  }

  handsAsset(): GLTF | null {
    return this.hands;
  }

  pistolAsset(): PistolModel | null {
    return this.pistol;
  }

  setWeapon(definition: WeaponDefinition | null): void {
    if (this.weapon?.id === definition?.id) {
      return;
    }
    this.weapon = definition;
    for (const actor of this.actors.values()) {
      if (definition) {
        actor.setWeapon(definition, this.pistol);
      }
    }
  }

  notifyLocalWeapon(firing: boolean, reloading: boolean): void {
    this.localFiring = firing;
    this.localReloading = reloading;
  }

  sync(
    dt: number,
    combatants: CombatantState[],
    local: PlayerSnapshot,
    camera: THREE.Camera,
    showLocalBody: boolean,
    walking: boolean,
    firingIds: ReadonlySet<string> = EMPTY_IDS,
    reloadingIds: ReadonlySet<string> = EMPTY_IDS,
    aimingIds: ReadonlySet<string> = EMPTY_IDS,
  ): CombatantState[] {
    const seen = new Set<string>();
    const synced: CombatantState[] = [];
    for (const combatant of combatants) {
      seen.add(combatant.id);
      const actor = this.ensure(combatant);
      actor.root.visible = combatant.id !== "local" || showLocalBody;
      actor.root.position.set(combatant.pose.position.x, combatant.pose.position.y, combatant.pose.position.z);
      actor.root.rotation.y = combatant.pose.yaw;

      const previous = this.previous.get(combatant.id) ?? { x: combatant.pose.position.x, z: combatant.pose.position.z };
      const vx = (combatant.pose.position.x - previous.x) / Math.max(dt, 1 / 120);
      const vz = (combatant.pose.position.z - previous.z) / Math.max(dt, 1 / 120);
      this.previous.set(combatant.id, { x: combatant.pose.position.x, z: combatant.pose.position.z });

      const isLocal = combatant.id === "local";
      const speed = isLocal ? local.speed : Math.hypot(vx, vz);
      const move = isLocal
        ? localMove(local.yaw, local.velocity.x, local.velocity.z)
        : localMove(combatant.pose.yaw, vx, vz);
      const pose = actor.update(
        dt,
        {
          speed,
          walking: isLocal ? walking : speed < 2.2,
          grounded: isLocal ? local.grounded : true,
          crouching: combatant.pose.stance === "crouch",
          alive: combatant.alive,
          firing: isLocal
            ? this.localFiring
            : combatant.alive && (combatant.id === "dummy-sentry" || firingIds.has(combatant.id)),
          reloading: isLocal ? this.localReloading : reloadingIds.has(combatant.id),
          aiming: isLocal
            ? this.localFiring
            : combatant.alive && (aimingIds.has(combatant.id) || firingIds.has(combatant.id)),
          localForward: move.forward,
          localStrafe: move.strafe,
        },
        camera.position,
      );
      synced.push({
        ...combatant,
        pose: {
          ...combatant.pose,
          crouch: pose.crouch,
          jump: pose.jump,
          death: pose.death,
        },
      });
    }

    for (const [id, actor] of this.actors) {
      if (!seen.has(id)) {
        this.group.remove(actor.root);
        actor.dispose();
        this.actors.delete(id);
      }
    }
    return synced;
  }

  dispose(): void {
    for (const actor of this.actors.values()) {
      actor.dispose();
    }
    this.actors.clear();
    this.group.clear();
  }

  private ensure(combatant: CombatantState): CharacterActor {
    const existing = this.actors.get(combatant.id);
    if (existing) {
      return existing;
    }
    const team = this.teams.get(teamForCombat(combatant.team));
    if (!team) {
      throw new Error(`Missing character assets for ${combatant.team}`);
    }
    const actor = new CharacterActor(team.lods, this.weapon, this.pistol);
    this.actors.set(combatant.id, actor);
    this.group.add(actor.root);
    return actor;
  }
}

function shareLodTextures(source: GLTF, target: GLTF): void {
  const textures = new Map<string, THREE.Texture>();
  source.scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) {
      return;
    }
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      collectMaterialTextures(material, textures);
    }
  });
  target.scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) {
      return;
    }
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      replaceMaterialTextures(material, textures);
    }
  });
}

function collectMaterialTextures(material: THREE.Material, textures: Map<string, THREE.Texture>): void {
  const standard = material as THREE.MeshStandardMaterial;
  const slots: Array<[string, THREE.Texture | null]> = [
    ["map", standard.map],
    ["normalMap", standard.normalMap],
    ["roughnessMap", standard.roughnessMap],
    ["metalnessMap", standard.metalnessMap],
    ["aoMap", standard.aoMap],
  ];
  for (const [slot, texture] of slots) {
    if (texture) {
      textures.set(`${material.name}:${slot}`, texture);
    }
  }
}

function replaceMaterialTextures(material: THREE.Material, textures: Map<string, THREE.Texture>): void {
  const standard = material as THREE.MeshStandardMaterial;
  standard.map = textures.get(`${material.name}:map`) ?? standard.map;
  standard.normalMap = textures.get(`${material.name}:normalMap`) ?? standard.normalMap;
  standard.roughnessMap = textures.get(`${material.name}:roughnessMap`) ?? standard.roughnessMap;
  standard.metalnessMap = textures.get(`${material.name}:metalnessMap`) ?? standard.metalnessMap;
  standard.aoMap = textures.get(`${material.name}:aoMap`) ?? standard.aoMap;
}

function assertProductionCharacter(gltf: GLTF, team: string): void {
  let meshes = 0;
  let bones = 0;
  gltf.scene.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      meshes += 1;
    }
    if ((object as THREE.Bone).isBone) {
      bones += 1;
    }
  });
  if (meshes < 1 || bones < 20) {
    throw new EngineError("asset_load", `Production character ${team} is missing a rigged mesh.`);
  }
}

function mergeArmClips(armClips: THREE.AnimationClip[], combatClips: THREE.AnimationClip[]): THREE.AnimationClip[] {
  const merged = new Map<string, THREE.AnimationClip>();
  for (const clip of armClips) {
    merged.set(clip.name, clip);
  }
  for (const clip of combatClips) {
    if (clip.name === "hold" || clip.name === "aim") {
      merged.set(clip.name, clip);
    }
  }
  return [...merged.values()];
}

function assertProductionArms(gltf: GLTF): void {
  let vertices = 0;
  gltf.scene.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      vertices += object.geometry.getAttribute("position")?.count ?? 0;
    }
  });
  const clips = new Set(gltf.animations.map((clip) => clip.name));
  if (vertices < 200 || !clips.has("hold") || !clips.has("shoot") || !clips.has("reload")) {
    throw new EngineError("asset_load", "Production first-person arms failed validation.");
  }
}
