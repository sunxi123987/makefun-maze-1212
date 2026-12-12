// All sound is synthesised live with WebAudio: soft stone footsteps,
// glassy gem chimes, a heavy gate clunk and a low lantern-room drone.
// No audio files, so the game stays a handful of text files offline.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.droneNodes = null;
  }

  wake() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  tone(freq, seconds, type = 'sine', gain = 0.18, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + seconds);
    amp.gain.setValueAtTime(0, t0);
    amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(amp).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  }

  noise(seconds, gain = 0.12, filterFreq = 900, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const buffer = this.ctx.createBuffer(1, Math.ceil(this.ctx.sampleRate * seconds), this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const amp = this.ctx.createGain();
    amp.gain.value = gain;
    src.connect(filter).connect(amp).connect(this.master);
    src.start(t0);
  }

  step() { this.noise(0.07, 0.05, 500); }
  bump() { this.tone(90, 0.12, 'triangle', 0.12, 60); }
  gem(n = 0) { this.tone(880 + n * 90, 0.22, 'sine', 0.16); this.tone(1320 + n * 90, 0.3, 'sine', 0.08, null, 0.05); }
  key() { [660, 880, 1174].forEach((f, i) => this.tone(f, 0.24, 'triangle', 0.16, null, i * 0.08)); }
  gate() { this.noise(0.5, 0.2, 300); this.tone(70, 0.6, 'triangle', 0.22, 45); this.tone(523, 0.4, 'sine', 0.1, null, 0.35); }
  chest() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.15, null, i * 0.07)); }
  oil() { this.tone(392, 0.25, 'sine', 0.14, 587); }
  heart() { this.tone(587, 0.2, 'sine', 0.15); this.tone(880, 0.32, 'sine', 0.15, null, 0.1); }
  hurt() { this.tone(220, 0.3, 'sawtooth', 0.12, 110); this.noise(0.2, 0.14, 700); }
  spike() { this.noise(0.12, 0.16, 2400); this.tone(180, 0.2, 'square', 0.07, 90); }
  sentinelNear() { this.tone(146, 0.5, 'sawtooth', 0.045, 138); }
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.55, 'triangle', 0.17, null, i * 0.11)); }
  lose() { [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.6, 'triangle', 0.15, null, i * 0.16)); }
  click() { this.tone(740, 0.07, 'triangle', 0.08); }
  flare() { this.noise(0.45, 0.14, 3200); this.tone(1180, 0.5, 'sine', 0.12, 2400); }
  blast() { this.noise(0.55, 0.26, 420); this.tone(64, 0.6, 'triangle', 0.24, 38); this.noise(0.3, 0.1, 1800, 0.05); }
  portal() { this.tone(440, 0.45, 'sine', 0.14, 1320); this.tone(880, 0.4, 'sine', 0.09, 1760, 0.07); }

  startDrone() {
    if (!this.ctx || this.droneNodes) return;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = 'sine'; osc.frequency.value = 55;
    osc2.type = 'sine'; osc2.frequency.value = 55 * 1.5;
    amp.gain.value = this.muted ? 0 : 0.035;
    osc.connect(amp); osc2.connect(amp); amp.connect(this.master);
    osc.start(); osc2.start();
    this.droneNodes = { osc, osc2, amp };
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.droneNodes) this.droneNodes.amp.gain.value = muted ? 0 : 0.035;
  }
}
