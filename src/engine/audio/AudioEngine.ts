/**
 * Browser audio foundation. Unlocks an AudioContext after a user gesture
 * and owns master gain. Playback banks come in the audio phase.
 */
export class AudioEngine {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private volume = 1;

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

  get ready(): boolean {
    return this.context?.state === "running";
  }

  dispose(): void {
    void this.context?.close();
    this.context = null;
    this.master = null;
  }
}
