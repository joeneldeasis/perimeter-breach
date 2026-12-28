import * as THREE from "three/webgpu";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import { localMove } from "../../shared/animation";
import type { CombatantState } from "../../shared/combat";
import type { PlayerSnapshot } from "../../shared/types";
import type { AssetManager } from "../assets/AssetManager";
import type { WeaponDefinition } from "../weapons/WeaponDefinition";
import { CharacterActor } from "./CharacterActor";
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
  private weapon: WeaponDefinition | null = null;
  private localFiring = false;
  private localReloading = false;

  async load(assets: AssetManager): Promise<void> {
    for (const team of Object.values(TEAMS)) {
      const lods = await Promise.all([
        assets.loadGltf(team.lod0),
        assets.loadGltf(team.lod1),
        assets.loadGltf(team.lod2),
      ]);
      this.teams.set(team.id, { lods });
    }
    this.hands = await assets.loadGltf("/characters/hands.glb");
  }

  handsAsset(): GLTF | null {
    return this.hands;
  }

  setWeapon(definition: WeaponDefinition | null): void {
    if (this.weapon?.id === definition?.id) {
      return;
    }
    this.weapon = definition;
    for (const actor of this.actors.values()) {
      if (definition) {
        actor.setWeapon(definition);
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
    const actor = new CharacterActor(team.lods, this.weapon);
    this.actors.set(combatant.id, actor);
    this.group.add(actor.root);
    return actor;
  }
}
