// WebAudio synthesis only — no audio files, no network. A soft gallery
// hush (filtered noise + a slow pad), a brush-stroke click, a chime that
// climbs with your streak, a dull thud for a wrong guess, a hint shimmer
// and a small fanfare when a painting is solved.
export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
    this.ambient();
  }
  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }
  tone(freq, dur, { type = 'sine', gain = 0.18, at = 0, slide = 0 } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + at;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }
  noise(dur, { gain = 0.1, at = 0, freq = 1200 } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + at;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = freq; filter.Q.value = 0.8;
    const g = this.ctx.createGain(); g.gain.value = gain;
    src.connect(filter); filter.connect(g); g.connect(this.master);
    src.start(t0);
  }
  ambient() {
    // Slow two-note pad, very quiet, under everything.
    const pad = (freq, at) => {
      if (!this.ctx) return;
      const t0 = this.ctx.currentTime + at;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle'; osc.frequency.value = freq;
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(0.022, t0 + 3);
      g.gain.linearRampToValueAtTime(0, t0 + 9);
      osc.connect(g); g.connect(this.master);
      osc.start(t0); osc.stop(t0 + 9.2);
    };
    const loop = () => {
      if (!this.ctx) return;
      pad(220, 0); pad(329.63, 0.4); pad(261.63, 4.5);
      this._ambientTimer = setTimeout(loop, 9000);
    };
    loop();
  }
  click() { this.noise(0.07, { gain: 0.12, freq: 2400 }); }
  found(streak) {
    const base = 523.25 * Math.pow(2, Math.min(streak - 1, 7) / 12);
    this.tone(base, 0.35, { type: 'sine', gain: 0.2 });
    this.tone(base * 1.5, 0.4, { type: 'sine', gain: 0.14, at: 0.07 });
    this.noise(0.12, { gain: 0.05, freq: 3600 });
  }
  wrong() {
    this.tone(147, 0.28, { type: 'triangle', gain: 0.2, slide: -50 });
    this.noise(0.1, { gain: 0.07, freq: 500 });
  }
  hint() {
    for (let i = 0; i < 4; i++) this.tone(880 * Math.pow(2, i / 6), 0.3, { gain: 0.09, at: i * 0.09 });
  }
  tick() { this.tone(1046, 0.08, { gain: 0.07 }); }
  clear() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
      this.tone(f, 0.55, { type: 'triangle', gain: 0.16, at: i * 0.13 }));
    this.noise(0.5, { gain: 0.04, freq: 4200, at: 0.2 });
  }
  fail() {
    [392, 329.63, 261.63].forEach((f, i) =>
      this.tone(f, 0.5, { type: 'triangle', gain: 0.14, at: i * 0.18 }));
  }
}
