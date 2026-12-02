// All sound is synthesized with WebAudio: engine hum, skid noise, countdown
// beeps, checkpoint chimes and a finish fanfare. No audio files, no network.
// Everything is guarded: if the browser has no audio, the game plays silent.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineOsc2 = null;
    this.engineGain = null;
    this.skidSrc = null;
    this.skidGain = null;
  }

  // Call from the first user gesture; browsers block audio before that.
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      // Engine: two detuned saws through a low-pass, pitch follows speed.
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 55;
      this.engineOsc2 = this.ctx.createOscillator();
      this.engineOsc2.type = 'square';
      this.engineOsc2.frequency.value = 110;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(filter);
      this.engineOsc2.connect(filter);
      filter.connect(this.engineGain);
      this.engineGain.connect(this.ctx.destination);
      this.engineOsc.start();
      this.engineOsc2.start();
      // Skid: looped white-noise buffer through a band-pass.
      const len = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.skidSrc = this.ctx.createBufferSource();
      this.skidSrc.buffer = buf;
      this.skidSrc.loop = true;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1400;
      bp.Q.value = 0.8;
      this.skidGain = this.ctx.createGain();
      this.skidGain.gain.value = 0;
      this.skidSrc.connect(bp);
      bp.connect(this.skidGain);
      this.skidGain.connect(this.ctx.destination);
      this.skidSrc.start();
    } catch (e) {
      this.ctx = null;
    }
  }

  // speedRatio 0..1 while racing; 0 silences the engine (title / finished).
  setEngine(speedRatio, racing) {
    if (!this.ctx || this.muted) return;
    const target = racing ? 0.045 + 0.05 * speedRatio : 0;
    this.engineGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    const f = 52 + 165 * speedRatio;
    this.engineOsc.frequency.setTargetAtTime(f, this.ctx.currentTime, 0.06);
    this.engineOsc2.frequency.setTargetAtTime(f * 2.01, this.ctx.currentTime, 0.06);
  }

  setSkid(on) {
    if (!this.ctx || this.muted) return;
    this.skidGain.gain.setTargetAtTime(on ? 0.05 : 0, this.ctx.currentTime, 0.05);
  }

  beep(freq, dur = 0.12, type = 'sine', vol = 0.16) {
    if (!this.ctx || this.muted) return;
    try {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.value = freq;
      g.gain.setValueAtTime(vol, this.ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start();
      o.stop(this.ctx.currentTime + dur);
    } catch (e) { /* silent */ }
  }

  countdownBeep(final) {
    this.beep(final ? 880 : 440, final ? 0.35 : 0.14, final ? 'triangle' : 'sine', 0.2);
  }

  checkpoint() {
    this.beep(660, 0.09, 'sine', 0.12);
    setTimeout(() => this.beep(990, 0.12, 'sine', 0.12), 90);
  }

  thud() {
    this.beep(90, 0.12, 'sine', 0.2);
  }

  fanfare() {
    if (!this.ctx || this.muted) return;
    [523, 659, 784, 1047].forEach((f, i) => {
      setTimeout(() => this.beep(f, 0.28, 'triangle', 0.18), i * 130);
    });
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.ctx) {
      this.engineGain.gain.value = 0;
      this.skidGain.gain.value = 0;
    }
    return this.muted;
  }
}
