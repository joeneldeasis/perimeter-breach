import type RAPIER from "@dimforge/rapier3d-compat";
import type { PlayerSnapshot } from "../../shared/types";
import type { PhysicsWorld } from "../physics/PhysicsWorld";
import { applySpread, currentSpread, lookDirection } from "./ballistics";
import { castHitscan, type HitscanHit } from "./Hitscan";
import {
  fireInterval,
  movementSpeedMultiplier,
  type WeaponAudioConfig,
  type WeaponDefinition,
} from "./WeaponDefinition";

export interface WeaponIntent {
  fireHeld: boolean;
  firePressed: boolean;
  reloadPressed: boolean;
  aimHeld: boolean;
  dropPressed: boolean;
  slot: number | null;
}

export interface WeaponHud {
  id: string;
  name: string;
  magazine: number;
  reserve: number;
  reloading: boolean;
  aiming: boolean;
}

export interface ShotEvent {
  weaponId: string;
  origin: { x: number; y: number; z: number };
  direction: { x: number; y: number; z: number };
  hit: HitscanHit | null;
  damage: number;
  pelletIndex?: number;
  melee?: boolean;
}

export interface DroppedWeaponState {
  definitionId: string;
  magazine: number;
  reserve: number;
}

interface WeaponRuntime {
  definition: WeaponDefinition;
  magazine: number;
  reserve: number;
}

export type WeaponSoundKind = "fire" | "reload" | "dry" | "switch" | "melee";

export class WeaponSystem {
  enabled = false;
  private weapons: WeaponRuntime[] = [];
  private catalog = new Map<string, WeaponDefinition>();
  private activeIndex = 0;
  private cooldown = 0;
  private reloadTimer = 0;
  private reloadSerial = 0;
  private equipTimer = 0;
  private recoilPitch = 0;
  private recoilYaw = 0;
  private burstLeft = 0;
  private aiming = false;
  private shotListener: ((event: ShotEvent) => void) | null = null;
  private soundListener: ((kind: WeaponSoundKind, audio: WeaponAudioConfig) => void) | null = null;

  onShot(listener: (event: ShotEvent) => void): () => void {
    this.shotListener = listener;
    return () => {
      if (this.shotListener === listener) {
        this.shotListener = null;
      }
    };
  }

  onSound(listener: (kind: WeaponSoundKind, audio: WeaponAudioConfig) => void): () => void {
    this.soundListener = listener;
    return () => {
      if (this.soundListener === listener) {
        this.soundListener = null;
      }
    };
  }

  load(definitions: WeaponDefinition[]): void {
    this.catalog.clear();
    for (const definition of definitions) {
      this.catalog.set(definition.id, definition);
    }
    this.weapons = definitions.map((definition) => ({
      definition,
      magazine: definition.magazineSize,
      reserve: definition.reserveAmmo,
    }));
    this.activeIndex = 0;
    this.enabled = this.weapons.length > 0;
    this.resetTimers();
  }

  registerCatalog(definitions: WeaponDefinition[]): void {
    for (const definition of definitions) {
      this.catalog.set(definition.id, definition);
    }
  }

  definitionFor(id: string): WeaponDefinition | undefined {
    return this.catalog.get(id);
  }

  ownedWeaponIds(): string[] {
    return this.weapons.map((weapon) => weapon.definition.id);
  }

  pickupWeapon(definitionId: string, magazine: number, reserve: number): boolean {
    const definition = this.catalog.get(definitionId);
    if (!definition) {
      return false;
    }
    const runtime: WeaponRuntime = {
      definition,
      magazine: Math.min(definition.magazineSize, Math.max(0, magazine)),
      reserve: Math.max(0, reserve),
    };
    const slotIndex = this.weapons.findIndex((weapon) => weapon.definition.slot === definition.slot);
    if (slotIndex >= 0) {
      this.weapons[slotIndex] = runtime;
      this.activeIndex = slotIndex;
    } else {
      this.weapons.push(runtime);
      this.activeIndex = this.weapons.length - 1;
    }
    this.enabled = this.weapons.length > 0;
    this.resetTimers();
    this.equipTimer = definition.equipSeconds;
    this.soundListener?.("switch", definition.audio);
    return true;
  }

  dropActiveWeapon(): DroppedWeaponState | null {
    const active = this.active();
    if (!active || !active.definition.droppable || this.weapons.length <= 1) {
      return null;
    }
    const dropped: DroppedWeaponState = {
      definitionId: active.definition.id,
      magazine: active.magazine,
      reserve: active.reserve,
    };
    this.weapons.splice(this.activeIndex, 1);
    if (this.activeIndex >= this.weapons.length) {
      this.activeIndex = Math.max(0, this.weapons.length - 1);
    }
    this.enabled = this.weapons.length > 0;
    this.resetTimers();
    if (this.weapons.length > 0) {
      this.equipTimer = this.active()?.definition.equipSeconds ?? 0;
      const audio = this.active()?.definition.audio;
      if (audio) {
        this.soundListener?.("switch", audio);
      }
    }
    return dropped;
  }

