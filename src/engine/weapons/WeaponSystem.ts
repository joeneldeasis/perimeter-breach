import type RAPIER from "@dimforge/rapier3d-compat";
import type { PlayerSnapshot } from "../../shared/types";
import type { PhysicsWorld } from "../physics/PhysicsWorld";
import { applySpread, currentSpread, lookDirection } from "./ballistics";
import { castHitscan, type HitscanHit } from "./Hitscan";
import { fireInterval, type WeaponDefinition } from "./WeaponDefinition";

export interface WeaponIntent {
  fireHeld: boolean;
  firePressed: boolean;
  reloadPressed: boolean;
  slot: number | null;
}

export interface WeaponHud {
  id: string;
  name: string;
  magazine: number;
  reserve: number;
  reloading: boolean;
}

export interface ShotEvent {
  weaponId: string;
  origin: { x: number; y: number; z: number };
  direction: { x: number; y: number; z: number };
  hit: HitscanHit | null;
  damage: number;
}

interface WeaponRuntime {
  definition: WeaponDefinition;
  magazine: number;
  reserve: number;
}

export class WeaponSystem {
  enabled = false;
  private weapons: WeaponRuntime[] = [];
  private activeIndex = 0;
  private cooldown = 0;
  private reloadTimer = 0;
  private reloadSerial = 0;
  private equipTimer = 0;
  private recoilPitch = 0;
  private recoilYaw = 0;
  private burstLeft = 0;
  private shotListener: ((event: ShotEvent) => void) | null = null;
  private soundListener: ((kind: "fire" | "reload" | "dry" | "switch") => void) | null = null;

  load(definitions: WeaponDefinition[]): void {
    this.weapons = definitions
      .slice()
      .sort((a, b) => a.slot - b.slot)
      .map((definition) => ({
        definition,
        magazine: definition.magazineSize,
        reserve: definition.reserveAmmo,
      }));
    this.activeIndex = 0;
    this.enabled = this.weapons.length > 0;
    this.equipTimer = this.active()?.definition.equipSeconds ?? 0;
  }

  onShot(listener: (event: ShotEvent) => void): void {
    this.shotListener = listener;
  }

  onSound(listener: (kind: "fire" | "reload" | "dry" | "switch") => void): void {
    this.soundListener = listener;
  }

  getActiveWeaponId(): string | null {
    return this.active()?.definition.id ?? null;
  }

  getActiveDefinition(): WeaponDefinition | null {
    return this.active()?.definition ?? null;
  }

  refill(): void {
    for (const weapon of this.weapons) {
      weapon.magazine = weapon.definition.magazineSize;
      weapon.reserve = weapon.definition.reserveAmmo;
    }
    this.reloadTimer = 0;
    this.cooldown = 0;
    this.burstLeft = 0;
    this.equipTimer = this.active()?.definition.equipSeconds ?? 0;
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
    };
  }

  viewState(): {
    definition: WeaponDefinition | null;
    equip: number;
    reload: number;
    reloadSerial: number;
    fire: number;
    recoilPitch: number;
    recoilYaw: number;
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
      return { pitch: 0, yaw: 0 };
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
    } else if (intent.reloadPressed) {
      this.beginReload(current);
    }

    let pitchKick = 0;
    let yawKick = 0;
    if (current.definition.fireMode === "burst" && intent.firePressed) {
      this.burstLeft = 3;
    }
    const wantsFire =
      current.definition.fireMode === "auto"
        ? intent.fireHeld
        : current.definition.fireMode === "burst"
          ? this.burstLeft > 0
          : intent.firePressed;
    if (wantsFire && this.equipTimer <= 0 && this.reloadTimer <= 0 && this.cooldown <= 0) {
      if (current.magazine <= 0) {
        this.soundListener?.("dry");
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
    weapon.magazine -= 1;
    this.cooldown = fireInterval(weapon.definition);
    const spread = currentSpread(weapon.definition, {
      speed: player.speed,
      grounded: player.grounded,
      stance: player.stance,
      walking,
    });
    const direction = applySpread(lookDirection(player.yaw, player.pitch), spread);
    const hit = castHitscan(physics, eye, direction, weapon.definition.range, exclude);
    this.shotListener?.({
      weaponId: weapon.definition.id,
      origin: eye,
      direction,
      hit,
      damage: weapon.definition.damage,
    });
    this.soundListener?.("fire");

    const pitch = weapon.definition.recoil.pitch;
    const yaw = (Math.random() * 2 - 1) * weapon.definition.recoil.yaw;
    this.recoilPitch += pitch;
    this.recoilYaw += yaw;
    return { pitch, yaw };
  }

  private beginReload(weapon: WeaponRuntime): void {
    if (weapon.magazine >= weapon.definition.magazineSize || weapon.reserve <= 0) {
      return;
    }
    this.reloadTimer = weapon.definition.reloadSeconds;
    this.reloadSerial += 1;
    this.soundListener?.("reload");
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
    this.reloadTimer = 0;
    this.cooldown = 0;
    this.burstLeft = 0;
    this.equipTimer = this.weapons[index].definition.equipSeconds;
    this.soundListener?.("switch");
  }

  private active(): WeaponRuntime | null {
    return this.weapons[this.activeIndex] ?? null;
  }
}
