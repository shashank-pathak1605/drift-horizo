import { BikeArchetype, RadioStationId } from './types';

/** Procedural Web Audio engine, exhaust notes, tunnel reverb, ambience & 3-station radio synthesizer. */
export class EngineAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineThirdOsc: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private engineDryGain: GainNode | null = null;
  private engineWetGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;

  private nitroGain: GainNode | null = null;
  private nitroFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windPanner: StereoPannerNode | null = null;
  private tireWetGain: GainNode | null = null;
  private tireWetFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private cricketGain: GainNode | null = null;
  private cricketOsc: OscillatorNode | null = null;
  private cricketLfo: OscillatorNode | null = null;
  private radioGain: GainNode | null = null;
  private radioTimer: number | null = null;
  private radioStep = 0;

  private archetype: BikeArchetype = 'tourer';
  private muted = false;
  private radioEnabled = false;
  private radioStation: RadioStationId = 'off';
  private started = false;
  private lastActive = false;

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.36, this.ctx.currentTime, 0.08);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setRadioEnabled(enabled: boolean): void {
    this.setRadioStation(enabled ? (this.radioStation === 'off' ? 'lofi-dusk' : this.radioStation) : 'off');
  }

  public setRadioStation(station: RadioStationId): void {
    this.radioStation = station;
    this.radioEnabled = station !== 'off';
    if (this.radioGain && this.ctx) {
      this.radioGain.gain.setTargetAtTime(this.radioEnabled ? 0.16 : 0, this.ctx.currentTime, 0.2);
    }
    if (this.radioTimer !== null) {
      window.clearInterval(this.radioTimer);
      this.radioTimer = null;
    }
    if (this.radioEnabled && this.started) {
      this.startRadioLoop();
    }
  }

  public getRadioStation(): RadioStationId {
    return this.radioStation;
  }

  public isRadioEnabled(): boolean {
    return this.radioEnabled;
  }

  public setBikeArchetype(archetype: BikeArchetype): void {
    this.archetype = archetype;
    if (!this.engineOsc || !this.engineSubOsc || !this.engineThirdOsc || !this.engineFilter) return;
    if (archetype === 'tourer') {
      this.engineOsc.type = 'sawtooth';
      this.engineSubOsc.type = 'triangle';
      this.engineThirdOsc.type = 'sine';
      this.engineFilter.Q.value = 1.6;
    } else if (archetype === 'scrambler') {
      this.engineOsc.type = 'sawtooth';
      this.engineSubOsc.type = 'square';
      this.engineThirdOsc.type = 'triangle';
      this.engineFilter.Q.value = 2.4;
    } else if (archetype === 'caferacer') {
      this.engineOsc.type = 'sawtooth';
      this.engineSubOsc.type = 'sawtooth';
      this.engineThirdOsc.type = 'triangle';
      this.engineFilter.Q.value = 2.0;
    } else {
      // superbike inline-4 scream
      this.engineOsc.type = 'sawtooth';
      this.engineSubOsc.type = 'sawtooth';
      this.engineThirdOsc.type = 'square';
      this.engineFilter.Q.value = 1.9;
    }
  }

  private createTunnelImpulse(ctx: AudioContext): AudioBuffer {
    const duration = 1.45;
    const length = Math.floor(ctx.sampleRate * duration);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const decay = Math.pow(1 - i / length, 2.35);
        // Subtle early slap reflections + smooth diffuse tail
        const slap = i === Math.floor(ctx.sampleRate * 0.045) || i === Math.floor(ctx.sampleRate * 0.095) ? 0.45 : 0;
        data[i] = ((Math.random() * 2 - 1) * 0.48 + slap) * decay;
      }
    }
    return impulse;
  }

  private startRadioLoop(): void {
    if (this.radioTimer !== null || typeof window === 'undefined' || !this.radioEnabled) return;
    const station = this.radioStation === 'off' ? 'lofi-dusk' : this.radioStation;
    const chords =
      station === 'synth-horizon'
        ? [
            [110.0, 164.81, 220.0, 261.63], // Am
            [87.31, 130.81, 174.61, 220.0], // F
            [130.81, 196.0, 261.63, 329.63], // C
            [98.0, 146.83, 196.0, 246.94], // G
          ]
        : station === 'acoustic-rain'
          ? [
              [196.0, 246.94, 293.66, 392.0], // G
              [164.81, 196.0, 246.94, 329.63], // Em
              [130.81, 164.81, 196.0, 261.63], // C
              [146.83, 220.0, 293.66, 369.99], // D
            ]
          : [
              [174.61, 220.0, 261.63, 329.63], // Fmaj7
              [164.81, 196.0, 246.94, 293.66], // Em7
              [146.83, 174.61, 220.0, 261.63], // Dm7
              [130.81, 164.81, 196.0, 246.94], // Cmaj7
            ];

    const stepMs = station === 'synth-horizon' ? 420 : station === 'acoustic-rain' ? 540 : 680;
    const playStep = () => {
      if (!this.ctx || !this.radioGain || !this.radioEnabled || this.muted) return;
      if (this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const bar = Math.floor(this.radioStep / 4) % chords.length;
      const beat = this.radioStep % 4;
      const chord = chords[bar];

      if (station === 'synth-horizon') {
        // Warm retro arpeggiator + soft pulsing bass
        const arpNote = chord[beat % chord.length] * 2;
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(arpNote, now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1450, now);
        filter.frequency.exponentialRampToValueAtTime(420, now + 0.36);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.09, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.radioGain);
        osc.start(now);
        osc.stop(now + 0.4);

        if (beat === 0 || beat === 2) {
          const bass = this.ctx.createOscillator();
          const bGain = this.ctx.createGain();
          bass.type = 'triangle';
          bass.frequency.setValueAtTime(chord[0] * 0.5, now);
          bGain.gain.setValueAtTime(0.0001, now);
          bGain.gain.linearRampToValueAtTime(0.18, now + 0.02);
          bGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
          bass.connect(bGain);
          bGain.connect(this.radioGain);
          bass.start(now);
          bass.stop(now + 0.74);
        }
      } else if (station === 'acoustic-rain') {
        // Finger-picked acoustic guitar style harmonic plucks
        const pickFreq = chord[(beat === 3 ? 2 : beat) % chord.length] * (beat === 2 ? 2 : 1);
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(pickFreq, now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(2200, now);
        filter.frequency.exponentialRampToValueAtTime(620, now + 0.65);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.14, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.radioGain);
        osc.start(now);
        osc.stop(now + 0.9);
      } else {
        // Cozy lo-fi chillhop chords + muted kick & rim
        if (beat === 0 || beat === 2) {
          const dur = beat === 0 ? 1.55 : 0.9;
          chord.forEach((freq, idx) => {
            if (!this.ctx || !this.radioGain) return;
            const osc = this.ctx.createOscillator();
            const filter = this.ctx.createBiquadFilter();
            const gain = this.ctx.createGain();
            osc.type = idx === 0 ? 'triangle' : 'sine';
            osc.frequency.setValueAtTime(freq * (beat === 2 && idx === 3 ? 2 : 1), now);
            osc.detune.value = (idx - 1.5) * 4.5;
            filter.type = 'lowpass';
            filter.frequency.value = 920;
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.linearRampToValueAtTime(idx === 0 ? 0.16 : 0.085, now + 0.08);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
            osc.connect(filter);
            filter.connect(gain);
            gain.connect(this.radioGain);
            osc.start(now);
            osc.stop(now + dur + 0.05);
          });

          const kick = this.ctx.createOscillator();
          const kGain = this.ctx.createGain();
          kick.type = 'sine';
          kick.frequency.setValueAtTime(92, now);
          kick.frequency.exponentialRampToValueAtTime(42, now + 0.11);
          kGain.gain.setValueAtTime(0.0001, now);
          kGain.gain.linearRampToValueAtTime(0.18, now + 0.01);
          kGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);
          kick.connect(kGain);
          kGain.connect(this.radioGain);
          kick.start(now);
          kick.stop(now + 0.19);
        }
        if (beat === 1 || beat === 3) {
          const len = Math.floor(this.ctx.sampleRate * 0.045);
          const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
          const d = buf.getChannelData(0);
          for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
          const src = this.ctx.createBufferSource();
          src.buffer = buf;
          const hp = this.ctx.createBiquadFilter();
          hp.type = 'highpass';
          hp.frequency.value = 4200;
          const g = this.ctx.createGain();
          g.gain.value = 0.045;
          src.connect(hp);
          hp.connect(g);
          g.connect(this.radioGain);
          src.start(now);
        }
      }

      this.radioStep = (this.radioStep + 1) % 16;
    };

    playStep();
    this.radioTimer = window.setInterval(playStep, stepMs);
  }

  public unlock(fromUserGesture = false): void {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended' && fromUserGesture) {
        void this.ctx.resume().catch(() => {});
      }
      if (this.radioEnabled) this.startRadioLoop();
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

      // Engine bus with dry path + procedural tunnel reverb wet path
      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 280;
      engineFilter.Q.value = 1.6;
      const engineGain = ctx.createGain();
      engineGain.gain.value = 0;

      const engineDry = ctx.createGain();
      engineDry.gain.value = 1.0;
      const engineWet = ctx.createGain();
      engineWet.gain.value = 0.0;

      const reverb = ctx.createConvolver();
      reverb.buffer = this.createTunnelImpulse(ctx);
      this.reverbNode = reverb;

      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.value = 62;
      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.value = 124;
      const osc3 = ctx.createOscillator();
      osc3.type = 'sine';
      osc3.frequency.value = 186;
      const osc3Gain = ctx.createGain();
      osc3Gain.gain.value = 0.32;

      osc1.connect(engineFilter);
      osc2.connect(engineFilter);
      osc3.connect(osc3Gain);
      osc3Gain.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(engineDry);
      engineGain.connect(engineWet);
      engineDry.connect(master);
      engineWet.connect(reverb);
      reverb.connect(master);

      osc1.start();
      osc2.start();
      osc3.start();

      this.engineOsc = osc1;
      this.engineSubOsc = osc2;
      this.engineThirdOsc = osc3;
      this.engineFilter = engineFilter;
      this.engineGain = engineGain;
      this.engineDryGain = engineDry;
      this.engineWetGain = engineWet;
      this.setBikeArchetype(this.archetype);

      // Shared white/pinkish noise buffer
      const sampleRate = ctx.sampleRate;
      const length = sampleRate * 2.5;
      const noiseBuffer = ctx.createBuffer(1, length, sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      // Wind breeze with gentle stereo pan tied to lean angle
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
      if (typeof ctx.createStereoPanner === 'function') {
        const windPanner = ctx.createStereoPanner();
        windPanner.pan.value = 0;
        windGain.connect(windPanner);
        windPanner.connect(master);
        this.windPanner = windPanner;
      } else {
        windGain.connect(master);
      }
      windSource.start();
      this.windFilter = windFilter;
      this.windGain = windGain;

      // Nitro jet rush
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

      // Tire hiss tied to wet road surface
      const tireSource = ctx.createBufferSource();
      tireSource.buffer = noiseBuffer;
      tireSource.loop = true;
      const tireFilter = ctx.createBiquadFilter();
      tireFilter.type = 'bandpass';
      tireFilter.frequency.value = 1800;
      tireFilter.Q.value = 0.9;
      const tireGain = ctx.createGain();
      tireGain.gain.value = 0;
      tireSource.connect(tireFilter);
      tireFilter.connect(tireGain);
      tireGain.connect(master);
      tireSource.start();
      this.tireWetFilter = tireFilter;
      this.tireWetGain = tireGain;

      // Gentle ambient rain patter
      const rainSource = ctx.createBufferSource();
      rainSource.buffer = noiseBuffer;
      rainSource.loop = true;
      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'highpass';
      rainFilter.frequency.value = 2400;
      const rainGain = ctx.createGain();
      rainGain.gain.value = 0;
      rainSource.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(master);
      rainSource.start();
      this.rainFilter = rainFilter;
      this.rainGain = rainGain;

      // Cozy distant night crickets
      const cricketOsc = ctx.createOscillator();
      cricketOsc.type = 'sine';
      cricketOsc.frequency.value = 4150;
      const cricketAmp = ctx.createGain();
      cricketAmp.gain.value = 0.5;
      const cricketLfo = ctx.createOscillator();
      cricketLfo.type = 'square';
      cricketLfo.frequency.value = 3.2;
      const cricketLfoGain = ctx.createGain();
      cricketLfoGain.gain.value = 0.45;
      cricketLfo.connect(cricketLfoGain);
      cricketLfoGain.connect(cricketAmp.gain);
      const cricketGain = ctx.createGain();
      cricketGain.gain.value = 0;
      cricketOsc.connect(cricketAmp);
      cricketAmp.connect(cricketGain);
      cricketGain.connect(master);
      cricketOsc.start();
      cricketLfo.start();
      this.cricketOsc = cricketOsc;
      this.cricketLfo = cricketLfo;
      this.cricketGain = cricketGain;

      // Lo-fi synth radio bus
      const radioGain = ctx.createGain();
      radioGain.gain.value = this.radioEnabled ? 0.16 : 0;
      radioGain.connect(master);
      this.radioGain = radioGain;

      this.started = true;
      if (this.radioEnabled) {
        this.startRadioLoop();
      }
    } catch {
      // Ignore browsers disallowing Web Audio
    }
  }

  public update(
    speed: number,
    maxSpeed: number,
    nitroActive: boolean,
    active: boolean,
    env?: { tunnelFactor?: number; wetness?: number; rainFactor?: number; nightFactor?: number; leanAngle?: number },
  ): void {
    if (!this.ctx || !this.engineOsc || !this.engineSubOsc || !this.engineThirdOsc || !this.engineFilter || !this.engineGain) return;
    const now = this.ctx.currentTime;
    this.lastActive = active;
    if (!active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.14);
      this.windGain?.gain.setTargetAtTime(0, now, 0.14);
      this.nitroGain?.gain.setTargetAtTime(0, now, 0.1);
      this.tireWetGain?.gain.setTargetAtTime(0, now, 0.12);
      this.rainGain?.gain.setTargetAtTime(0, now, 0.18);
      this.cricketGain?.gain.setTargetAtTime(0, now, 0.2);
      return;
    }

    const ratio = Math.min(1.48, Math.max(0, speed / Math.max(20, maxSpeed)));
    const tunnel = Math.max(0, Math.min(1, env?.tunnelFactor ?? 0));
    const wetness = Math.max(0, Math.min(1, env?.wetness ?? 0));
    const rainFactor = Math.max(0, Math.min(1, env?.rainFactor ?? 0));
    const nightFactor = Math.max(0, Math.min(1, env?.nightFactor ?? 0));

    // Per-archetype exhaust voice tuning
    let baseFreq = 48 + ratio * 98;
    let subMult = 1.99;
    let thirdMult = 2.98;
    let filterBase = 230;
    let filterSpan = 640;

    if (this.archetype === 'scrambler') {
      baseFreq = 38 + ratio * 74;
      subMult = 1.49; // punchy uneven thumper
      thirdMult = 2.02;
      filterBase = 260;
      filterSpan = 560;
    } else if (this.archetype === 'caferacer') {
      baseFreq = 56 + ratio * 112;
      subMult = 2.01;
      thirdMult = 3.0;
      filterBase = 290;
      filterSpan = 760;
    } else if (this.archetype === 'superbike') {
      baseFreq = 82 + ratio * 176;
      subMult = 1.995;
      thirdMult = 2.5;
      filterBase = 380;
      filterSpan = 1280;
    }

    const nitroBoost = nitroActive ? (this.archetype === 'superbike' ? 38 : 22) : 0;
    this.engineOsc.frequency.setTargetAtTime(baseFreq + nitroBoost, now, 0.055);
    this.engineSubOsc.frequency.setTargetAtTime((baseFreq + nitroBoost) * subMult, now, 0.055);
    this.engineThirdOsc.frequency.setTargetAtTime((baseFreq + nitroBoost) * thirdMult, now, 0.055);
    this.engineFilter.frequency.setTargetAtTime(filterBase + ratio * filterSpan + (nitroActive ? 380 : 0) + tunnel * 260, now, 0.075);
    this.engineGain.gain.setTargetAtTime(0.08 + ratio * 0.105 + tunnel * 0.025, now, 0.08);

    // Tunnel echo wet/dry mix
    if (this.engineDryGain && this.engineWetGain) {
      this.engineDryGain.gain.setTargetAtTime(1.0 - tunnel * 0.25, now, 0.12);
      this.engineWetGain.gain.setTargetAtTime(tunnel * 0.85, now, 0.12);
    }

    if (this.windFilter && this.windGain) {
      this.windFilter.frequency.setTargetAtTime(280 + ratio * 920 - tunnel * 110, now, 0.1);
      this.windGain.gain.setTargetAtTime((0.015 + ratio * 0.07) * (1 - tunnel * 0.55), now, 0.1);
      if (this.windPanner) {
        const pan = Math.max(-0.55, Math.min(0.55, (env?.leanAngle ?? 0) * 1.15));
        this.windPanner.pan.setTargetAtTime(pan, now, 0.1);
      }
    }
    if (this.nitroFilter && this.nitroGain) {
      this.nitroFilter.frequency.setTargetAtTime(nitroActive ? 920 + ratio * 480 : 480, now, 0.08);
      this.nitroGain.gain.setTargetAtTime(nitroActive ? 0.16 : 0, now, 0.07);
    }
    if (this.tireWetFilter && this.tireWetGain) {
      this.tireWetFilter.frequency.setTargetAtTime(1400 + ratio * 1500, now, 0.12);
      this.tireWetGain.gain.setTargetAtTime(wetness * Math.min(1, ratio * 1.15) * 0.125, now, 0.12);
    }
    if (this.rainGain && this.rainFilter) {
      this.rainGain.gain.setTargetAtTime(rainFactor * (1 - tunnel * 0.72) * 0.072, now, 0.22);
    }
    if (this.cricketGain && this.cricketOsc && this.cricketLfo) {
      const quietWeather = 1 - rainFactor * 0.9;
      this.cricketGain.gain.setTargetAtTime(nightFactor * quietWeather * (1 - tunnel * 0.85) * 0.014 * (1 - Math.min(0.65, ratio * 0.5)), now, 0.35);
    }
  }

  public playComboCue(kind: 'nearMiss' | 'slipstream' | 'checkpoint' | 'cleanBonus'): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    try {
      const now = this.ctx.currentTime;
      if (kind === 'nearMiss') {
        // Quick crisp whoosh + bright chime
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(580, now);
        osc.frequency.exponentialRampToValueAtTime(1040, now + 0.09);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.14, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.2);
      } else if (kind === 'checkpoint') {
        [659.25, 880].forEach((f, i) => {
          if (!this.ctx || !this.masterGain) return;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'sine';
          const t = now + i * 0.075;
          osc.frequency.setValueAtTime(f, t);
          gain.gain.setValueAtTime(0.001, t);
          gain.gain.linearRampToValueAtTime(0.14, t + 0.018);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
          osc.connect(gain);
          gain.connect(this.masterGain);
          osc.start(t);
          osc.stop(t + 0.3);
        });
      } else if (kind === 'slipstream') {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(360, now);
        osc.frequency.exponentialRampToValueAtTime(620, now + 0.22);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.09, now + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.3);
      } else {
        this.playChime('finish');
      }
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

  public playUi(kind: 'hover' | 'click' | 'tab' | 'select' | 'back' | 'start' | 'pause' | 'upgrade' | 'wallBump'): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    try {
      const now = this.ctx.currentTime;
      if (kind === 'hover') {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(920, now);
        osc.frequency.exponentialRampToValueAtTime(1180, now + 0.032);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.032, now + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.05);
        return;
      }
      if (kind === 'click' || kind === 'tab') {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = kind === 'tab' ? 'triangle' : 'square';
        const f0 = kind === 'tab' ? 680 : 540;
        osc.frequency.setValueAtTime(f0, now);
        osc.frequency.exponentialRampToValueAtTime(f0 * 0.42, now + 0.05);
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 1800;
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(kind === 'tab' ? 0.095 : 0.075, now + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.068);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.075);
        return;
      }
      if (kind === 'select') {
        const notes = [520, 780];
        notes.forEach((f, idx) => {
          if (!this.ctx || !this.masterGain) return;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'triangle';
          const t = now + idx * 0.045;
          osc.frequency.setValueAtTime(f, t);
          gain.gain.setValueAtTime(0.0001, t);
          gain.gain.linearRampToValueAtTime(0.11, t + 0.01);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
          osc.connect(gain);
          gain.connect(this.masterGain);
          osc.start(t);
          osc.stop(t + 0.16);
        });
        return;
      }
      if (kind === 'back' || kind === 'pause') {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(kind === 'pause' ? 420 : 480, now);
        osc.frequency.exponentialRampToValueAtTime(kind === 'pause' ? 210 : 280, now + 0.09);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.11, now + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.14);
        return;
      }
      if (kind === 'start') {
        const freqs = [220, 329.63, 440, 659.25];
        freqs.forEach((f, idx) => {
          if (!this.ctx || !this.masterGain) return;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = idx === 0 ? 'sawtooth' : 'triangle';
          const filter = this.ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(900 + idx * 420, now);
          const t = now + idx * 0.055;
          osc.frequency.setValueAtTime(f * 0.96, t);
          osc.frequency.exponentialRampToValueAtTime(f, t + 0.08);
          gain.gain.setValueAtTime(0.0001, t);
          gain.gain.linearRampToValueAtTime(0.11, t + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
          osc.connect(filter);
          filter.connect(gain);
          gain.connect(this.masterGain);
          osc.start(t);
          osc.stop(t + 0.36);
        });
        return;
      }
      if (kind === 'upgrade') {
        this.playChime('upgrade');
        return;
      }
      if (kind === 'wallBump') {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(165, now);
        osc.frequency.exponentialRampToValueAtTime(58, now + 0.11);
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 340;
        filter.Q.value = 1.4;
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.28, now + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.16);
      }
    } catch {
      // ignore
    }
  }

  public dispose(): void {
    if (this.radioTimer !== null) {
      window.clearInterval(this.radioTimer);
      this.radioTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.started = false;
      this.lastActive = false;
    }
  }
}

export type UiSoundKind = 'hover' | 'click' | 'tab' | 'select' | 'back' | 'start' | 'pause' | 'upgrade' | 'wallBump';
