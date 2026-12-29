import type { WeaponAudioConfig } from "../weapons/WeaponDefinition";
import type { WeaponSoundKind } from "../weapons/WeaponSystem";

/**
 * Browser audio foundation. Unlocks an AudioContext after a user gesture
 * and owns master gain. Weapon shots and reloads use short synthesized
 * tones until the later Howler mix.
 */
export class AudioEngine {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private volume = 1;
  private effectsScale = 1;

  async unlock(): Promise<void> {
    if (!this.context) {
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.context.destination);
    }
    if (this.context.state === "suspended") {
      await this.context.resume();
    }
  }

  setMasterVolume(volume: number): void {
    this.volume = Math.min(1, Math.max(0, volume));
    if (this.master) {
      this.master.gain.value = this.volume;
    }
  }

  setVolume(master: number, effects: number): void {
    this.setMasterVolume(master);
    this.effectsScale = Math.min(1, Math.max(0, effects));
  }

  get ready(): boolean {
    return this.context?.state === "running";
  }

  playTactical(kind: "throw" | "bounce" | "detonate" | "decoy"): void {
    if (!this.context || !this.master || this.context.state !== "running") {
      return;
    }
    if (kind === "throw") {
      this.noiseBurst(0.06, 0.22 * this.effectsScale, 420);
      return;
    }
    if (kind === "bounce") {
      this.tone(240, 0.03, 0.08 * this.effectsScale);
      return;
    }
    if (kind === "detonate") {
      this.noiseBurst(0.14, 0.55 * this.effectsScale, 280);
      this.tone(120, 0.12, 0.2 * this.effectsScale);
      return;
    }
    this.playWeapon("fire");
  }

  playCombat(kind: "hit" | "headshot" | "kill" | "hurt"): void {
    if (!this.context || !this.master || this.context.state !== "running") {
      return;
    }
    if (kind === "hit") {
      this.tone(880, 0.04, 0.08);
      return;
    }
    if (kind === "headshot") {
      this.tone(1240, 0.05, 0.1);
      return;
    }
    if (kind === "kill") {
      this.tone(520, 0.08, 0.12);
      window.setTimeout(() => this.tone(780, 0.08, 0.1), 70);
      return;
    }
    this.tone(160, 0.08, 0.14);
  }

  playWeapon(kind: "fire" | "reload" | "dry" | "switch"): void {
    this.playWeaponSound(null, kind);
  }

  playWeaponSound(audio: WeaponAudioConfig | null, kind: WeaponSoundKind): void {
    if (!this.context || !this.master || this.context.state !== "running") {
      return;
    }
    const profile = audio?.profile ?? "pistol";
    const toneHz = audio?.fireToneHz ?? 140;
    const noiseGain = audio?.fireNoiseGain ?? 0.5;
    if (kind === "fire") {
      const cutoff =
        profile === "sniper" ? 520 : profile === "shotgun" ? 640 : profile === "smg" ? 1100 : 900;
      this.noiseBurst(profile === "shotgun" ? 0.12 : 0.09, noiseGain, cutoff);
      this.tone(toneHz, profile === "sniper" ? 0.1 : 0.08, profile === "heavy_pistol" ? 0.32 : 0.26);
      return;
    }
    if (kind === "melee") {
      this.noiseBurst(0.05, 0.35, 400);
      this.tone(90, 0.06, 0.2);
      return;
    }
    if (kind === "reload") {
      const pitch = profile === "shotgun" ? 360 : profile === "rifle" || profile === "carbine" ? 480 : 420;
      this.tone(pitch, 0.04, 0.12);
      window.setTimeout(() => this.tone(pitch * 0.66, 0.05, 0.1), 180);
      window.setTimeout(() => this.tone(pitch * 1.2, 0.04, 0.12), profile === "shotgun" ? 520 : 420);
      return;
    }
    if (kind === "dry") {
      this.tone(180, 0.03, 0.08);
      return;
    }
    this.tone(240, 0.05, 0.08);
  }

  private tone(frequency: number, duration: number, gain: number): void {
    if (!this.context || !this.master) {
      return;
    }
    const osc = this.context.createOscillator();
    const amp = this.context.createGain();
    osc.frequency.value = frequency;
    amp.gain.value = gain * this.effectsScale;
    amp.gain.exponentialRampToValueAtTime(0.001, this.context.currentTime + duration);
    osc.connect(amp);
    amp.connect(this.master);
    osc.start();
    osc.stop(this.context.currentTime + duration);
  }

  private noiseBurst(duration: number, gain: number, cutoff: number): void {
    if (!this.context || !this.master) {
      return;
    }
    const length = Math.floor(this.context.sampleRate * duration);
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const amp = this.context.createGain();
    source.buffer = buffer;
    filter.type = "lowpass";
    filter.frequency.value = cutoff;
    amp.gain.value = gain * this.effectsScale;
    source.connect(filter);
    filter.connect(amp);
    amp.connect(this.master);
    source.start();
  }

  dispose(): void {
    void this.context?.close();
    this.context = null;
    this.master = null;
  }
}
