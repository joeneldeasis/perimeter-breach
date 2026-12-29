import type { WeaponAudioConfig } from "../weapons/WeaponDefinition";
import type { WeaponSoundKind } from "../weapons/WeaponSystem";
import type { FootstepEvent } from "../../shared/types";
import type { AudioBusVolumes, FootstepSurface, ListenerState } from "../../shared/audio/types";
import { clamp } from "../../shared/math";
import { acousticBetween, listenerIndoor } from "./AcousticEnvironment";
import { ProceduralBufferLibrary, type BufferKey } from "./ProceduralBuffers";
import { SoundPool } from "./SoundPool";
import type { MapDocument } from "../maps/mapDocument";

const DEFAULT_VOLUMES: AudioBusVolumes = {
  master: 0.85,
  weapons: 0.9,
  footsteps: 0.75,
  environment: 0.55,
  ui: 0.7,
  announcements: 0.8,
};

/**
 * Pooled Web Audio spatial mix with procedural (original) buffers.
 * Unlocks on first user gesture to satisfy browser autoplay policies.
 */
export class SpatialAudioEngine {
  private context: AudioContext | null = null;
  private listener: AudioListener | null = null;
  private readonly buses = new Map<keyof AudioBusVolumes, GainNode>();
  private readonly pool = new SoundPool();
  private readonly buffers = new ProceduralBufferLibrary();
  private volumes: AudioBusVolumes = { ...DEFAULT_VOLUMES };
  private listenerState: ListenerState | null = null;
  private mapDocument: MapDocument | null = null;
  private mapId: string | null = null;
  private ambientOutdoor: AudioBufferSourceNode | null = null;
  private ambientIndoor: AudioBufferSourceNode | null = null;
  private ambientOutdoorGain: GainNode | null = null;
  private ambientIndoorGain: GainNode | null = null;
  /** Legacy effects bus maps to weapons + tactical levels. */
  private effectsScale = 1;

  async unlock(): Promise<void> {
    if (!this.context) {
      this.context = new AudioContext();
      this.listener = this.context.listener;
      this.wireBuses();
      this.pool.attach(this.context, this.buses.get("master")!);
      this.buffers.ensure(this.context);
      this.startAmbience();
    }
    if (this.context.state === "suspended") {
      await this.context.resume();
    }
  }

  get ready(): boolean {
    return this.context?.state === "running";
  }

  setBusVolumes(volumes: Partial<AudioBusVolumes> & { master?: number }): void {
    this.volumes = {
      master: clamp(volumes.master ?? this.volumes.master, 0, 1),
      weapons: clamp(volumes.weapons ?? this.volumes.weapons, 0, 1),
      footsteps: clamp(volumes.footsteps ?? this.volumes.footsteps, 0, 1),
      environment: clamp(volumes.environment ?? this.volumes.environment, 0, 1),
      ui: clamp(volumes.ui ?? this.volumes.ui, 0, 1),
      announcements: clamp(volumes.announcements ?? this.volumes.announcements, 0, 1),
    };
    this.applyBusGains();
  }

  /** @deprecated Use setBusVolumes; keeps older call sites working. */
  setVolume(master: number, effects: number): void {
    this.effectsScale = clamp(effects, 0, 1);
    this.setBusVolumes({
      master,
      weapons: this.volumes.weapons * effects,
      footsteps: this.volumes.footsteps,
      environment: this.volumes.environment,
      ui: this.volumes.ui,
      announcements: this.volumes.announcements,
    });
  }

  setMasterVolume(master: number): void {
    this.setBusVolumes({ master });
  }

  setMapContext(mapId: string | null, document: MapDocument | null): void {
    this.mapId = mapId;
    this.mapDocument = document;
    this.updateAmbienceMix();
  }

  updateListener(state: ListenerState): void {
    this.listenerState = state;
    if (!this.listener) {
      return;
    }
    const l = this.listener;
    if ("positionX" in l) {
      l.positionX.value = state.position.x;
      l.positionY.value = state.position.y;
      l.positionZ.value = state.position.z;
      l.forwardX.value = state.forward.x;
      l.forwardY.value = state.forward.y;
      l.forwardZ.value = state.forward.z;
      l.upX.value = state.up.x;
      l.upY.value = state.up.y;
      l.upZ.value = state.up.z;
    }
    this.updateAmbienceMix();
  }

