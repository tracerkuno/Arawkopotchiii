const MUTE_KEY = "arawkopotchi-muted";

export class AudioFX {
  constructor() {
    this.ctx = null; this.master = null; this.noiseBuffer = null; this.muted = false;
    try { this.muted = localStorage.getItem(MUTE_KEY) === "1"; } catch { /* storage unavailable */ }
  }
  setMuted(m) {
    this.muted = !!m;
    try { localStorage.setItem(MUTE_KEY, this.muted ? "1" : "0"); } catch { /* ignore */ }
    if (!this.muted) this.init();
    return this.muted;
  }
  mute() { return this.setMuted(!this.muted); }
  init() {
    if (this.muted) return;
    if (!this.ctx) {
      const A = window.AudioContext || window.webkitAudioContext;
      if (!A) return;
      this.ctx = new A();
      this.master = this.ctx.createGain();
      this.master.gain.value = .72;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") this.ctx.resume();
  }
  tone(freq = 440, duration = .09, type = "square", volume = .035, endFreq = null, delay = 0) {
    if (this.muted) return; this.init(); if (!this.ctx) return;
    const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(Math.max(1, freq), t);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), t + duration);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(.0002, volume), t + .012);
    g.gain.exponentialRampToValueAtTime(.0001, t + duration);
    o.connect(g).connect(this.master || this.ctx.destination); o.start(t); o.stop(t + duration + .02);
  }
  // One shared second of white noise is reused for every noise effect (the old code allocated a new
  // buffer on every chomp/splash).
  noise(duration = .2, volume = .02, filter = 1200) {
    if (this.muted) return; this.init(); if (!this.ctx) return;
    if (!this.noiseBuffer) {
      const len = this.ctx.sampleRate, buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;
    }
    const t = this.ctx.currentTime, dur = Math.min(.95, duration);
    const src = this.ctx.createBufferSource(), low = this.ctx.createBiquadFilter(), gain = this.ctx.createGain();
    src.buffer = this.noiseBuffer; low.type = "lowpass"; low.frequency.value = filter;
    gain.gain.setValueAtTime(Math.max(.0002, volume), t); gain.gain.exponentialRampToValueAtTime(.0001, t + dur);
    src.connect(low).connect(gain).connect(this.master || this.ctx.destination);
    src.start(t, Math.random() * .04); src.stop(t + dur + .02);
  }
  pop() { this.tone(620, .07, "sine", .04, 900) }
  pickup() { this.tone(540, .055, "sine", .035, 980); this.tone(820, .07, "triangle", .018, 1120, .035) }
  drop() { this.tone(260, .11, "triangle", .025, 115) }
  chomp() { this.noise(.055, .035, 850); this.tone(180, .07, "square", .022, 95) }
  eatStart() { this.tone(480, .08, "sine", .026, 760); this.chomp() }
  swallow() { this.tone(310, .1, "sine", .025, 210); this.tone(540, .1, "sine", .018, 720, .09) }
  happy() { this.tone(520, .1, "sine", .028, 680); this.tone(760, .13, "sine", .026, 980, .09) }
  purr() {
    if (this.muted) return;
    this.tone(115, .22, "sawtooth", .009, 92);
    this.tone(122, .24, "triangle", .008, 105, .16);
    this.tone(245, .2, "sine", .006, 225, .28);
  }
  giggle() { [680, 820, 740, 980].forEach((n, i) => this.tone(n, .075, "sine", .018, n + 150, i * .075)) }
  coin() { this.tone(900, .08, "square", .025, 1250); this.tone(1250, .12, "square", .02, 1550, .08) }
  refusal() { this.tone(520, .2, "triangle", .04, 240); this.tone(300, .16, "sine", .025, 180, .13) }
  water() { this.noise(.5, .025, 1900); this.tone(700, .18, "sine", .014, 380) }
  bubbles() { [620, 760, 920, 1100].forEach((n, i) => this.tone(n, .09, "sine", .016, n + 220, i * .055)) }
  sparkle() { [1040, 1320, 1580].forEach((n, i) => this.tone(n, .12, "sine", .018, n + 180, i * .07)) }
  sleep() { this.tone(320, .35, "sine", .015, 180); this.tone(220, .4, "sine", .009, 150, .25) }
  snore() { this.tone(115, .42, "sine", .012, 75); this.noise(.18, .006, 260) }
  wake() { this.tone(260, .12, "sine", .018, 390); this.tone(390, .16, "sine", .02, 780, .12); this.happy() }
  click() { this.tone(430, .04, "square", .016) }
  jump() { this.tone(240, .12, "triangle", .025, 620) }
  step() { this.tone(105, .045, "triangle", .009, 75) }
  pawTap() { this.tone(330, .035, "sine", .012, 245) }
  bounce() { this.tone(145, .08, "triangle", .035, 85) }
  swish() { this.noise(.12, .018, 2600); this.tone(520, .16, "sine", .03, 1150); this.tone(760, .12, "sine", .025, 1320, .1) }
  win() { [660, 830, 990, 1320].forEach((n, i) => this.tone(n, .13, "sine", .026, n + 180, i * .11)) }
  lose() { this.tone(260, .22, "triangle", .03, 120); this.tone(190, .25, "sine", .018, 95, .15) }
  gameStart() { [440, 660, 880].forEach((n, i) => this.tone(n, .09, "square", .014, n + 80, i * .07)) }
  chime() { this.tone(1568, .16, "sine", .02, 1568); this.tone(2093, .22, "sine", .014, 2093, .06) }
  levelUp() { [523, 659, 784, 1047].forEach((n, i) => this.tone(n, .14, "triangle", .028, n, i * .09)) }
}
