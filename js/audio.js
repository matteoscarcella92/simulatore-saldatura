// =====================================================================
//  Audio sintetizzato (WebAudio): crepitio arco MMA, ronzio MAG,
//  sibilo TIG, rombo della fiamma, colpi, martellina, clic UI.
// =====================================================================
export class WeldAudio {
  constructor() { this.ctx = null; this.on = true; }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
    this.master = ctx.createGain(); this.master.gain.value = 0.7;
    this.master.connect(ctx.destination);

    const mkNoise = (type, f, q) => {
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const flt = ctx.createBiquadFilter(); flt.type = type; flt.frequency.value = f; flt.Q.value = q;
      const g = ctx.createGain(); g.gain.value = 0;
      src.connect(flt); flt.connect(g); g.connect(this.master); src.start();
      return { src, flt, g };
    };
    this.crackle = mkNoise('bandpass', 2500, 0.7);   // MMA / MAG
    this.hiss = mkNoise('highpass', 5000, 0.5);       // TIG / gas
    this.roar = mkNoise('lowpass', 500, 0.8);          // fiamma
    const osc = ctx.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = 110;
    const og = ctx.createGain(); og.gain.value = 0;
    const of = ctx.createBiquadFilter(); of.type = 'lowpass'; of.frequency.value = 900;
    osc.connect(of); of.connect(og); og.connect(this.master); osc.start();
    this.buzz = { osc, g: og };
  }

  _set(node, v, tc = 0.03) {
    if (!this.ctx) return;
    node.gain.setTargetAtTime(v, this.ctx.currentTime, tc);
  }

  // st = { mode, arcOn, flameOn, quality(0..1 instabilità), intensity }
  update(st) {
    if (!this.ctx) return;
    const r = Math.random();
    const bad = st.instab || 0;
    if (st.arcOn && st.mode === 'mma') {
      this._set(this.crackle.g, (0.12 + 0.5 * r * r) * (0.6 + bad), 0.005);
      this.crackle.flt.frequency.value = 1800 + 2500 * r;
      this._set(this.hiss.g, 0.02); this._set(this.buzz.g, 0);
    } else if (st.arcOn && st.mode === 'mag') {
      const sc = st.transfer === 'short-arc';
      this._set(this.crackle.g, sc ? 0.18 + 0.25 * r * (0.5 + bad) : 0.08 + 0.08 * r, 0.004);
      this.crackle.flt.frequency.value = sc ? 1200 + 1500 * r : 4000;
      this.buzz.osc.frequency.value = sc ? 90 + 40 * r : 160;
      this._set(this.buzz.g, sc ? 0.06 : 0.03);
      this._set(this.hiss.g, sc ? 0.03 : 0.1);
    } else if (st.arcOn && st.mode === 'tig') {
      this._set(this.hiss.g, 0.05 + 0.04 * bad);
      this.buzz.osc.frequency.value = 200; this._set(this.buzz.g, 0.012);
      this._set(this.crackle.g, bad > 0.3 ? 0.08 * r : 0, 0.01);
    } else {
      this._set(this.crackle.g, 0); this._set(this.buzz.g, 0);
      this._set(this.hiss.g, st.gasFlow ? 0.025 : 0);
    }
    if (st.flameOn) {
      const ox = st.ratio > 1.2 ? (st.ratio - 1.2) * 2 : 0;
      this._set(this.roar.g, 0.22 + 0.05 * r, 0.05);
      this.roar.flt.frequency.value = 450 + 600 * ox;
      this._set(this.hiss.g, 0.03 + ox * 0.15);
    } else this._set(this.roar.g, 0, 0.08);
  }

  _burst(dur, f, gain, type = 'bandpass') {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const flt = ctx.createBiquadFilter(); flt.type = type; flt.frequency.value = f;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    src.connect(flt); flt.connect(g); g.connect(this.master);
    src.start(); src.stop(ctx.currentTime + dur + 0.02);
  }
  pop() { this._burst(0.25, 300, 0.9, 'lowpass'); }
  stick() { this._burst(0.12, 900, 0.6); }
  chip() { for (let i = 0; i < 6; i++) setTimeout(() => this._burst(0.05, 3500, 0.5), i * 110); }
  click() {
    if (!this.ctx) return;
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = 880; g.gain.setValueAtTime(0.08, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);
    o.connect(g); g.connect(this.master); o.start(); o.stop(ctx.currentTime + 0.07);
  }
  ignite() { this._burst(0.35, 600, 0.7, 'lowpass'); }
}
