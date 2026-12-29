import type { FootstepSurface } from "../../shared/audio/types";

export type BufferKey =
  | `footstep:${FootstepSurface}`
  | "weapon:fire:pistol"
  | "weapon:fire:rifle"
  | "weapon:fire:shotgun"
  | "weapon:fire:smg"
  | "weapon:fire:sniper"
  | "weapon:reload"
  | "weapon:dry"
  | "weapon:switch"
  | "weapon:melee"
  | "impact:metal"
  | "impact:masonry"
  | "impact:dirt"
  | "tactical:throw"
  | "tactical:bounce"
  | "tactical:detonate"
  | "tactical:decoy"
  | "ui:click"
  | "ui:confirm"
  | "announce:freeze"
  | "announce:live"
  | "announce:end"
  | "ambient:outdoor"
  | "ambient:indoor";

export class ProceduralBufferLibrary {
  private readonly cache = new Map<BufferKey, AudioBuffer>();

  ensure(context: AudioContext): void {
    const keys: BufferKey[] = [
      "footstep:concrete",
      "footstep:metal",
      "footstep:wood",
      "footstep:sand",
      "footstep:plaster",
      "footstep:trim",
      "footstep:site",
      "footstep:grate",
      "weapon:fire:pistol",
      "weapon:fire:rifle",
      "weapon:fire:shotgun",
      "weapon:fire:smg",
      "weapon:fire:sniper",
      "weapon:reload",
      "weapon:dry",
      "weapon:switch",
      "weapon:melee",
      "impact:metal",
      "impact:masonry",
      "impact:dirt",
      "tactical:throw",
      "tactical:bounce",
      "tactical:detonate",
      "tactical:decoy",
      "ui:click",
      "ui:confirm",
      "announce:freeze",
      "announce:live",
      "announce:end",
      "ambient:outdoor",
      "ambient:indoor",
    ];
    for (const key of keys) {
      if (!this.cache.has(key)) {
        this.cache.set(key, synthesize(context, key));
      }
    }
  }

  get(key: BufferKey): AudioBuffer | null {
    return this.cache.get(key) ?? null;
  }

  dispose(): void {
    this.cache.clear();
  }
}

function synthesize(context: AudioContext, key: BufferKey): AudioBuffer {
  if (key.startsWith("footstep:")) {
    return footstepBuffer(context, key.split(":")[1] as FootstepSurface);
  }
  if (key.startsWith("weapon:fire:")) {
    return weaponFireBuffer(context, key.split(":")[2] as string);
  }
  if (key === "weapon:reload") {
    return noiseTone(context, 0.32, [{ hz: 420, at: 0, gain: 0.22 }, { hz: 280, at: 0.14, gain: 0.18 }]);
  }
  if (key === "weapon:dry") {
    return noiseTone(context, 0.08, [{ hz: 180, at: 0, gain: 0.15 }]);
  }
  if (key === "weapon:switch") {
    return noiseTone(context, 0.1, [{ hz: 320, at: 0, gain: 0.12 }]);
  }
  if (key === "weapon:melee") {
    return noiseTone(context, 0.12, [{ hz: 90, at: 0, gain: 0.28 }], 380);
  }
  if (key.startsWith("impact:")) {
    const kind = key.split(":")[1];
    const cutoff = kind === "metal" ? 2200 : kind === "dirt" ? 520 : 1100;
    return noiseTone(context, kind === "metal" ? 0.06 : 0.09, [{ hz: cutoff, at: 0, gain: 0.35 }], cutoff);
  }
  if (key.startsWith("tactical:")) {
    const kind = key.split(":")[1];
    if (kind === "detonate") {
      return noiseTone(context, 0.22, [{ hz: 140, at: 0, gain: 0.5 }], 260);
    }
    if (kind === "decoy") {
      return weaponFireBuffer(context, "rifle");
    }
    return noiseTone(context, kind === "throw" ? 0.07 : 0.04, [{ hz: 420, at: 0, gain: 0.2 }]);
  }
  if (key === "ui:click") {
    return noiseTone(context, 0.035, [{ hz: 880, at: 0, gain: 0.08 }]);
  }
  if (key === "ui:confirm") {
    return noiseTone(context, 0.08, [{ hz: 620, at: 0, gain: 0.12 }, { hz: 980, at: 0.05, gain: 0.1 }]);
  }
  if (key.startsWith("announce:")) {
    const tone = key === "announce:freeze" ? 440 : key === "announce:live" ? 620 : 320;
    return noiseTone(context, 0.35, [{ hz: tone, at: 0, gain: 0.25 }, { hz: tone * 1.25, at: 0.12, gain: 0.18 }]);
  }
  return ambientLoopBuffer(context, key === "ambient:indoor");
}

