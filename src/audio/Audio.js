/* ------------------------------------------------------------------
   Tiny procedural synth: ambient pad, a slow synthwave arpeggio and
   all the interface / ability SFX. No audio files, no external assets.
------------------------------------------------------------------- */

const NOTES = {
  A2: 110.0, C3: 130.81, E3: 164.81, G3: 196.0,
  A3: 220.0, C4: 261.63, E4: 329.63, G4: 392.0,
  A4: 440.0, C5: 523.25, E5: 659.25, G5: 783.99,
};

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.muted = false;
    this.platformMuted = false;
    this.engine = null;
    this.sequencer = null;
    this.step = 0;
    this.nextTime = 0;
    this.playing = false;
    this.noiseBuffer = null;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.55;
    this.master.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.24;
    this.musicGain.connect(this.master);
    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.6;
    this.sfxGain.connect(this.master);
    this.noiseBuffer = this.makeNoise(2);
    this.startPad();
    if (this.playing) this.startMusic();
  }

  makeNoise(seconds) {
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  startPad() {
    const ctx = this.ctx;
    const pad = ctx.createGain();
    pad.gain.value = 0.0;
    pad.connect(this.musicGain);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 380;
    filter.Q.value = 1.2;
    filter.connect(pad);
    const freqs = [55, 82.4, 110, 164.8];
    for (const f of freqs) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.detune.value = (Math.random() - 0.5) * 18;
      const g = ctx.createGain();
      g.gain.value = 0.06;
      o.connect(g).connect(filter);
      o.start();
    }
    // slow breathing LFO
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 140;
    lfo.connect(lfoGain).connect(filter.frequency);
    lfo.start();
    pad.gain.setTargetAtTime(0.5, ctx.currentTime, 2.5);
    this.pad = pad;
  }

  startMusic() {
    if (!this.ctx) return;
    this.playing = true;
    if (this.sequencer) return;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.05;
    this.sequencer = setInterval(() => this.scheduleMusic(), 80);
  }

  stopMusic() {
    this.playing = false;
    if (this.sequencer) { clearInterval(this.sequencer); this.sequencer = null; }
  }

  scheduleMusic() {
    if (!this.ctx) return;
    const tempo = 0.155; // 16th note
    while (this.nextTime < this.ctx.currentTime + 0.25) {
      const s = this.step % 32;
      const t = this.nextTime;
      const bar = Math.floor(this.step / 16) % 4;
      // bass on 0, 6, 10, 14
      if ([0, 3, 6, 10, 12, 14].includes(s % 16)) {
        const chordRoot = [110, 98, 87.3, 130.8][bar];
        this.synthPluck(chordRoot, t, 0.26, 0.12, 'sawtooth', 260);
      }
      // arp
      const arp = [440, 523.25, 659.25, 523.25, 392, 523.25, 659.25, 783.99];
      const note = arp[s % arp.length];
      this.synthPluck(note, t, 0.16, 0.055, 'square', 2200);
      // sparse pad chord every bar
      if (s % 16 === 0) {
        [220, 261.63, 392].forEach((f, i) => this.synthPad(f, t, 2.4, 0.035 * (i === 0 ? 1 : 0.7)));
      }
      this.nextTime += tempo;
      this.step++;
    }
  }

  synthPluck(freq, time, dur, gain, type = 'sawtooth', cutoff = 900) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(cutoff, time);
    f.frequency.exponentialRampToValueAtTime(Math.max(120, cutoff * 0.35), time + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(gain, time + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    o.connect(f).connect(g).connect(this.musicGain);
    o.start(time);
    o.stop(time + dur + 0.05);
  }

  synthPad(freq, time, dur, gain) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(gain, time + 0.4);
    g.gain.linearRampToValueAtTime(0.0001, time + dur);
    o.connect(g).connect(this.musicGain);
    o.start(time);
    o.stop(time + dur + 0.1);
  }

  noise(time, dur, gain, freqStart = 1200, freqEnd = 200, type = 'bandpass') {
    if (!this.ctx) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freqStart, time);
    f.frequency.exponentialRampToValueAtTime(freqEnd, time + dur);
    f.Q.value = 0.9;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    src.connect(f).connect(g).connect(this.sfxGain);
    src.start(time);
    src.stop(time + dur + 0.05);
  }

  tone(freq, time, dur, gain, type = 'sine', slideTo = null) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, time);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, time + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(gain, time + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    o.connect(g).connect(this.sfxGain);
    o.start(time);
    o.stop(time + dur + 0.05);
  }

  // ---------------- public SFX ----------------
  castPulse() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.noise(t, 0.55, 0.5, 2400, 260, 'bandpass');
    this.tone(180, t, 0.5, 0.35, 'sine', 55);
  }

  castField() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(70, t, 1.1, 0.4, 'sine', 120);
    this.tone(180, t + 0.1, 0.9, 0.18, 'triangle', 320);
    this.noise(t, 1.0, 0.25, 800, 1600, 'bandpass');
  }

  castLance() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(1400, t, 0.32, 0.28, 'sawtooth', 180);
    this.noise(t, 0.4, 0.35, 4200, 500, 'highpass');
  }

  denied() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(150, t, 0.16, 0.2, 'square', 110);
  }

  hit() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.noise(t, 0.25, 0.4, 600, 120, 'lowpass');
    this.tone(90, t, 0.25, 0.25, 'sine', 40);
  }

  gunShot() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.noise(t, 0.07, 0.52, 5200, 900, 'highpass');
    this.noise(t, 0.16, 0.24, 1600, 220, 'bandpass');
    this.tone(230, t, 0.08, 0.2, 'square', 62);
    this.tone(980, t + 0.012, 0.05, 0.07, 'triangle', 420);
  }

  reloadGun() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(420, t, 0.06, 0.08, 'square', 240);
    this.tone(300, t + 0.42, 0.07, 0.09, 'triangle', 520);
    this.noise(t + 0.55, 0.1, 0.12, 2600, 600, 'bandpass');
  }

  smash() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // glass / neon snap, then a low wooden thump underneath
    this.noise(t, 0.16, 0.45, 3600, 900, 'highpass');
    this.noise(t, 0.30, 0.30, 900, 180, 'bandpass');
    this.tone(150, t, 0.13, 0.22, 'square', 58);
    this.tone(920, t + 0.02, 0.10, 0.10, 'triangle', 1480);
  }

  droneShot() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(660, t, 0.16, 0.12, 'square', 220);
  }

  pickup() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [660, 880, 1320].forEach((f, i) => this.tone(f, t + i * 0.07, 0.22, 0.14, 'sine'));
  }

  hack() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [440, 554, 659, 880].forEach((f, i) => this.tone(f, t + i * 0.11, 0.28, 0.12, 'triangle'));
  }

  hackFail() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(240, t, 0.18, 0.2, 'square', 90);
    this.noise(t + 0.04, 0.2, 0.18, 900, 180, 'bandpass');
  }

  complete() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [330, 440, 554, 660, 880].forEach((f, i) => this.tone(f, t + i * 0.12, 0.5, 0.13, 'sawtooth'));
    this.noise(t, 1.2, 0.2, 300, 2400, 'bandpass');
  }

  ui() {
    if (!this.ctx) return;
    this.tone(520, this.ctx.currentTime, 0.08, 0.08, 'triangle', 760);
  }

  startEngine() {
    if (!this.ctx || this.engine) return;
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = 55;
    const o2 = ctx.createOscillator();
    o2.type = 'square';
    o2.frequency.value = 27.5;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 260;
    const g = ctx.createGain();
    g.gain.value = 0.0;
    o.connect(f); o2.connect(f); f.connect(g).connect(this.sfxGain);
    o.start(); o2.start();
    g.gain.setTargetAtTime(0.05, ctx.currentTime, 0.15);
    this.engine = { o, o2, g, f };
  }

  updateEngine(speedKmh, throttle = 1) {
    if (!this.engine || !this.ctx) return;
    const base = 42 + Math.abs(speedKmh) * 1.7;
    this.engine.o.frequency.setTargetAtTime(base, this.ctx.currentTime, 0.08);
    this.engine.o2.frequency.setTargetAtTime(base * 0.5, this.ctx.currentTime, 0.08);
    this.engine.f.frequency.setTargetAtTime(180 + Math.abs(speedKmh) * 8, this.ctx.currentTime, 0.08);
    this.engine.g.gain.setTargetAtTime(0.03 + 0.025 * Math.min(1, Math.abs(speedKmh) / 80), this.ctx.currentTime, 0.12);
  }

  stopEngine() {
    if (!this.engine || !this.ctx) return;
    const { o, o2, g } = this.engine;
    g.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.12);
    setTimeout(() => { try { o.stop(); o2.stop(); } catch (e) {} }, 350);
    this.engine = null;
  }

  setMuted(muted) {
    this.muted = !!muted;
    this.applyMasterGain();
  }

  /** Platform/ad mute — does not change the player's own mute preference. */
  setPlatformMuted(muted) {
    this.platformMuted = !!muted;
    this.applyMasterGain();
  }

  applyMasterGain() {
    if (!this.master || !this.ctx) return;
    const silent = this.muted || this.platformMuted;
    this.master.gain.setTargetAtTime(silent ? 0 : 0.55, this.ctx.currentTime, 0.1);
  }

  pauseDuck(paused) {
    if (!this.musicGain) return;
    this.musicGain.gain.setTargetAtTime(paused ? 0.08 : 0.24, this.ctx.currentTime, 0.2);
  }
}
