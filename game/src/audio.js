// Copper Canyon Grand Prix — audio.js
// One job: every sound, synthesised live with WebAudio. No audio files.
// Engine hum follows speed, scrape rasps off-track, beeps count the start.

'use strict';

const AudioEngine = {
  ctx: null, master: null, engineOsc: null, engineGain: null,
  noiseBuf: null, muted: false, musicTimer: null, musicStep: 0,

  // Call from the first user gesture; browsers block audio before that.
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      // Engine: two detuned saws through a lowpass.
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 60;
      const osc2 = this.ctx.createOscillator();
      osc2.type = 'sawtooth';
      osc2.frequency.value = 91;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass'; filt.frequency.value = 700;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(filt); osc2.connect(filt);
      filt.connect(this.engineGain); this.engineGain.connect(this.master);
      this.engineOsc.start(); osc2.start();
      this.engineOsc2 = osc2;
      // White-noise buffer for scrapes and wind.
      const len = this.ctx.sampleRate * 0.5;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    } catch (e) { this.ctx = null; }
  },

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  },

  // Engine pitch + volume follow the player's speed; called every frame.
  setEngine(speedFrac, boosting) {
    if (!this.ctx || !this.engineOsc) return;
    const f = 55 + speedFrac * 165 + (boosting ? 30 : 0);
    this.engineOsc.frequency.setTargetAtTime(f, this.ctx.currentTime, 0.06);
    this.engineOsc2.frequency.setTargetAtTime(f * 1.5, this.ctx.currentTime, 0.06);
    this.engineGain.gain.setTargetAtTime(this.muted ? 0 : 0.05 + speedFrac * 0.075, this.ctx.currentTime, 0.1);
  },

  beep(freq, dur, when) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + (when || 0);
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'square'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  },

  countdownBeep(final) {
    this.beep(final ? 880 : 440, final ? 0.5 : 0.18, 0);
  },

  scrapeBurst() {
    if (!this.ctx || this.muted || !this.noiseBuf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass'; filt.frequency.value = 900; filt.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.22, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.18);
    src.connect(filt); filt.connect(g); g.connect(this.master);
    src.start(); src.stop(this.ctx.currentTime + 0.2);
  },

  fanfare() {
    if (!this.ctx) return;
    [523, 659, 784, 1047].forEach((f, i) => this.beep(f, 0.35, i * 0.12));
  },

  // Tiny menu/race bassline: a looping 8-step pattern, quiet under the engine.
  startMusic() {
    if (!this.ctx || this.musicTimer) return;
    const notes = [110, 0, 130.8, 0, 98, 0, 146.8, 164.8];
    this.musicTimer = setInterval(() => {
      if (this.muted || !this.ctx) return;
      const f = notes[this.musicStep % notes.length];
      this.musicStep += 1;
      if (!f) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0.05, this.ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.22);
      o.connect(g); g.connect(this.master);
      o.start(); o.stop(this.ctx.currentTime + 0.24);
    }, 210);
  },
};