  playFootstep(event: FootstepEvent, surface: FootstepSurface, local: boolean): void {
    const key: BufferKey = `footstep:${surface}`;
    const rate =
      event.stance === "crouch" ? 0.88 : event.walking ? 0.94 : event.speed > 4.5 ? 1.06 : 1;
    this.playBuffer(key, event.position, "footsteps", {
      local,
      playbackRate: rate,
      volume: event.stance === "crouch" ? 0.7 : 1,
      refDistance: local ? 0.6 : 1,
    });
  }

  playWeaponSound(
    audio: WeaponAudioConfig | null,
    kind: WeaponSoundKind,
    position?: { x: number; y: number; z: number },
    local = true,
  ): void {
    const profile = audio?.profile ?? "pistol";
    if (kind === "fire") {
      const fireKey = fireProfileKey(profile);
      this.playBuffer(fireKey, position ?? this.listenerState?.position, "weapons", { local, volume: 1 });
      return;
    }
    if (kind === "melee") {
      this.playBuffer("weapon:melee", position, "weapons", { local: true });
      return;
    }
    const map: Record<WeaponSoundKind, BufferKey> = {
      fire: "weapon:fire:pistol",
      reload: "weapon:reload",
      dry: "weapon:dry",
      switch: "weapon:switch",
      melee: "weapon:melee",
    };
    this.playBuffer(map[kind], position ?? this.listenerState?.position, "weapons", { local });
  }

  playImpact(
    position: { x: number; y: number; z: number },
    surface: "metal" | "masonry" | "dirt",
  ): void {
    const key: BufferKey = `impact:${surface}`;
    this.playBuffer(key, position, "weapons", { local: false, refDistance: 0.8, maxDistance: 35 });
  }

  playTactical(
    kind: "throw" | "bounce" | "detonate" | "decoy",
    position?: { x: number; y: number; z: number },
  ): void {
    const key: BufferKey = `tactical:${kind}`;
    this.playBuffer(key, position, "weapons", { local: false, volume: kind === "detonate" ? 1.1 : 0.9 });
  }

  playCombat(kind: "hit" | "headshot" | "kill" | "hurt"): void {
    if (kind === "hurt") {
      this.playBuffer("ui:click", undefined, "ui", { local: true, volume: 0.6 });
      return;
    }
    const tone = kind === "headshot" ? 1.2 : kind === "kill" ? 1.35 : 1;
    this.playBuffer(kind === "kill" ? "ui:confirm" : "ui:click", undefined, "ui", {
      local: true,
      volume: 0.35 * tone,
      playbackRate: tone,
    });
  }

  playUi(kind: "click" | "confirm" = "click"): void {
    this.playBuffer(kind === "confirm" ? "ui:confirm" : "ui:click", undefined, "ui", { local: true, volume: 0.45 });
  }

  announceRound(phase: "freeze" | "live" | "round-ended" | "match-ended"): void {
    if (phase === "freeze") {
      this.playBuffer("announce:freeze", undefined, "announcements", { local: true, volume: 0.9 });
    } else if (phase === "live") {
      this.playBuffer("announce:live", undefined, "announcements", { local: true, volume: 0.95 });
    } else {
      this.playBuffer("announce:end", undefined, "announcements", { local: true, volume: 0.85 });
    }
  }

  dispose(): void {
    this.stopAmbience();
    this.pool.dispose();
    this.buffers.dispose();
    for (const bus of this.buses.values()) {
      bus.disconnect();
    }
    this.buses.clear();
    void this.context?.close();
    this.context = null;
    this.listener = null;
  }

  private wireBuses(): void {
    if (!this.context) {
      return;
    }
    const master = this.context.createGain();
    master.connect(this.context.destination);
    this.buses.set("master", master);
    for (const id of ["weapons", "footsteps", "environment", "ui", "announcements"] as const) {
      const bus = this.context.createGain();
      bus.connect(master);
      this.buses.set(id, bus);
    }
    this.ambientOutdoorGain = this.context.createGain();
    this.ambientIndoorGain = this.context.createGain();
    this.ambientOutdoorGain.connect(this.buses.get("environment")!);
    this.ambientIndoorGain.connect(this.buses.get("environment")!);
    this.applyBusGains();
  }

  private applyBusGains(): void {
    const master = this.buses.get("master");
    if (!master) {
      return;
    }
    master.gain.value = this.volumes.master;
    this.buses.get("weapons")!.gain.value = this.volumes.weapons * this.effectsScale;
    this.buses.get("footsteps")!.gain.value = this.volumes.footsteps;
    this.buses.get("environment")!.gain.value = this.volumes.environment;
    this.buses.get("ui")!.gain.value = this.volumes.ui;
    this.buses.get("announcements")!.gain.value = this.volumes.announcements;
  }

