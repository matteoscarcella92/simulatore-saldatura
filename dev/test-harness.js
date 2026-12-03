// Strumento di sviluppo: simula una passata con traiettoria sintetica
// (senza visore e senza rendering). Uso dalla console del browser:
//   const { simPass } = await import('./dev/test-harness.js');
//   simPass('mag', { wfs: 4.2, voltage: 19.5 }, { newCoupon: true, joint: 'bw', t: 8 });
export function simPass(proc, params, o = {}) {
  const a = window.__app;
  a.s.procId = proc;
  if (o.joint) a.s.jointId = o.joint;
  if (o.t) a.s.t = o.t;
  if (o.newCoupon) a.newCoupon(false);
  Object.assign(a.s.params[proc], params);
  a.s.shade = o.shade || 11;
  for (const k of ['mask', 'gloves', 'clothes', 'fume', 'area', 'ground', 'valves']) a.s.dpi[k] = true;
  if (o.isFinal != null) a.s.isFinal = o.isFinal;
  a.startWelding(); a.helmet.setDown(true); a.helmet.k = 1;
  if (proc === 'oaw') a.relight();
  const job = a.job, c = a.coupon.content; c.updateMatrixWorld();
  const V = c.position.constructor, T = job.cur.tech;
  const dt = 1 / 72, x0 = o.x0 ?? 3, x1 = o.x1 ?? 197, v = o.speed ?? T.speed.ideal;
  const d = o.dist ?? T.dist.ideal, tr = o.travel ?? T.travel.ideal, wk = o.work ?? 0, off = o.off ?? 0;
  let x = x0, t = 0, phase = 'strike', st = 0;
  const s = [], deg = Math.PI / 180;
  for (let k = 0; k < 400000; k++) {
    const dir = job.st.dirSign || 1;
    const aL = new V(Math.tan(tr * deg) * dir, -1, Math.tan(wk * deg)).normalize();
    const i = Math.max(0, Math.min(job.N - 1, Math.round(x)));
    const top = job._topAt(i);
    let dd = typeof d === 'function' ? d(x, t) : d;
    if (proc === 'mma') { if (phase === 'strike') { dd = 0.3; st += dt; if (st > 0.1) phase = 'run'; } if (job.st.mmaState === 'stuck') dd = 12; }
    if (proc === 'oaw') dd += job.coneLen;
    const surf = new V(x, top, off);
    const tipL = surf.clone().addScaledVector(aL, -dd);
    const tipW = c.localToWorld(tipL.clone()), axW = aL.clone().transformDirection(c.matrixWorld);
    let rodTipW = null;
    if (o.rod) { const dip = Math.floor(t * (o.dipHz || 2)) % 2 === 0; rodTipW = c.localToWorld(surf.clone().add(new V(dir * 3, dip ? 0.6 : 9, 0))); }
    const out = job.update(dt, { tipW, axisW: axW, trigger: true, rodTipW });
    if (proc === 'mma' && out.eLen < 60) { a.newElectrode(); phase = 'strike'; st = 0; }
    if (out.rodLen != null && out.rodLen < 60) a.newRod();
    const dwell = o.dwell && t < o.dwell;
    const vv = typeof v === 'function' ? v(x, t) : v;
    if (!dwell && (phase === 'run' || proc !== 'mma')) x += vv * dt;
    t += dt;
    if (k % 150 === 0) s.push([+t.toFixed(1), +x.toFixed(0), out.arcOn || out.heatOn, +(+out.dist).toFixed(1), +(+out.speed).toFixed(2), Math.round(out.temp), out.molten, out.msg || '']);
    if (x > x1) break;
  }
  a.endPass();
  if (a.needSlag) a.removeSlag();
  const r = a.result;
  return {
    s: s.filter((_, i) => i % Math.ceil(s.length / 6) === 0), score: r.score, level: r.level, cov: r.coverage,
    tech: r.techPct, par: r.paramPct, q: r.qualityPct,
    d: r.defects.map(d => d.code + ':' + (d.extent ?? d.count)),
    m: r.metrics.map(m => m.key + ' ' + (m.mean?.toFixed(1)) + ' ' + m.inPct + '%'),
    fill: r.fillInfo, tips: r.tips.slice(0, 4), safety: r.safety,
    area: Math.round(job.passes.at(-1).area[100] * 10) / 10,
  };
}
