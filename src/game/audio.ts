/** Procedural Web Audio engine & cozy ambient feedback synthesizer (zero external files). */
export class EngineAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private nitroGain: GainNode | null = null;
  private nitroFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private muted = false;
  private started = false;

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.36, this.ctx.currentTime, 0.08);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock(fromUserGesture = false): void {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended' && fromUserGesture) {
        void this.ctx.resume().catch(() => {});
      }
      return;
    }
    if (!fromUserGesture && typeof navigator !== 'undefined' && navigator.userActivation && !navigator.userActivation.hasBeenActive) {
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.36;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Warm motorcycle twin-cylinder engine hum
      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 260;
      engineFilter.Q.value = 1.6;
      const engineGain = ctx.createGain();
      engineGain.gain.value = 0;

      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.value = 62;
      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.value = 124;

      osc1.connect(engineFilter);
      osc2.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(master);
      osc1.start();
      osc2.start();

      this.engineOsc = osc1;
      this.engineSubOsc = osc2;
      this.engineFilter = engineFilter;
      this.engineGain = engineGain;

      // Soft noise buffer shared by breeze & nitro whoosh
      const sampleRate = ctx.sampleRate;
      const length = sampleRate * 2;
      const noiseBuffer = ctx.createBuffer(1, length, sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const windSource = ctx.createBufferSource();
      windSource.buffer = noiseBuffer;
      windSource.loop = true;
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 420;
      windFilter.Q.value = 0.7;
      const windGain = ctx.createGain();
      windGain.gain.value = 0;
      windSource.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(master);
      windSource.start();
      this.windFilter = windFilter;
      this.windGain = windGain;

      const nitroSource = ctx.createBufferSource();
      nitroSource.buffer = noiseBuffer;
      nitroSource.loop = true;
      const nitroFilter = ctx.createBiquadFilter();
      nitroFilter.type = 'bandpass';
      nitroFilter.frequency.value = 680;
      nitroFilter.Q.value = 1.1;
      const nitroGain = ctx.createGain();
      nitroGain.gain.value = 0;
      nitroSource.connect(nitroFilter);
      nitroFilter.connect(nitroGain);
      nitroGain.connect(master);
      nitroSource.start();
      this.nitroFilter = nitroFilter;
      this.nitroGain = nitroGain;

      this.started = true;
    } catch {
      // Ignore browsers disallowing Web Audio
    }
  }

  public update(speed: number, maxSpeed: number, nitroActive: boolean, active: boolean): void {
    if (!this.ctx || !this.engineOsc || !this.engineSubOsc || !this.engineFilter || !this.engineGain) return;
    const now = this.ctx.currentTime;
    if (!active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.15);
      this.windGain?.gain.setTargetAtTime(0, now, 0.15);
      this.nitroGain?.gain.setTargetAtTime(0, now, 0.1);
      return;
    }
    const ratio = Math.min(1.45, Math.max(0, speed / Math.max(20, maxSpeed)));
    const baseFreq = 48 + ratio * 98 + (nitroActive ? 22 : 0);
    this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.06);
    this.engineSubOsc.frequency.setTargetAtTime(baseFreq * 1.99, now, 0.06);
    this.engineFilter.frequency.setTargetAtTime(220 + ratio * 640 + (nitroActive ? 340 : 0), now, 0.08);
    this.engineGain.gain.setTargetAtTime(0.08 + ratio * 0.11, now, 0.08);

    if (this.windFilter && this.windGain) {
      this.windFilter.frequency.setTargetAtTime(280 + ratio * 920, now, 0.1);
      this.windGain.gain.setTargetAtTime(0.015 + ratio * 0.075, now, 0.1);
    }
    if (this.nitroFilter && this.nitroGain) {
      this.nitroFilter.frequency.setTargetAtTime(nitroActive ? 920 + ratio * 480 : 480, now, 0.08);
      this.nitroGain.gain.setTargetAtTime(nitroActive ? 0.16 : 0, now, 0.07);
    }
  }

  public playChime(type: 'shift' | 'finish' | 'click' | 'upgrade'): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    try {
      const now = this.ctx.currentTime;
      const notes =
        type === 'finish'
          ? [523.25, 659.25, 783.99, 1046.5]
          : type === 'shift'
            ? [440, 554.37, 659.25]
            : type === 'upgrade'
              ? [392, 523.25, 783.99]
              : [520];
      notes.forEach((freq, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        const t = now + idx * 0.085;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.16, t + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.45);
      });
    } catch {
      // ignore
    }
  }

  public playHazardHit(kind: 'pothole' | 'oil' | 'puddle'): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    try {
      const now = this.ctx.currentTime;
      if (kind === 'pothole') {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(118, now);
        osc.frequency.exponentialRampToValueAtTime(34, now + 0.16);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.45, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.24);
      } else {
        const dur = kind === 'oil' ? 0.34 : 0.28;
        const len = Math.floor(this.ctx.sampleRate * dur);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(kind === 'oil' ? 1450 : 620, now);
        filter.frequency.exponentialRampToValueAtTime(kind === 'oil' ? 480 : 1280, now + dur);
        filter.Q.value = kind === 'oil' ? 2.4 : 0.85;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(kind === 'oil' ? 0.22 : 0.3, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        src.start(now);
      }
    } catch {
      // ignore
    }
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.started = false;
    }
  }
}