  refill(): void {
    for (const weapon of this.weapons) {
      weapon.magazine = weapon.definition.magazineSize;
      weapon.reserve = weapon.definition.reserveAmmo;
    }
    this.cooldown = 0;
    this.reloadTimer = 0;
    this.burstLeft = 0;
  }

  hud(): WeaponHud | null {
    const active = this.active();
    if (!active) {
      return null;
    }
    return {
      id: active.definition.id,
      name: active.definition.name,
      magazine: active.magazine,
      reserve: active.reserve,
      reloading: this.reloadTimer > 0,
      aiming: this.aiming,
    };
  }

  movementMultiplier(): number {
    const active = this.active();
    if (!active) {
      return 1;
    }
    return movementSpeedMultiplier(active.definition, this.aiming);
  }

  getActiveWeaponId(): string | null {
    return this.active()?.definition.id ?? null;
  }

  viewState(): {
    definition: WeaponDefinition | null;
    equip: number;
    reload: number;
    reloadSerial: number;
    fire: number;
    recoilPitch: number;
    recoilYaw: number;
    aiming: boolean;
  } {
    const active = this.active();
    return {
      definition: active?.definition ?? null,
      equip: active ? 1 - Math.min(1, this.equipTimer / active.definition.equipSeconds) : 1,
      reload: active && this.reloadTimer > 0 ? 1 - this.reloadTimer / active.definition.reloadSeconds : 0,
      reloadSerial: this.reloadSerial,
      fire: this.cooldown,
      recoilPitch: this.recoilPitch,
      recoilYaw: this.recoilYaw,
      aiming: this.aiming,
    };
  }

  update(_dt: number): void {
    // Weapon simulation runs from tick() so it can see input and physics.
  }

