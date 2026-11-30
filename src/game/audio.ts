// Procedural Web Audio API sound effects & chiptune background music

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;
  private bgmInterval: number | null = null;
  private bgmStep: number = 0;
  private bgmPlaying: boolean = false;
  private noiseBuffer: AudioBuffer | null = null;
  private laughGain: GainNode | null = null;

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (muted) {
      this.stopMusic();
      this.stopLaugh();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'square',
    gainPeak: number = 0.12,
    delay: number = 0
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freq), now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playJump(doubleJump = false) {
    if (doubleJump) {
      this.playTone(340, 680, 0.14, 'triangle', 0.11);
    } else {
      this.playTone(230, 520, 0.15, 'square', 0.08);
    }
  }

  public playDash() {
    this.playTone(480, 160, 0.12, 'sawtooth', 0.07);
  }

  public playCoin() {
    this.playTone(784, 784, 0.06, 'square', 0.07, 0);
    this.playTone(1046.5, 1046.5, 0.12, 'square', 0.07, 0.055);
  }

  public playCoffee() {
    this.playTone(440, 554, 0.08, 'triangle', 0.1, 0);
    this.playTone(554, 659, 0.08, 'triangle', 0.1, 0.07);
    this.playTone(659, 880, 0.14, 'triangle', 0.11, 0.14);
  }

  public playCheckpoint() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.playTone(n, n, 0.11, 'square', 0.08, i * 0.08);
    });
  }

  public playShatter() {
    // Low punch + crunchy downward steps like the crumbling JOB block
    this.playTone(170, 55, 0.22, 'sawtooth', 0.14, 0);
    this.playTone(280, 75, 0.18, 'square', 0.09, 0.04);
  }

  public playPanic() {
    // Cartoon shriek / surprise slide
    this.playTone(520, 920, 0.11, 'sawtooth', 0.08, 0);
    this.playTone(880, 420, 0.16, 'square', 0.07, 0.1);
  }

  public playHit() {
    this.playTone(160, 55, 0.24, 'sawtooth', 0.15, 0);
    this.playTone(110, 48, 0.26, 'square', 0.1, 0.03);
  }

  public playBounce() {
    this.playTone(220, 760, 0.18, 'triangle', 0.12);
  }

  public playHandSnap() {
    this.playTone(900, 320, 0.06, 'triangle', 0.12, 0);
    this.playTone(1200, 450, 0.05, 'square', 0.06, 0.015);
  }

  public playSlamImpact() {
    this.playTone(120, 40, 0.3, 'sawtooth', 0.18, 0);
    this.playTone(85, 40, 0.28, 'triangle', 0.15, 0.02);
  }

  public playTalkBlip(pitchOffset = 0) {
    const base = 390 + (pitchOffset % 5) * 42;
    this.playTone(base, base * 1.18, 0.055, 'triangle', 0.045, 0);
  }

  public playRecordScratch() {
    this.playTone(620, 140, 0.18, 'sawtooth', 0.11, 0);
    this.playTone(300, 95, 0.22, 'square', 0.08, 0.06);
  }

  public playCombo(streak: number) {
    const freq = Math.min(1320, 520 + streak * 75);
    this.playTone(freq, freq * 1.15, 0.09, 'triangle', 0.08, 0);
  }

  public playShieldBreak() {
    this.playTone(760, 320, 0.14, 'triangle', 0.12, 0);
    this.playTone(980, 1280, 0.12, 'square', 0.07, 0.04);
  }

  public playWallJump() {
    this.playTone(290, 620, 0.13, 'triangle', 0.1);
  }

  public playStompCrush() {
    this.playTone(180, 90, 0.08, 'sawtooth', 0.11, 0);
    this.playTone(360, 740, 0.14, 'triangle', 0.1, 0.04);
  }

  public playVictory() {
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const times = [0, 0.11, 0.22, 0.34, 0.52, 0.65];
    fanfare.forEach((n, i) => {
      this.playTone(n, n, i === fanfare.length - 1 ? 0.35 : 0.1, 'square', 0.09, times[i]);
    });
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 2.5);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  public stopLaugh() {
    if (this.laughGain && this.ctx) {
      try {
        const now = this.ctx.currentTime;
        this.laughGain.gain.cancelScheduledValues(now);
        this.laughGain.gain.setValueAtTime(this.laughGain.gain.value, now);
        this.laughGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
      } catch {
        // ignore audio scheduling errors
      }
      this.laughGain = null;
    }
  }

  public playCrowdLaugh() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.stopLaugh();

    const masterLaugh = ctx.createGain();
    masterLaugh.gain.setValueAtTime(0.95, ctx.currentTime);
    masterLaugh.connect(ctx.destination);
    this.laughGain = masterLaugh;

    const now = ctx.currentTime;
    const noiseBuf = this.getNoiseBuffer(ctx);

    // 8 distinct crowd voices around the spotlight with varied pitches, formants & stereo pan
    const voices = [
      { basePitch: 128, f1: 680, f2: 1180, pan: -0.78, delay: 0.14, rate: 0.17, syllables: 8, gain: 0.16 },
      { basePitch: 158, f1: 720, f2: 1260, pan: 0.68, delay: 0.18, rate: 0.155, syllables: 9, gain: 0.15 },
      { basePitch: 215, f1: 780, f2: 1380, pan: -0.42, delay: 0.22, rate: 0.145, syllables: 8, gain: 0.14 },
      { basePitch: 265, f1: 840, f2: 1480, pan: 0.36, delay: 0.25, rate: 0.135, syllables: 9, gain: 0.13 },
      { basePitch: 142, f1: 690, f2: 1210, pan: 0.85, delay: 0.31, rate: 0.165, syllables: 7, gain: 0.14 },
      { basePitch: 305, f1: 880, f2: 1560, pan: -0.62, delay: 0.28, rate: 0.13, syllables: 8, gain: 0.12 },
      { basePitch: 185, f1: 750, f2: 1320, pan: 0.12, delay: 0.38, rate: 0.15, syllables: 7, gain: 0.14 },
      { basePitch: 242, f1: 810, f2: 1440, pan: -0.18, delay: 0.44, rate: 0.14, syllables: 7, gain: 0.13 },
    ];

    voices.forEach((v) => {
      const voiceGain = ctx.createGain();
      voiceGain.gain.setValueAtTime(1, now);

      // Stereo panning if supported
      if (typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(v.pan, now);
        voiceGain.connect(panner);
        panner.connect(masterLaugh);
      } else {
        voiceGain.connect(masterLaugh);
      }

      // Formant bandpass filters for natural "HA!" vowel resonance
      const formant1 = ctx.createBiquadFilter();
      formant1.type = 'bandpass';
      formant1.frequency.setValueAtTime(v.f1, now);
      formant1.Q.setValueAtTime(4.2, now);

      const formant2 = ctx.createBiquadFilter();
      formant2.type = 'bandpass';
      formant2.frequency.setValueAtTime(v.f2, now);
      formant2.Q.setValueAtTime(5.0, now);

      formant1.connect(voiceGain);
      formant2.connect(voiceGain);

      let cursor = now + v.delay;
      for (let s = 0; s < v.syllables; s++) {
        // Pitch slopes slightly downward over the burst of laughter
        const progress = s / v.syllables;
        const syllablePitch = v.basePitch * (1.06 - progress * 0.22) * (0.96 + Math.random() * 0.08);
        const stepDur = v.rate * (0.95 + progress * 0.25);

        // Glottal pulse oscillator
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(syllablePitch, cursor);
        osc.frequency.exponentialRampToValueAtTime(syllablePitch * 0.78, cursor + stepDur * 0.85);

        const sylGain = ctx.createGain();
        const peak = v.gain * (1 - progress * 0.48);
        sylGain.gain.setValueAtTime(0.0001, cursor);
        sylGain.gain.linearRampToValueAtTime(peak, cursor + 0.022);
        sylGain.gain.exponentialRampToValueAtTime(0.0001, cursor + stepDur * 0.88);

        osc.connect(sylGain);
        sylGain.connect(formant1);
        sylGain.connect(formant2);

        osc.start(cursor);
        osc.stop(cursor + stepDur);

        // Breathy "H-" aspiration burst at start of each "ha"
        const noiseSrc = ctx.createBufferSource();
        noiseSrc.buffer = noiseBuf;
        const breathFilter = ctx.createBiquadFilter();
        breathFilter.type = 'bandpass';
        breathFilter.frequency.setValueAtTime(v.f2 * 1.15, cursor);
        breathFilter.Q.setValueAtTime(2.2, cursor);

        const breathGain = ctx.createGain();
        breathGain.gain.setValueAtTime(0.0001, cursor);
        breathGain.gain.linearRampToValueAtTime(peak * 0.45, cursor + 0.015);
        breathGain.gain.exponentialRampToValueAtTime(0.0001, cursor + 0.065);

        noiseSrc.connect(breathFilter);
        breathFilter.connect(breathGain);
        breathGain.connect(voiceGain);
        noiseSrc.start(cursor, Math.random() * 0.4, 0.08);

        cursor += stepDur;
      }
    });

    // Subtle crowd hall laughter ambience bed underneath
    const bedSrc = ctx.createBufferSource();
    bedSrc.buffer = noiseBuf;
    const bedFilter = ctx.createBiquadFilter();
    bedFilter.type = 'bandpass';
    bedFilter.frequency.setValueAtTime(950, now);
    bedFilter.Q.setValueAtTime(1.4, now);
    const bedGain = ctx.createGain();
    bedGain.gain.setValueAtTime(0.0001, now + 0.15);
    bedGain.gain.linearRampToValueAtTime(0.085, now + 0.42);
    bedGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.25);

    bedSrc.connect(bedFilter);
    bedFilter.connect(bedGain);
    bedGain.connect(masterLaugh);
    bedSrc.start(now + 0.15, 0, 2.2);
  }

  public playGameOver() {
    // Spotlight snap + short defeat sting + echoing crowd laughter
    this.playTone(190, 65, 0.11, 'triangle', 0.14, 0);
    const notes = [392, 329.63, 261.63];
    notes.forEach((n, i) => {
      this.playTone(n, n * 0.92, 0.15, 'sawtooth', 0.075, i * 0.1);
    });
    this.playCrowdLaugh();
  }

  public startMusic() {
    if (this.muted || this.bgmPlaying) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.bgmPlaying = true;
    this.bgmStep = 0;

    // Upbeat retro chiptune arcade loop inspired by the video's bouncy beat
    const melody = [
      329.63, 0, 392.0, 440.0, 523.25, 0, 440.0, 392.0,
      329.63, 0, 293.66, 329.63, 392.0, 0, 329.63, 0,
      261.63, 0, 329.63, 392.0, 440.0, 0, 392.0, 329.63,
      293.66, 329.63, 349.23, 392.0, 329.63, 0, 261.63, 0,
    ];
    const bass = [
      130.81, 130.81, 196.0, 130.81, 164.81, 164.81, 196.0, 164.81,
      146.83, 146.83, 196.0, 146.83, 130.81, 196.0, 130.81, 0,
      110.0, 110.0, 164.81, 110.0, 146.83, 146.83, 174.61, 146.83,
      196.0, 196.0, 146.83, 196.0, 130.81, 0, 130.81, 0,
    ];

    this.bgmInterval = window.setInterval(() => {
      if (this.muted || !this.bgmPlaying) return;
      const step = this.bgmStep % melody.length;
      const m = melody[step];
      const b = bass[step];
      if (m > 0) {
        this.playTone(m, m, 0.11, 'square', 0.025);
      }
      if (b > 0) {
        this.playTone(b, b, 0.13, 'triangle', 0.032);
      }
      this.bgmStep++;
    }, 175);
  }

  public stopMusic() {
    this.bgmPlaying = false;
    if (this.bgmInterval !== null) {
      window.clearInterval(this.bgmInterval);
      this.bgmInterval = null;
    }
  }
}

export const sound = new SoundEngine();