  private busGain(id: keyof AudioBusVolumes): number {
    if (id === "master") {
      return this.volumes.master;
    }
    return this.volumes[id] * (id === "weapons" ? this.effectsScale : 1);
  }

  private playBuffer(
    key: BufferKey,
    position: { x: number; y: number; z: number } | undefined,
    bus: keyof AudioBusVolumes,
    options: {
      local?: boolean;
      volume?: number;
      refDistance?: number;
      maxDistance?: number;
      playbackRate?: number;
      loop?: boolean;
    } = {},
  ): void {
    if (!this.context || !this.ready) {
      return;
    }
    const buffer = this.buffers.get(key);
    if (!buffer) {
      return;
    }
    const pos = position ?? this.listenerState?.position ?? { x: 0, y: 0, z: 0 };
    const sourceIndoor = listenerIndoor(this.mapDocument, this.mapId, pos);
    const listenerIn = this.listenerState?.indoor ?? sourceIndoor;
    const dist = this.listenerState
      ? Math.hypot(
          pos.x - this.listenerState.position.x,
          pos.y - this.listenerState.position.y,
          pos.z - this.listenerState.position.z,
        )
      : 0;
    const profile = acousticBetween(listenerIn, sourceIndoor, dist);
    const busNode = this.buses.get(bus === "master" ? "master" : bus);
    if (!busNode) {
      return;
    }
    if (options.local && !position) {
      const dry = this.context.createBufferSource();
      dry.buffer = buffer;
      dry.playbackRate.value = options.playbackRate ?? 1;
      const gain = this.context.createGain();
      gain.gain.value = (options.volume ?? 1) * this.busGain(bus);
      dry.connect(gain);
      gain.connect(busNode);
      dry.start();
      dry.stop(this.context.currentTime + buffer.duration + 0.02);
      return;
    }
    this.pool.play(this.context, buffer, {
      position: pos,
      busGain: this.busGain(bus),
      localBlend: options.local ? 0.65 : 0,
      occlusion: profile.occlusion,
      volume: options.volume,
      refDistance: options.refDistance,
      maxDistance: options.maxDistance,
      playbackRate: options.playbackRate,
      loop: options.loop,
    });
  }

  private startAmbience(): void {
    if (!this.context || !this.ambientOutdoorGain || !this.ambientIndoorGain) {
      return;
    }
    const outdoor = this.buffers.get("ambient:outdoor");
    const indoor = this.buffers.get("ambient:indoor");
    if (!outdoor || !indoor) {
      return;
    }
    this.ambientOutdoor = this.context.createBufferSource();
    this.ambientOutdoor.buffer = outdoor;
    this.ambientOutdoor.loop = true;
    this.ambientOutdoor.connect(this.ambientOutdoorGain);
    this.ambientIndoor = this.context.createBufferSource();
    this.ambientIndoor.buffer = indoor;
    this.ambientIndoor.loop = true;
    this.ambientIndoor.connect(this.ambientIndoorGain);
    this.ambientOutdoor.start();
    this.ambientIndoor.start();
    this.updateAmbienceMix();
  }

  private updateAmbienceMix(): void {
    if (!this.ambientOutdoorGain || !this.ambientIndoorGain) {
      return;
    }
    const indoor = this.listenerState?.indoor ?? listenerIndoor(this.mapDocument, this.mapId, this.listenerState?.position ?? { x: 0, y: 0, z: 0 });
    this.ambientIndoorGain.gain.value = indoor ? 0.55 : 0.08;
    this.ambientOutdoorGain.gain.value = indoor ? 0.12 : 0.42;
  }

  private stopAmbience(): void {
    for (const node of [this.ambientOutdoor, this.ambientIndoor]) {
      if (!node) {
        continue;
      }
      try {
        node.stop();
      } catch {
        /* noop */
      }
      node.disconnect();
    }
    this.ambientOutdoor = null;
    this.ambientIndoor = null;
  }
}

function fireProfileKey(profile: string): BufferKey {
  if (profile === "rifle" || profile === "carbine") {
    return "weapon:fire:rifle";
  }
  if (profile === "shotgun") {
    return "weapon:fire:shotgun";
  }
  if (profile === "smg") {
    return "weapon:fire:smg";
  }
  if (profile === "sniper") {
    return "weapon:fire:sniper";
  }
  return "weapon:fire:pistol";
}