  tick(
    dt: number,
    intent: WeaponIntent,
    player: PlayerSnapshot,
    eye: { x: number; y: number; z: number },
    physics: PhysicsWorld,
    exclude?: RAPIER.Collider,
    walking = false,
  ): { pitch: number; yaw: number } {
    const active = this.active();
    if (!this.enabled || !active) {
      this.aiming = false;
      return { pitch: 0, yaw: 0 };
    }

    this.aiming = Boolean(intent.aimHeld && active.definition.aim?.enabled);

    if (intent.dropPressed) {
      // Drop is handled by Game after tick via dropActiveWeapon().
    }

    this.cooldown = Math.max(0, this.cooldown - dt);
    this.equipTimer = Math.max(0, this.equipTimer - dt);
    const recovery = Math.exp(-active.definition.recoil.recovery * dt);
    this.recoilPitch *= recovery;
    this.recoilYaw *= recovery;

    if (intent.slot !== null) {
      this.switchToSlot(intent.slot);
    }

    const current = this.active();
    if (!current) {
      return { pitch: 0, yaw: 0 };
    }

    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.finishReload(current);
      }
    } else if (intent.reloadPressed && current.definition.fireMode !== "melee") {
      this.beginReload(current);
    }

    let pitchKick = 0;
    let yawKick = 0;
    const isMelee = current.definition.fireMode === "melee";
    if (current.definition.fireMode === "burst" && intent.firePressed) {
      this.burstLeft = current.definition.burst.count;
    }
    const wantsFire =
      isMelee
        ? intent.firePressed || intent.fireHeld
        : current.definition.fireMode === "auto"
          ? intent.fireHeld
          : current.definition.fireMode === "burst"
            ? this.burstLeft > 0
            : intent.firePressed;
    if (wantsFire && this.equipTimer <= 0 && this.reloadTimer <= 0 && this.cooldown <= 0) {
      if (!isMelee && current.magazine <= 0) {
        this.soundListener?.("dry", current.definition.audio);
        this.cooldown = fireInterval(current.definition);
        this.burstLeft = 0;
      } else {
        const shot = this.fire(current, player, eye, physics, exclude, walking);
        pitchKick = shot.pitch;
        yawKick = shot.yaw;
        if (this.burstLeft > 0) {
          this.burstLeft -= 1;
        }
      }
    }

    return { pitch: pitchKick, yaw: yawKick };
  }

  private fire(
    weapon: WeaponRuntime,
    player: PlayerSnapshot,
    eye: { x: number; y: number; z: number },
    physics: PhysicsWorld,
    exclude: RAPIER.Collider | undefined,
    walking: boolean,
  ): { pitch: number; yaw: number } {
    if (weapon.definition.fireMode === "melee") {
      return this.fireMelee(weapon, player, eye, physics, exclude, walking);
    }
    if (weapon.definition.shotgun) {
      return this.fireShotgun(weapon, player, eye, physics, exclude, walking);
    }
    return this.fireHitscan(weapon, player, eye, physics, exclude, walking);
  }

  private fireHitscan(
    weapon: WeaponRuntime,
    player: PlayerSnapshot,
    eye: { x: number; y: number; z: number },
    physics: PhysicsWorld,
    exclude: RAPIER.Collider | undefined,
    walking: boolean,
  ): { pitch: number; yaw: number } {
    weapon.magazine -= 1;
    this.cooldown = fireInterval(weapon.definition);
    const spread = currentSpread(weapon.definition, {
      speed: player.speed,
      grounded: player.grounded,
      stance: player.stance,
      walking,
      aiming: this.aiming,
    });
    const direction = applySpread(lookDirection(player.yaw, player.pitch), spread);
    const hit = castHitscan(physics, eye, direction, weapon.definition.range, exclude);
    this.emitShot(weapon, eye, direction, hit, weapon.definition.damage);
    this.soundListener?.("fire", weapon.definition.audio);

    const pitch = weapon.definition.recoil.pitch;
    const yaw = (Math.random() * 2 - 1) * weapon.definition.recoil.yaw;
    this.recoilPitch += pitch;
    this.recoilYaw += yaw;
    return { pitch, yaw };
  }

  private fireShotgun(
    weapon: WeaponRuntime,
    player: PlayerSnapshot,
    eye: { x: number; y: number; z: number },
    physics: PhysicsWorld,
    exclude: RAPIER.Collider | undefined,
    walking: boolean,
  ): { pitch: number; yaw: number } {
    const config = weapon.definition.shotgun!;
    weapon.magazine -= 1;
    this.cooldown = fireInterval(weapon.definition);
    const spread = currentSpread(weapon.definition, {
      speed: player.speed,
      grounded: player.grounded,
      stance: player.stance,
      walking,
      aiming: this.aiming,
    });
    const baseDirection = lookDirection(player.yaw, player.pitch);
    const pelletDamage = weapon.definition.damage;
    for (let i = 0; i < config.pellets; i += 1) {
      const direction = applySpread(baseDirection, spread + config.spread);
      const hit = castHitscan(physics, eye, direction, weapon.definition.range, exclude);
      this.emitShot(weapon, eye, direction, hit, pelletDamage, i);
    }
    this.soundListener?.("fire", weapon.definition.audio);
    const pitch = weapon.definition.recoil.pitch;
    const yaw = (Math.random() * 2 - 1) * weapon.definition.recoil.yaw;
    this.recoilPitch += pitch;
    this.recoilYaw += yaw;
    return { pitch, yaw };
  }

  private fireMelee(
    weapon: WeaponRuntime,
    player: PlayerSnapshot,
    eye: { x: number; y: number; z: number },
    physics: PhysicsWorld,
    exclude: RAPIER.Collider | undefined,
    _walking: boolean,
  ): { pitch: number; yaw: number } {
    const config = weapon.definition.melee!;
    this.cooldown = fireInterval(weapon.definition);
    const direction = lookDirection(player.yaw, player.pitch);
    const hit = castHitscan(physics, eye, direction, config.range, exclude);
    this.emitShot(weapon, eye, direction, hit, config.damage, undefined, true);
    this.soundListener?.("melee", weapon.definition.audio);
    const pitch = weapon.definition.recoil.pitch * 0.35;
    const yaw = (Math.random() * 2 - 1) * weapon.definition.recoil.yaw * 0.4;
    this.recoilPitch += pitch;
    this.recoilYaw += yaw;
    return { pitch, yaw };
  }

  private emitShot(
    weapon: WeaponRuntime,
    eye: { x: number; y: number; z: number },
    direction: { x: number; y: number; z: number },
    hit: HitscanHit | null,
    damage: number,
    pelletIndex?: number,
    melee?: boolean,
  ): void {
    this.shotListener?.({
      weaponId: weapon.definition.id,
      origin: eye,
      direction,
      hit,
      damage,
      pelletIndex,
      melee,
    });
  }

  private beginReload(weapon: WeaponRuntime): void {
    if (weapon.magazine >= weapon.definition.magazineSize || weapon.reserve <= 0) {
      return;
    }
    this.reloadTimer = weapon.definition.reloadSeconds;
    this.reloadSerial += 1;
    this.soundListener?.("reload", weapon.definition.audio);
  }

  private finishReload(weapon: WeaponRuntime): void {
    const needed = weapon.definition.magazineSize - weapon.magazine;
    const taken = Math.min(needed, weapon.reserve);
    weapon.magazine += taken;
    weapon.reserve -= taken;
    this.reloadTimer = 0;
  }

  private switchToSlot(slot: number): void {
    const index = this.weapons.findIndex((weapon) => weapon.definition.slot === slot);
    if (index < 0 || index === this.activeIndex) {
      return;
    }
    this.activeIndex = index;
    this.resetTimers();
    this.equipTimer = this.weapons[index].definition.equipSeconds;
    this.soundListener?.("switch", this.weapons[index].definition.audio);
  }

  private active(): WeaponRuntime | null {
    return this.weapons[this.activeIndex] ?? null;
  }

  private resetTimers(): void {
    this.reloadTimer = 0;
    this.cooldown = 0;
    this.burstLeft = 0;
  }
}