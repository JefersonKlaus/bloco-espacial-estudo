/** Something that can voice the engines during playback. */
export interface ThrustSound {
  start(): void;
  /** 0 = silent, 1 = full thrust at sea level. */
  setLevel(level: number): void;
  stop(): void;
}

/** A filtered-noise rocket rumble made with the Web Audio API. */
export class EngineSound implements ThrustSound {
  private context: AudioContext | null = null;
  private gain: GainNode | null = null;
  private source: AudioBufferSourceNode | null = null;
  enabled = true;

  start(): void {
    if (!this.enabled || this.source) return;
    try {
      this.context ??= new AudioContext();
      const ctx = this.context;
      const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < data.length; i++) {
        last = (last + 0.04 * (Math.random() * 2 - 1)) / 1.04;
        data[i] = last * 3.5;
      }
      this.source = ctx.createBufferSource();
      this.source.buffer = buffer;
      this.source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 520;
      this.gain = ctx.createGain();
      this.gain.gain.value = 0;
      this.source.connect(filter).connect(this.gain).connect(ctx.destination);
      this.source.start();
      void ctx.resume();
    } catch {
      this.source = null;
    }
  }

  setLevel(level: number): void {
    if (!this.gain || !this.context) return;
    const target = this.enabled ? Math.max(0, Math.min(1, level)) * 0.5 : 0;
    this.gain.gain.setTargetAtTime(target, this.context.currentTime, 0.08);
  }

  stop(): void {
    try {
      this.source?.stop();
    } catch {
      /* already stopped */
    }
    this.source = null;
    this.gain = null;
  }
}
