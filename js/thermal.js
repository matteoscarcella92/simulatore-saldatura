// =====================================================================
//  Modello termico 1D lungo il giunto (celle da 1 mm)
//  Conduzione longitudinale + raffreddamento (laterale/convezione)
//  La capacità termica equivalente della cella viene tarata in modo che
//  con i parametri ideali il picco di temperatura sia ≈ 1750 °C.
// =====================================================================
export const T_MELT = 1500;
const ALPHA = 8;      // diffusività termica equivalente [mm²/s]
const T_AMB = 20;

export class Thermal {
  constructor(L, dx = 1, margin = 20) {
    this.L = L; this.dx = dx; this.margin = margin;
    this.N = Math.round(L / dx) + 1 + 2 * margin;
    this.T = new Float32Array(this.N).fill(T_AMB);
    this.tmp = new Float32Array(this.N);
    this.peak = new Float32Array(this.N).fill(T_AMB);
    this.C = 1;
  }
  reset() { this.T.fill(T_AMB); this.peak.fill(T_AMB); }
  resetPeak() { this.peak.set(this.T); }
  idx(x) { return Math.round(x / this.dx) + this.margin; }
  tempAt(x) {
    const i = this.idx(x);
    return i >= 0 && i < this.N ? this.T[i] : T_AMB;
  }

  // integrazione esplicita; src = { x, P [W], sigma [mm] } oppure null
  step(dt, src, C = this.C) {
    let rem = dt;
    while (rem > 1e-6) {
      const h = Math.min(rem, 0.04);
      rem -= h;
      this._sub(h, src, C);
    }
  }
  _sub(dt, src, C) {
    const T = this.T, U = this.tmp, N = this.N, dx = this.dx;
    const r = ALPHA * dt / (dx * dx);
    for (let i = 0; i < N; i++) {
      const l = T[i > 0 ? i - 1 : i], rr = T[i < N - 1 ? i + 1 : i], c = T[i];
      const dT = c - T_AMB;
      U[i] = c + r * (l - 2 * c + rr) - (0.08 + 0.0004 * dT) * dT * dt;
    }
    if (src && src.P > 0) {
      const ci = src.x / dx + this.margin;
      const s = Math.max(0.6, src.sigma / dx);
      const i0 = Math.max(0, Math.floor(ci - 3 * s)), i1 = Math.min(N - 1, Math.ceil(ci + 3 * s));
      let sw = 0;
      for (let i = i0; i <= i1; i++) sw += Math.exp(-0.5 * ((i - ci) / s) ** 2);
      if (sw > 0) {
        const E = src.P * dt / C / sw;
        for (let i = i0; i <= i1; i++) U[i] += E * Math.exp(-0.5 * ((i - ci) / s) ** 2);
      }
    }
    const P = this.peak;
    for (let i = 0; i < N; i++) {
      const v = Math.min(3200, U[i]);
      T[i] = v;
      if (v > P[i]) P[i] = v;
    }
  }

  // taratura della capacità termica equivalente per i parametri ideali
  calibrate(P, v, sigma, target = 1750) {
    const sim = new Thermal(120, this.dx, 20);
    let C = Math.max(0.01, P * (this.dx / v) / 1500 * 0.4);
    for (let it = 0; it < 5; it++) {
      sim.reset();
      const dt = 0.02;
      for (let x = 10; x <= 90; x += v * dt) sim.step(dt, { x, P, sigma }, C);
      for (let k = 0; k < 50; k++) sim.step(dt, null, C);
      const pk = sim.peak[sim.idx(60)];
      C *= Math.max(0.3, Math.min(3, (pk - T_AMB) / (target - T_AMB)));
    }
    this.C = C;
    this.refPeak = target;
    return C;
  }

  // estensione della zona fusa attorno a x
  poolExtent(x) {
    const i = this.idx(x);
    if (i < 0 || i >= this.N || this.T[i] < T_MELT) return null;
    let a = i, b = i;
    while (a > 0 && this.T[a - 1] >= T_MELT) a--;
    while (b < this.N - 1 && this.T[b + 1] >= T_MELT) b++;
    return { x0: (a - this.margin) * this.dx, x1: (b - this.margin) * this.dx };
  }
}
