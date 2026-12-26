import { WeatherKind } from './types';

export type UiSoundKind = 'hover' | 'click' | 'confirm' | 'back' | 'start' | 'upgrade' | 'unlock';

/** Procedural Web Audio engine, weather ambience, and crisp game UI sound synthesizer. */
export class EngineAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineHarmOsc: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private nitroGain: GainNode | null = null;
  private nitroFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private lastGear = 1;
  private muted = false;
  private started = false;
  private lastHoverTs = 0;

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.4, this.ctx.currentTime, 0.08);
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
      master.gain.value = this.muted ? 0 : 0.4;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Rich layered motorcycle engine hum (fundamental + sub + exhaust harmonic)
      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 280;
      engineFilter.Q.value = 1.9;
      const engineGain = ctx.createGain();
      engineGain.gain.value = 0;

      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.value = 60;
      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.value = 120;
      const osc3 = ctx.createOscillator();
      osc3.type = 'square';
      osc3.frequency.value = 30;
      const subGain = ctx.createGain();
      subGain.gain.value = 0.28;

      osc1.connect(engineFilter);
      osc2.connect(engineFilter);
      osc3.connect(subGain);
      subGain.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(master);
      osc1.start();
      osc2.start();
      osc3.start();

      this.engineOsc = osc1;
      this.engineSubOsc = osc2;
      this.engineHarmOsc = osc3;
      this.engineFilter = engineFilter;
      this.engineGain = engineGain;

      // Shared pink-ish filtered noise buffer for wind, rain, and nitro whoosh
      const sampleRate = ctx.sampleRate;
      const length = sampleRate * 2;
      const noiseBuffer = ctx.createBuffer(1, length, sampleRate);
      const data = noiseBuffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.18) * 1.4;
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

      const rainSource = ctx.createBufferSource();
      rainSource.buffer = noiseBuffer;
      rainSource.loop = true;
      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'highpass';
      rainFilter.frequency.value = 1100;
      rainFilter.Q.value = 0.6;
      const rainGain = ctx.createGain();
      rainGain.gain.value = 0;
      rainSource.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(master);
      rainSource.start();
      this.rainFilter = rainFilter;
      this.rainGain = rainGain;

      const nitroSource = ctx.createBufferSource();
      nitroSource.buffer = noiseBuffer;
      nitroSource.loop = true;
      const nitroFilter = ctx.createBiquadFilter();
      nitroFilter.type = 'bandpass';
      nitroFilter.frequency.value = 680;
      nitroFilter.Q.value = 1.25;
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

  public update(
    speed: number,
    maxSpeed: number,
    nitroActive: boolean,
    active: boolean,
    weatherId: WeatherKind = 'clear',
    gear = 1,
    rpmRatio = 0.4,
  ): void {
    if (!this.ctx || !this.engineOsc || !this.engineSubOsc || !this.engineFilter || !this.engineGain) return;
    const now = this.ctx.currentTime;

    // Subtle rain / winter breeze ambience even on title screen
    if (this.rainGain && this.rainFilter) {
      const targetRain = weatherId === 'rain' ? (active ? 0.14 : 0.08) : weatherId === 'snow' ? 0.035 : 0;
      this.rainFilter.frequency.setTargetAtTime(weatherId === 'snow' ? 420 : 1280, now, 0.4);
      this.rainGain.gain.setTargetAtTime(targetRain, now, 0.45);
    }

    if (!active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.15);
      this.windGain?.gain.setTargetAtTime(0, now, 0.15);
      this.nitroGain?.gain.setTargetAtTime(0, now, 0.1);
      this.lastGear = 1;
      return;
    }

    // Play crisp mechanical shift thump when climbing gears
    if (gear > this.lastGear && this.lastGear > 0 && speed > 16) {
      this.playGearShift();
    }
    this.lastGear = gear;

    const ratio = Math.min(1.45, Math.max(0, speed / Math.max(20, maxSpeed)));
    const baseFreq = 46 + rpmRatio * 96 + (nitroActive ? 24 : 0);
    this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.045);
    this.engineSubOsc.frequency.setTargetAtTime(baseFreq * 1.99, now, 0.045);
    this.engineHarmOsc?.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.045);
    this.engineFilter.frequency.setTargetAtTime(210 + rpmRatio * 740 + (nitroActive ? 420 : 0), now, 0.06);
    this.engineGain.gain.setTargetAtTime(0.08 + ratio * 0.11, now, 0.07);

    if (this.windFilter && this.windGain) {
      this.windFilter.frequency.setTargetAtTime(280 + ratio * 980, now, 0.1);
      this.windGain.gain.setTargetAtTime(0.015 + ratio * 0.085, now, 0.1);
    }
    if (this.nitroFilter && this.nitroGain) {
      this.nitroFilter.frequency.setTargetAtTime(nitroActive ? 960 + ratio * 520 : 480, now, 0.08);
      this.nitroGain.gain.setTargetAtTime(nitroActive ? 0.18 : 0, now, 0.07);
    }
  }

  private playGearShift(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(72, now + 0.07);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.09);
    } catch {
      // ignore
    }
  }

  public playUi(kind: UiSoundKind): void {
    if (this.muted) return;
    if (kind !== 'hover') {
      this.unlock(true);
    }
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    try {
      const now = this.ctx.currentTime;
      if (kind === 'hover') {
        if (now - this.lastHoverTs < 0.055) return;
        this.lastHoverTs = now;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(760, now);
        osc.frequency.exponentialRampToValueAtTime(920, now + 0.025);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.026, now + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.036);
        return;
      }

      if (kind === 'click') {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(240, now + 0.045);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.11, now + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.06);
        return;
      }

      if (kind === 'back') {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(420, now);
        osc.frequency.exponentialRampToValueAtTime(195, now + 0.09);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.09, now + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.12);
        return;
      }

      if (kind === 'start') {
        // Ignition rev sweep + crisp launch chime
        const rev = this.ctx.createOscillator();
        const revFilter = this.ctx.createBiquadFilter();
        const revGain = this.ctx.createGain();
        rev.type = 'sawtooth';
        rev.frequency.setValueAtTime(72, now);
        rev.frequency.exponentialRampToValueAtTime(188, now + 0.18);
        rev.frequency.exponentialRampToValueAtTime(98, now + 0.36);
        revFilter.type = 'lowpass';
        revFilter.frequency.setValueAtTime(420, now);
        revFilter.frequency.exponentialRampToValueAtTime(1200, now + 0.18);
        revGain.gain.setValueAtTime(0.001, now);
        revGain.gain.linearRampToValueAtTime(0.16, now + 0.05);
        revGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
        rev.connect(revFilter);
        revFilter.connect(revGain);
        revGain.connect(this.masterGain);
        rev.start(now);
        rev.stop(now + 0.44);

        [523.25, 659.25, 783.99].forEach((freq, idx) => {
          if (!this.ctx || !this.masterGain) return;
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'triangle';
          const t = now + idx * 0.06;
          osc.frequency.setValueAtTime(freq, t);
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(0.1, t + 0.015);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
          osc.connect(g);
          g.connect(this.masterGain);
          osc.start(t);
          osc.stop(t + 0.3);
        });
        return;
      }

      const notes =
        kind === 'unlock'
          ? [392, 493.88, 587.33, 783.99]
          : kind === 'upgrade'
            ? [440, 554.37, 659.25, 880]
            : [493.88, 659.25];
      notes.forEach((freq, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = kind === 'confirm' ? 'triangle' : 'sine';
        const t = now + idx * 0.055;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.12, t + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.32);
      });
    } catch {
      // ignore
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
        osc.type = type === 'finish' ? 'triangle' : 'sine';
        const t = now + idx * 0.085;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.15, t + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.48);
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
        osc.frequency.setValueAtTime(125, now);
        osc.frequency.exponentialRampToValueAtTime(32, now + 0.18);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.5, now + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.26);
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
        gain.gain.linearRampToValueAtTime(kind === 'oil' ? 0.22 : 0.32, now + 0.02);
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