function footstepBuffer(context: AudioContext, surface: FootstepSurface): AudioBuffer {
  const profiles: Record<FootstepSurface, { duration: number; cutoff: number; thump: number }> = {
    concrete: { duration: 0.07, cutoff: 900, thump: 110 },
    metal: { duration: 0.055, cutoff: 1800, thump: 140 },
    grate: { duration: 0.05, cutoff: 2200, thump: 160 },
    wood: { duration: 0.08, cutoff: 700, thump: 95 },
    sand: { duration: 0.09, cutoff: 480, thump: 80 },
    plaster: { duration: 0.075, cutoff: 820, thump: 100 },
    trim: { duration: 0.065, cutoff: 1000, thump: 115 },
    site: { duration: 0.072, cutoff: 760, thump: 105 },
  };
  const profile = profiles[surface] ?? profiles.concrete;
  return noiseTone(context, profile.duration, [{ hz: profile.thump, at: 0, gain: 0.32 }], profile.cutoff);
}

function weaponFireBuffer(context: AudioContext, profile: string): AudioBuffer {
  const duration =
    profile === "shotgun" ? 0.14 : profile === "sniper" ? 0.11 : profile === "smg" ? 0.07 : 0.085;
  const cutoff =
    profile === "sniper" ? 520 : profile === "shotgun" ? 640 : profile === "smg" ? 1100 : 900;
  const hz =
    profile === "sniper" ? 95 : profile === "shotgun" ? 120 : profile === "rifle" ? 150 : profile === "smg" ? 180 : 140;
  return noiseTone(context, duration, [{ hz, at: 0, gain: 0.42 }], cutoff);
}

function noiseTone(
  context: AudioContext,
  duration: number,
  tones: Array<{ hz: number; at: number; gain: number }>,
  noiseCutoff = 900,
): AudioBuffer {
  const sampleRate = context.sampleRate;
  const length = Math.floor(sampleRate * duration);
  const buffer = context.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    const t = i / sampleRate;
    let sample = (Math.random() * 2 - 1) * Math.exp(-t * 28);
    for (const tone of tones) {
      if (t >= tone.at) {
        sample += Math.sin((t - tone.at) * tone.hz * Math.PI * 2) * tone.gain * Math.exp(-(t - tone.at) * 18);
      }
    }
    data[i] = sample * (1 - i / length);
  }
  const filtered = context.createBuffer(1, length, sampleRate);
  const out = filtered.getChannelData(0);
  let state = 0;
  const coef = noiseCutoff / (noiseCutoff + sampleRate);
  for (let i = 0; i < length; i += 1) {
    state = coef * state + (1 - coef) * data[i];
    out[i] = state;
  }
  return filtered;
}

function ambientLoopBuffer(context: AudioContext, indoor: boolean): AudioBuffer {
  const duration = 2.4;
  const sampleRate = context.sampleRate;
  const length = Math.floor(sampleRate * duration);
  const buffer = context.createBuffer(2, length, sampleRate);
  for (let channel = 0; channel < 2; channel += 1) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < length; i += 1) {
      const t = i / sampleRate;
      const wind = (Math.random() * 2 - 1) * (indoor ? 0.015 : 0.035);
      const hum = Math.sin(t * (indoor ? 42 : 28) * Math.PI * 2) * (indoor ? 0.012 : 0.006);
      data[i] = wind + hum;
    }
  }
  return buffer;
}