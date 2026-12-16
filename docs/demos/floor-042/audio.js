/**
 * Floor 042 (Solglass) — Shared BgmCrossfader + Procedural Web Audio Spatial SFX (MIT)
 * Reuses ../../shared/audio/bgm-player.js & ../floor-001/audio/*.ogg with zero duplication.
 */

import { BgmCrossfader } from '../../shared/audio/bgm-player.js?v=1';

export class SolglassAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.sfxVol = 0.65;
    this.bgmVol = 0.42;
    this.currentZone = 'town';

    this.bgm = new BgmCrossfader({
      tracks: {
        town: '../floor-001/audio/floor-001-town-beginnings.ogg',
        field: '../floor-001/audio/floor-001-emerald-plains.ogg',
        boss: '../floor-001/audio/floor-001-boss-illfang.ogg',
      },
      baseVolumes: {
        town: 0.42,
        field: 0.44,
        boss: 0.54,
      },
      fadeInMs: 1600,
      fadeOutMs: 1200,
    });
  }

  unlock() {
    this.bgm.unlock();
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.playZone(this.currentZone);
  }

  playZone(zone) {
    this.currentZone = zone;
    if (this.muted) return;
    this.bgm.play(zone, { fadeInMs: 1400, fadeOutMs: 1100 });
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    this.bgm.setMasterVolume(this.muted ? 0 : this.bgmVol);
  }

  setVolumes(sfx01, bgm01) {
    this.sfxVol = Math.max(0, Math.min(1, sfx01));
    this.bgmVol = Math.max(0, Math.min(1, bgm01));
    if (!this.muted) this.bgm.setMasterVolume(this.bgmVol);
  }

  _tone({ freq = 440, endFreq = null, type = 'sine', dur = 0.16, gain = 0.22, delay = 0 }) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain * this.sfxVol, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  _noise({ dur = 0.18, freq = 900, q = 1.4, gain = 0.18, delay = 0 }) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, now);
    filter.Q.setValueAtTime(q, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain * this.sfxVol, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter).connect(g).connect(this.ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  playMirrorCrank(aligned = false) {
    this._tone({ freq: 210, endFreq: 265, type: 'triangle', dur: 0.09, gain: 0.24 });
    this._tone({ freq: 420, endFreq: 520, type: 'sine', dur: 0.11, gain: 0.14, delay: 0.04 });
    if (aligned) {
      this._tone({ freq: 587.33, type: 'sine', dur: 0.42, gain: 0.26, delay: 0.08 });
      this._tone({ freq: 880, type: 'sine', dur: 0.55, gain: 0.24, delay: 0.16 });
      this._tone({ freq: 1174.66, type: 'sine', dur: 0.65, gain: 0.20, delay: 0.24 });
    }
  }

  playGateOpen() {
    this._tone({ freq: 95, endFreq: 62, type: 'sawtooth', dur: 1.1, gain: 0.24 });
    this._noise({ dur: 0.9, freq: 340, q: 0.9, gain: 0.22 });
    this._tone({ freq: 523.25, type: 'sine', dur: 0.5, gain: 0.20, delay: 0.35 });
    this._tone({ freq: 659.25, type: 'sine', dur: 0.5, gain: 0.20, delay: 0.50 });
    this._tone({ freq: 783.99, type: 'sine', dur: 0.7, gain: 0.22, delay: 0.65 });
  }

  playSplash() {
    this._noise({ dur: 0.26, freq: 1100, q: 1.2, gain: 0.26 });
    this._tone({ freq: 320, endFreq: 140, type: 'sine', dur: 0.18, gain: 0.14 });
  }

  playFishBite() {
    this._tone({ freq: 1046.5, type: 'sine', dur: 0.12, gain: 0.28 });
    this._tone({ freq: 1396.9, type: 'sine', dur: 0.18, gain: 0.28, delay: 0.09 });
  }

  playReelTick() {
    this._tone({ freq: 760, endFreq: 520, type: 'square', dur: 0.03, gain: 0.07 });
  }

  playFishCatch(rare = false) {
    const notes = rare ? [587.33, 739.99, 880, 1174.66, 1479.98] : [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      this._tone({ freq: f, type: 'sine', dur: 0.34, gain: 0.24, delay: idx * 0.08 });
    });
  }

  playSlash(skill = false) {
    this._noise({ dur: skill ? 0.24 : 0.13, freq: skill ? 1900 : 1400, q: 1.8, gain: skill ? 0.30 : 0.20 });
    this._tone({
      freq: skill ? 740 : 480,
      endFreq: skill ? 260 : 180,
      type: 'triangle',
      dur: skill ? 0.26 : 0.12,
      gain: skill ? 0.25 : 0.16,
    });
  }

  playParry() {
    this._tone({ freq: 1680, endFreq: 980, type: 'triangle', dur: 0.26, gain: 0.36 });
    this._tone({ freq: 2520, endFreq: 1920, type: 'sine', dur: 0.38, gain: 0.28, delay: 0.02 });
    this._noise({ dur: 0.14, freq: 3200, q: 3.0, gain: 0.22 });
  }

  playHit(heavy = false) {
    this._tone({ freq: heavy ? 130 : 185, endFreq: 52, type: 'sawtooth', dur: heavy ? 0.22 : 0.12, gain: heavy ? 0.34 : 0.24 });
    this._noise({ dur: 0.10, freq: 650, q: 1.0, gain: 0.24 });
  }

  playTelegraph() {
    this._tone({ freq: 310, endFreq: 520, type: 'sawtooth', dur: 0.32, gain: 0.18 });
    this._tone({ freq: 620, endFreq: 690, type: 'triangle', dur: 0.22, gain: 0.16, delay: 0.12 });
  }

  playSteamBurst() {
    this._noise({ dur: 0.95, freq: 1450, q: 0.7, gain: 0.38 });
    this._tone({ freq: 180, endFreq: 58, type: 'sawtooth', dur: 0.65, gain: 0.30 });
  }

  playSwitchCall() {
    this._tone({ freq: 659.25, type: 'triangle', dur: 0.16, gain: 0.26 });
    this._tone({ freq: 987.77, type: 'triangle', dur: 0.28, gain: 0.28, delay: 0.08 });
  }

  playVictoryShatter() {
    this._noise({ dur: 0.55, freq: 2800, q: 2.2, gain: 0.26 });
    [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((f, i) => {
      this._tone({ freq: f, type: 'sine', dur: 0.55, gain: 0.22, delay: i * 0.09 });
    });
  }

  playWatering() {
    this._noise({ dur: 0.28, freq: 1850, q: 1.1, gain: 0.22 });
    this._tone({ freq: 520, endFreq: 760, type: 'sine', dur: 0.14, gain: 0.14 });
  }

  playHarvest() {
    [587.33, 739.99, 880].forEach((f, i) => {
      this._tone({ freq: f, type: 'triangle', dur: 0.22, gain: 0.22, delay: i * 0.065 });
    });
  }

  playCooking() {
    this._noise({ dur: 0.45, freq: 950, q: 0.8, gain: 0.24 });
    [440, 554.37, 659.25, 880].forEach((f, i) => {
      this._tone({ freq: f, type: 'sine', dur: 0.34, gain: 0.20, delay: 0.12 + i * 0.08 });
    });
  }

  playDuckQuack() {
    this._tone({ freq: 620, endFreq: 420, type: 'sawtooth', dur: 0.09, gain: 0.14 });
    this._tone({ freq: 680, endFreq: 450, type: 'sawtooth', dur: 0.11, gain: 0.14, delay: 0.12 });
  }

  playWindChime() {
    [783.99, 987.77, 1174.66, 1567.98, 1975.53].forEach((f, i) => {
      this._tone({ freq: f, type: 'sine', dur: 0.9, gain: 0.16, delay: i * 0.11 });
    });
  }

  playKilnTemper() {
    this._noise({ dur: 0.55, freq: 2400, q: 1.5, gain: 0.30 });
    this._tone({ freq: 1120, endFreq: 680, type: 'triangle', dur: 0.32, gain: 0.26, delay: 0.08 });
    this._tone({ freq: 1680, endFreq: 1320, type: 'sine', dur: 0.45, gain: 0.22, delay: 0.16 });
  }

  playLeapImpact() {
    this._tone({ freq: 110, endFreq: 38, type: 'sawtooth', dur: 0.45, gain: 0.38 });
    this._noise({ dur: 0.35, freq: 420, q: 0.9, gain: 0.32 });
  }
}
