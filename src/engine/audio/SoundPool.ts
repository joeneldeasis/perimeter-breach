export interface PooledPlayback {
  stop(): void;
}

interface PoolVoice {
  source: AudioBufferSourceNode;
  panner: PannerNode;
  filter: BiquadFilterNode;
  gain: GainNode;
  busy: boolean;
  stopTimer: number | null;
}

const POOL_SIZE = 32;

export class SoundPool {
  private readonly voices: PoolVoice[] = [];

  attach(context: AudioContext, bus: GainNode): void {
    if (this.voices.length > 0) {
      return;
    }
    for (let i = 0; i < POOL_SIZE; i += 1) {
      const source = context.createBufferSource();
      const panner = context.createPanner();
      const filter = context.createBiquadFilter();
      const gain = context.createGain();
      panner.panningModel = "HRTF";
      panner.distanceModel = "inverse";
      panner.refDistance = 1.2;
      panner.maxDistance = 48;
      panner.rolloffFactor = 1.15;
      panner.coneInnerAngle = 360;
      filter.type = "lowpass";
      filter.frequency.value = 14000;
      source.connect(filter);
      filter.connect(panner);
      panner.connect(gain);
      gain.connect(bus);
      this.voices.push({ source, panner, filter, gain, busy: false, stopTimer: null });
    }
  }

  play(
    context: AudioContext,
    buffer: AudioBuffer,
    options: {
      position: { x: number; y: number; z: number };
      busGain: number;
      localBlend?: number;
      occlusion?: number;
      volume?: number;
      refDistance?: number;
      maxDistance?: number;
      playbackRate?: number;
      loop?: boolean;
    },
  ): PooledPlayback | null {
    const voice = this.voices.find((entry) => !entry.busy);
    if (!voice) {
      return null;
    }
    voice.busy = true;
    if (voice.stopTimer !== null) {
      window.clearTimeout(voice.stopTimer);
      voice.stopTimer = null;
    }
    try {
      voice.source.stop();
    } catch {
      /* already stopped */
    }
    voice.source.disconnect();
    voice.source = context.createBufferSource();
    voice.source.buffer = buffer;
    voice.source.loop = options.loop ?? false;
    voice.source.playbackRate.value = options.playbackRate ?? 1;
    voice.source.connect(voice.filter);

    const blend = options.localBlend ?? 0;
    voice.panner.positionX.value = options.position.x;
    voice.panner.positionY.value = options.position.y;
    voice.panner.positionZ.value = options.position.z;
    voice.panner.refDistance = options.refDistance ?? 1.2;
    voice.panner.maxDistance = options.maxDistance ?? 48;
    const occ = options.occlusion ?? 0;
    voice.filter.frequency.value = 14000 - occ * 9000;
    voice.gain.gain.value = (options.volume ?? 1) * options.busGain * (1 - blend * 0.35);

    voice.source.start();
    const duration = buffer.duration / (options.playbackRate ?? 1);
    voice.stopTimer = window.setTimeout(
      () => {
        voice.busy = false;
        voice.stopTimer = null;
      },
      Math.ceil(duration * 1000) + 30,
    );

    return {
      stop: () => {
        if (!voice.busy) {
          return;
        }
        try {
          voice.source.stop();
        } catch {
          /* noop */
        }
        voice.busy = false;
        if (voice.stopTimer !== null) {
          window.clearTimeout(voice.stopTimer);
          voice.stopTimer = null;
        }
      },
    };
  }

  dispose(): void {
    for (const voice of this.voices) {
      try {
        voice.source.stop();
      } catch {
        /* noop */
      }
      voice.source.disconnect();
      voice.filter.disconnect();
      voice.panner.disconnect();
      voice.gain.disconnect();
      if (voice.stopTimer !== null) {
        window.clearTimeout(voice.stopTimer);
      }
    }
    this.voices.length = 0;
  }
}