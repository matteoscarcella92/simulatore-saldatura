// =====================================================================
//  Simulazione della saldatura su un saggio (più passate)
// =====================================================================
import * as THREE from 'three';
import { instant, reference, checkParams, OAW_NOZZLES } from './processes.js';
import { surfaceDistance, axialDistance } from './coupon.js';
import { Thermal, T_MELT } from './thermal.js';
import { Bead, RootBead, Speckles, makeBeadMaterial } from './bead.js';

const DX = 1; // mm per cella
const v3 = () => new THREE.Vector3();
const DEG = 180 / Math.PI;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class WeldJob {
  constructor(coupon, envMap) {
    this.coupon = coupon;
    this.G = coupon.groove;
    this.L = coupon.L;
    this.N = Math.round(this.L / DX) + 1;
    this.envMap = envMap;
    this.thermal = new Thermal(this.L, DX, 20);
    this.fill = new Float32Array(this.N);      // area depositata cumulata [mm²]
    this.top = new Float32Array(this.N);       // quota superficie in mezzeria [mm]
    this.wTop = new Float32Array(this.N);      // larghezza superficie [mm]
    for (let i = 0; i < this.N; i++) { this.top[i] = 0; this.wTop[i] = this.G.W(0); }
    this.passes = [];
    this.c = coupon.content;
    // puntini: spruzzi e pori
    this.spatter = new Speckles(400, 0.55, new THREE.MeshStandardMaterial({ color: 0x55595e, roughness: 0.5, metalness: 0.8, envMap }));
    this.pores = new Speckles(160, 0.45, new THREE.MeshBasicMaterial({ color: 0x050505 }));
    this.c.add(this.spatter.mesh, this.pores.mesh);
    // bagno di fusione
    this.pool = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(12, 7, 2.6) }));
    this.pool.visible = false;
    this.c.add(this.pool);
    // ripresa al rovescio
    if (this.G.type === 'bw') {
      this.rootMat = new THREE.MeshStandardMaterial({ color: 0x7d8186, roughness: 0.55, metalness: 0.75, envMap, side: THREE.DoubleSide });
      this.root = new RootBead(this.N, DX, this.rootMat);
      this.c.add(this.root.mesh);
    }
    // striscia di incandescenza sulle lamiere
    this._buildGlowStrip();
  }

  _buildGlowStrip() {
    const N = this.N, G = this.G;
    const pos = new Float32Array(N * 4 * 3), col = new Float32Array(N * 4 * 3);
    const idx = [];
    for (let i = 0; i < N; i++) {
      const x = i * DX;
      let pts;
      if (G.type === 'bw') { const h = G.W(G.t) / 2; pts = [[-h - 9, G.t], [-h, G.t], [h, G.t], [h + 9, G.t]]; }
      else pts = [[-11, 11], [-1, 1], [1, 1], [11, 11]];
      pts.forEach(([z, y], j) => { pos.set([x, y + 0.05, z], (i * 4 + j) * 3); });
      if (i < N - 1) for (const j of [0, 2]) {
        const a = i * 4 + j, b = (i + 1) * 4 + j, c = (i + 1) * 4 + j + 1, d = i * 4 + j + 1;
        idx.push(a, d, c, a, c, b);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(idx);
    this.glowCol = col;
    this.glow = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.glow.frustumCulled = false;
    this.c.add(this.glow);
  }

  _updateGlowStrip() {
    const T = this.thermal.T, m = this.thermal.margin, col = this.glowCol;
    let any = false;
    for (let i = 0; i < this.N; i++) {
      const t = T[i + m];
      let r = 0, g = 0, b = 0;
      if (t > 450) {
        const k = clamp((t - 450) / 1100, 0, 1);
        r = 3.2 * k * k; g = 1.3 * k * k * k; b = 0.02 * k;
        any = true;
      }
      for (let j = 0; j < 4; j++) {
        const f = (j === 1 || j === 2) ? 1 : 0;
        col.set([r * f, g * f, b * f], (i * 4 + j) * 3);
      }
    }
    this.glow.geometry.attributes.color.needsUpdate = true;
    return any;
  }

  // ---------------------------------------------------------------
  startPass(procId, params, passIdx, opts = {}) {
    const R = reference(procId, this.coupon.jointId, this.coupon.t, passIdx);
    const tech = R.techFor(params);
    const ideal = R.ideal;
    const idealTech = R.techFor(ideal);
    const ph = instant(procId, ideal, { dist: idealTech.dist.ideal, travel: idealTech.travel.ideal }, R);
    this.thermal.calibrate(ph.P, idealTech.speed.ideal, ph.sigma);
    this.thermal.resetPeak();
    let maxT = 0; for (let i = 0; i < this.thermal.N; i++) maxT = Math.max(maxT, this.thermal.T[i]);
    const mat = makeBeadMaterial(procId, this.envMap);
    const slag = procId === 'mma' || (procId === 'mag' && params.wire === 'flux');
    mat.userData.uniforms.uSlag.value = slag ? 1 : 0;
    const bead = new Bead(this.N, DX, mat);
    this.c.add(bead.mesh);
    const N = this.N;
    const P = {
      procId, params: { ...params }, passIdx, R, tech, checks: checkParams(R, params),
      bead, mat,
      fillBefore: this.fill.slice(),
      area: new Float32Array(N), cnt: new Float32Array(N),
      sDist: new Float32Array(N), sTrav: new Float32Array(N), sWork: new Float32Array(N),
      sSpeed: new Float32Array(N), sOff: new Float32Array(N), sStab: new Float32Array(N),
      poro: new Float32Array(N), carb: new Float32Array(N), ox: new Float32Array(N),
      energy: new Float32Array(N), eRef: ph.P / idealTech.speed.ideal,
      tung: new Uint8Array(N), phase: new Float32Array(N), offAvg: new Float32Array(N),
      events: { strikes: 0, strikeOutside: 0, sticks: 0, touches: 0, backfires: 0, craters: 0, postflowFail: 0, spatter: 0, rodOut: 0, nozzleTouch: 0, rodStick: 0, interpassT: maxT, arcTime: 0, noHelmet: 0, glare: 0, backwards: 0 },
      opts,
    };
    P.slag = slag;
    this.cur = P;
    // stato dinamico
    this.st = {
      arc: false, mmaState: 'idle', contactT: 0, stickT: 0,
      eLen: 350, rodLen: 450, contaminated: false,
      flameLit: false, dirSign: 0, startX: null, prevX: null, speed: 0,
      ripple: 0, lastArcX: null, post: null, lastSpeeds: [], noPoolT: 0, noRodT: 0, rodHot: 0,
      msg: '', msgT: 0,
    };
    if (procId === 'mma') this.st.eLen = 350;
    if (procId === 'oaw') {
      const n = OAW_NOZZLES.find(z => z.v === params.nozzle) || OAW_NOZZLES[3];
      this.coneLen = 2.5 + n.v * 0.9; // mm
    }
    this.passes.push(P);
    return P;
  }

  setMsg(m, t = 2) { this.st.msg = m; this.st.msgT = t; }

  // ---------------------------------------------------------------
  //  inp = { tipW, axisW, trigger, rodTipW|null, dt }
  //  restituisce lo stato istantaneo per HUD/effetti
  // ---------------------------------------------------------------
  update(dt, inp) {
    const P = this.cur, st = this.st, G = this.G, c = this.c;
    if (!P) return null;
    const proc = P.procId, prm = P.params, tech = P.tech;
    const out = { arcOn: false, heatOn: false, events: [], haptic: 0 };
    c.updateMatrixWorld();
    const inv = new THREE.Matrix4().copy(c.matrixWorld).invert();
    const tipL = inp.tipW.clone().applyMatrix4(inv);
    const axL = inp.axisW.clone().transformDirection(inv);
    // per la fiamma la "punta" efficace è il vertice del dardo
    // intersezione asse-superficie
    let hit = tipL.clone();
    let i = clamp(Math.round(tipL.x / DX), 0, this.N - 1);
    for (let it = 0; it < 2; it++) {
      const top = this._topAt(i);
      if (axL.y < -0.15) {
        const k = (top - tipL.y) / axL.y;
        hit.copy(tipL).addScaledVector(axL, Math.max(0, k));
      } else hit.set(tipL.x, top, tipL.z);
      i = clamp(Math.round(hit.x / DX), 0, this.N - 1);
    }
    const inX = hit.x >= -1 && hit.x <= this.L + 1;
    const u = G.uOfA(Math.min(this.fill[i] + P.area[i], G.capA));
    let dist = 999;
    if (inX) {
      const yTop = this._topAt(i), wT = this.wTop[i];
      const near = surfaceDistance(G, u, yTop, wT, tipL.y, tipL.z);
      dist = Math.min(80, axialDistance(G, u, yTop, wT, tipL.y, tipL.z, axL.y, axL.z));
      if (near < 1.0) dist = Math.min(dist, near); // contatto con un lembo
    }
    if (Math.abs(hit.z) > 60) dist = 999;
    if (proc === 'oaw') dist -= this.coneLen;
    const travelRaw = Math.atan2(axL.x * (st.dirSign || 1), -axL.y) * DEG;
    const work = Math.atan2(axL.z, -axL.y) * DEG;
    const off = hit.z;
    out.dist = dist; out.work = work; out.off = off; out.x = hit.x; out.i = i;

    // ---------- logica di innesco per processo ----------
    let arc = false;
    if (proc === 'mma') {
      const d = prm.diam;
      const ph0 = instant(proc, prm, { dist: d }, P.R);
      if (st.eLen < 50) { st.mmaState = 'idle'; if (st.arc) this.setMsg('Elettrodo esaurito: premi "Nuovo elettrodo"', 3); }
      switch (st.mmaState) {
        case 'idle':
          if (dist < 0.8 && st.eLen >= 50) { st.mmaState = 'contact'; st.contactT = 0; }
          break;
        case 'contact':
          st.contactT += dt;
          if (dist >= 0.8 && dist < 2.2 * d) { st.mmaState = 'arc'; this._strike(P, hit, out); }
          else if (st.contactT > 0.7) { st.mmaState = 'stuck'; P.events.sticks++; out.events.push('stick'); out.haptic = 1; this.setMsg('Elettrodo incollato! Strappalo via con decisione.', 3); }
          else if (dist > 6) st.mmaState = 'idle';
          break;
        case 'arc':
          if (dist < ph0.stickDist) { st.stickT += dt; if (st.stickT > 0.12) { st.mmaState = 'stuck'; P.events.sticks++; out.events.push('stick'); out.haptic = 1; this.setMsg('Arco troppo corto: elettrodo incollato!', 3); this._arcEnd(P, hit); } }
          else st.stickT = 0;
          if (dist > 2.6 * d) { st.mmaState = 'idle'; this._arcEnd(P, hit); this.setMsg('Arco spento: troppo lungo', 2); }
          break;
        case 'stuck':
          out.haptic = Math.max(out.haptic, 0.4);
          if (dist > 8) { st.mmaState = 'idle'; out.events.push('unstick'); }
          break;
      }
      arc = st.mmaState === 'arc' && st.eLen >= 50;
    } else if (proc === 'mag') {
      const want = inp.trigger && dist < 30;
      if (want && !st.arc) this._strike(P, hit, out);
      if (!want && st.arc) this._arcEnd(P, hit);
      arc = want;
      if (arc && dist < 4) { P.events.nozzleTouch += dt; this.setMsg('Ugello troppo vicino al pezzo!', 1); }
    } else if (proc === 'tig') {
      const want = inp.trigger && (st.arc ? dist < 9 : dist < 6);
      if (want && !st.arc) this._strike(P, hit, out);
      if (!want && st.arc) { this._arcEnd(P, hit); st.post = { t: 0, x: tipL.clone() }; }
      arc = want;
      if (arc && dist < 0.4 && !st.touchLatch) {
        st.touchLatch = true; st.contaminated = true; P.events.touches++; P.tung[i] = 1;
        out.events.push('touch'); out.haptic = 1;
        this.setMsg('Tungsteno a contatto! Elettrodo contaminato: riaffilalo.', 4);
      }
      if (dist > 1.2) st.touchLatch = false;
      // post-gas: la torcia deve restare sul cratere
      if (st.post) {
        st.post.t += dt;
        if (st.post.t < 2.5 && tipL.distanceTo(st.post.x) > 18) { P.events.postflowFail++; st.post = null; this.setMsg('Torcia allontanata durante il post-gas: cratere ossidato', 3); }
        else if (st.post.t >= 2.5) st.post = null;
      }
    } else if (proc === 'oaw') {
      if (st.flameLit && dist < 0.5) {
        st.flameLit = false; P.events.backfires++; out.events.push('backfire'); out.haptic = 1;
        this.setMsg('Ritorno di fiamma! Il dardo ha toccato il bagno. Riaccendi il cannello.', 4);
      }
      if (st.flameLit && (prm.pO2 < 1.2 || prm.pC2H2 < 0.2) && Math.random() < dt * 0.15) {
        st.flameLit = false; P.events.backfires++; out.events.push('backfire');
        this.setMsg('Fiamma instabile (pressioni troppo basse): ritorno di fiamma!', 4);
      }
    }
    st.arc = arc;
    out.arcOn = arc;
    const heatOn = arc || (proc === 'oaw' && st.flameLit && dist < 40);
    out.heatOn = heatOn;
    out.flameLit = st.flameLit;

    // ---------- fisica ----------
    const ph = instant(proc, prm, { dist: Math.max(0, dist), travel: travelRaw }, P.R);
    if (proc === 'tig' && st.contaminated) { ph.stab *= 0.5; ph.P *= 0.85; ph.poro += 0.3; }
    out.ph = ph;
    const latF = Math.exp(-Math.max(0, Math.abs(off) - 3) / 6);
    const inJoint = inX && Math.abs(off) < 25;
    if (heatOn && inJoint) {
      let Pw = ph.P * latF * (0.85 + 0.15 * ph.stab);
      if (proc === 'oaw' && dist > 25) Pw = 0;
      this.thermal.step(dt, { x: hit.x, P: Pw, sigma: ph.sigma });
      // energia per unità di lunghezza (apporto termico) [J/mm]
      const s = ph.sigma, i0 = Math.max(0, Math.floor(hit.x - 3 * s)), i1 = Math.min(this.N - 1, Math.ceil(hit.x + 3 * s));
      let sw = 0;
      for (let k = i0; k <= i1; k++) sw += Math.exp(-0.5 * ((k - hit.x) / s) ** 2);
      if (sw > 0) for (let k = i0; k <= i1; k++) P.energy[k] += Pw * dt * Math.exp(-0.5 * ((k - hit.x) / s) ** 2) / sw / DX;
    } else this.thermal.step(dt, null);

    // ---------- direzione e velocità ----------
    if (heatOn && inJoint) {
      P.events.arcTime += dt;
      // velocità misurata sulla punta dell'utensile (movimento della mano)
      if (st.startX === null) st.startX = tipL.x;
      if (!st.dirSign && Math.abs(tipL.x - st.startX) > 5) st.dirSign = Math.sign(tipL.x - st.startX);
      if (st.prevX !== null) {
        const inst = (tipL.x - st.prevX) / Math.max(dt, 1e-3) * (st.dirSign || 1);
        st.speed += (clamp(inst, -30, 30) - st.speed) * (1 - Math.exp(-dt / 0.4));
      }
      st.prevX = tipL.x;
      st.lastSpeeds.push(st.speed); if (st.lastSpeeds.length > 40) st.lastSpeeds.shift();
    } else { st.prevX = null; }
    out.speed = st.speed;
    out.dirKnown = !!st.dirSign;
    const travel = Math.atan2(axL.x * (st.dirSign || 1), -axL.y) * DEG;
    out.travel = travel;

    // ---------- deposito ----------
    const molten = this.thermal.tempAt(hit.x) >= T_MELT;
    out.molten = molten;
    let dep = 0;
    if (arc && inJoint && (proc === 'mma' || proc === 'mag')) {
      dep = ph.dep * dt;
      if (proc === 'mma') {
        st.eLen -= ph.burnRate * dt;
        out.eLen = st.eLen;
      }
    }
    // bacchetta (TIG / ossiacetilenica)
    if (inp.rodTipW && (proc === 'tig' || proc === 'oaw')) {
      const rL = inp.rodTipW.clone().applyMatrix4(inv);
      const poolC = new THREE.Vector3(hit.x, this._topAt(i), off);
      const dRod = rL.distanceTo(poolC);
      out.rodDist = dRod;
      const rd = prm.rdiam;
      if (dRod < 5 + rd && heatOn) {
        if (molten) {
          const feed = proc === 'oaw' ? 2.5 : 5; // mm/s di bacchetta fusa quando immersa nel bagno
          dep += Math.PI * rd * rd / 4 * feed * dt;
          st.rodLen -= feed * dt;
          st.rodHot = 1.5;
          st.noRodT = 0;
        } else if (dRod < 2) {
          P.events.rodStick += dt;
          if (P.events.rodStick > 0.4 && P.events.rodStick - dt <= 0.4) this.setMsg('Bacchetta nel metallo non fuso: attendi il bagno!', 2);
        }
      }
      if (proc === 'tig' && arc) {
        const tungDist = rL.distanceTo(tipL);
        if (tungDist < 1.5 && !st.rodTouchLatch) {
          st.rodTouchLatch = true; st.contaminated = true; P.events.touches++; P.tung[i] = 1;
          out.events.push('touch'); out.haptic = 1;
          this.setMsg('La bacchetta ha toccato il tungsteno: elettrodo contaminato!', 4);
        }
        if (tungDist > 4) st.rodTouchLatch = false;
        // estremità calda della bacchetta fuori dalla protezione gassosa
        if (st.rodHot > 0 && dRod > 18 && dRod < 80) { P.events.rodOut += dt; P.poro[i] += 0.6 * dt; }
      }
      st.rodHot = Math.max(0, st.rodHot - dt);
      out.rodHot = st.rodHot > 0;
      out.rodLen = st.rodLen;
      if (heatOn && molten) st.noRodT += dt;
    }

    if (dep > 0 && inX) {
      const s = 1.6;
      const i0 = Math.max(0, Math.floor(hit.x - 3 * s)), i1 = Math.min(this.N - 1, Math.ceil(hit.x + 3 * s));
      let sw = 0;
      for (let k = i0; k <= i1; k++) sw += Math.exp(-0.5 * ((k * DX - hit.x) / s) ** 2);
      for (let k = i0; k <= i1; k++) {
        const w = Math.exp(-0.5 * ((k * DX - hit.x) / s) ** 2) / sw;
        P.area[k] += dep * w / DX;
        P.offAvg[k] += (off - P.offAvg[k]) * Math.min(1, w * 2);
      }
    }

    // ---------- campionamento metriche ----------
    if (heatOn && inJoint && hit.x >= 0 && hit.x <= this.L) {
      P.cnt[i] += dt; P.sDist[i] += dist * dt; P.sTrav[i] += travel * dt; P.sWork[i] += work * dt;
      P.sSpeed[i] += st.speed * dt; P.sOff[i] += off * dt; P.sStab[i] += ph.stab * dt;
      P.poro[i] += ph.poro * dt * 0.9;
      P.carb[i] += (ph.carb || 0) * dt; P.ox[i] += (ph.ox || 0) * dt;
      if (st.contaminated && arc) P.tung[i] = Math.max(P.tung[i], 1);
      const f = { mma: 2.6, mag: 4.5, tig: 1.6, oaw: 1.0 }[proc];
      st.ripple += 2 * Math.PI * f * dt;
      P.phase[i] = st.ripple;
      if (st.speed < -0.3) P.events.backwards += dt;
    }
    // spruzzi sul pezzo
    if ((arc || heatOn) && ph.spatter > 0 && inJoint) {
      const n = ph.spatter * dt * 0.15;
      if (Math.random() < n) {
        P.events.spatter++;
        const z = (Math.random() < 0.5 ? -1 : 1) * (this.G.W(Math.min(u, G.uTop)) / 2 + 2 + Math.random() * 18);
        const x = hit.x + (Math.random() - 0.5) * 40;
        if (x > 0 && x < this.L) this.spatter.add(x, this._plateY(z) + 0.2, z, 0.6 + Math.random() * 0.9, 0.6);
      }
    }

    // ---------- avvisi ----------
    if (proc === 'oaw' || proc === 'tig') {
      if (heatOn && !molten && inJoint) st.noPoolT += dt; else st.noPoolT = 0;
      if (st.noPoolT > 1.5 && Math.abs(st.speed) > 0.6) this.setMsg('Il bagno non si forma: rallenta o fermati finché i lembi fondono', 0.5);
      if (st.noRodT > 2.5 && this._fillRatio(i) < 0.6) this.setMsg('Apporta materiale: immergi la bacchetta nel bagno', 0.5);
    }

    // ---------- geometria ----------
    this._refreshBead(P, i);
    P.bead.updateHeat(this.thermal);
    for (const pp of this.passes) if (pp !== P && pp.bead) pp.bead.updateHeat(this.thermal);
    P.bead.flush();
    if (this.root && P.passIdx === 0) this._refreshRoot(P, i, false);
    this._updateGlowStrip();
    this._updatePool(hit, i, ph);

    st.msgT -= dt;
    out.msg = st.msgT > 0 ? st.msg : '';
    out.contaminated = st.contaminated;
    out.eLen = st.eLen;
    out.mmaState = st.mmaState;
    out.hitL = hit;
    out.arcPosW = hit.clone().applyMatrix4(c.matrixWorld);
    out.tipL = tipL;
    out.fillRatio = this._fillRatio(i);
    out.temp = this.thermal.tempAt(hit.x);
    return out;
  }

  _fillRatio(i) {
    const P = this.cur;
    return (this.fill[i] + (P ? P.area[i] : 0)) / Math.max(1, this.G.targetArea);
  }

  _strike(P, hit, out) {
    P.events.strikes++;
    if (Math.abs(hit.z) > 12 || hit.x < -1 || hit.x > this.L + 1) {
      P.events.strikeOutside++;
      this.setMsg("Innesco fuori dal giunto: colpo d'arco sul materiale base!", 3);
    }
    out.events.push('strike');
  }

  _arcEnd(P, hit) {
    // cratere: spegnimento in movimento lontano dalla fine del giunto
    const sp = this.st.lastSpeeds;
    const avg = sp.length ? sp.reduce((a, b) => a + b, 0) / sp.length : 0;
    const nearEnd = hit.x < 6 || hit.x > this.L - 6;
    if (Math.abs(avg) > 1.0 && !nearEnd && hit.x > 0 && hit.x < this.L) P.events.craters++;
    this.st.lastSpeeds = [];
  }

  _topAt(i) {
    const P = this.cur;
    const a = this.fill[i] + (P ? P.area[i] : 0);
    const u = this.G.uOfA(Math.min(a, this.G.capA));
    if (P && P.bead.has[i]) return Math.max(u, P.bead.topAt(i));
    return Math.max(u, this.top[i]);
  }

  _plateY(z) {
    const G = this.G;
    if (G.type === 'bw') return G.t;
    return Math.abs(z);
  }

  // profilo del cordone nelle celle vicine alla posizione attuale
  _refreshBead(P, ic) {
    const G = this.G;
    const i0 = Math.max(0, ic - 10), i1 = Math.min(this.N - 1, ic + 10);
    for (let i = i0; i <= i1; i++) this._cellProfile(P, i);
  }

  _cellProfile(P, i, final = false) {
    const G = this.G, a = P.area[i];
    const A0 = P.fillBefore[i];
    if (a < 0.15) { P.bead.collapse(i, G.uOfA(Math.min(A0, G.capA))); return; }
    const fus = clamp(this._fusion(P, i), 0, 2.5);
    let conv = clamp(0.3 + 1.2 * (1 - fus), -0.4, 1.0);
    const A1 = A0 + a;
    const off = clamp(P.offAvg[i], -4, 4);
    const dir = this.st.dirSign || 1;
    let prof;
    if (G.type === 'bw') {
      if (A1 > G.capA) {
        const excess = A1 - G.capA;
        const spread = clamp(1.0 + 1.2 * (fus - 0.7), 0.4, 3.0);
        const w = G.W(G.t) + 2 * spread;
        const h = 1.5 * excess / w * (0.8 + 0.4 * clamp(conv, 0, 1));
        prof = { base: G.t, w, hc: h, zc: off * 0.6, phase: P.phase[i], dir, endDrop: 0.3 };
      } else {
        const u1 = G.uOfA(A1);
        const w = G.W(u1);
        prof = { base: u1, w, hc: conv * 0.12 * w, zc: off * 0.3, phase: P.phase[i], dir, endDrop: 0.4 };
      }
    } else {
      const u1 = G.uOfA(A1);
      const w = 2 * u1;
      prof = { base: u1, w, hc: conv * 0.14 * w, zc: off * 0.5, phase: P.phase[i], dir, endDrop: 0.5 };
    }
    P.bead.setProfile(i, prof);
  }

  _refreshRoot(P, ic, all) {
    const G = this.G;
    const i0 = all ? 0 : Math.max(0, ic - 10), i1 = all ? this.N - 1 : Math.min(this.N - 1, ic + 10);
    for (let i = i0; i <= i1; i++) {
      const pen = this._penetration(P, i);
      if (pen < 0.85 || P.area[i] < 0.15) { this.root.set(i, 0, 0); continue; }
      const h = clamp((pen - 0.85) * 3.5 + 0.4, 0.3, 4.5);
      this.root.set(i, G.g + 1.2 + Math.min(2, (pen - 0.85) * 2), h);
    }
    this.root.flush();
  }

  // indice di fusione: 1 = come con parametri e tecnica ideali.
  // Combina il picco di temperatura (formazione del bagno) e l'energia
  // per unità di lunghezza (apporto termico → penetrazione).
  _fusion(P, i) {
    const peak = this.thermal.peak[i + this.thermal.margin];
    const pr = (peak - 20) / (this.thermal.refPeak - 20);
    if (peak < T_MELT) return Math.min(pr, 0.7);
    const er = Math.min(4, P.energy[i] / Math.max(1e-6, P.eRef));
    return 0.4 * pr + 0.6 * er;
  }

  _penetration(P, i) {
    const fus = this._fusion(P, i);
    const cnt = P.cnt[i] || 1e-6;
    const off = P.cnt[i] ? P.sOff[i] / cnt : 0;
    return fus * Math.exp(-Math.max(0, Math.abs(off) - 1) / 2.5);
  }

  _updatePool(hit, i, ph) {
    const ext = this.thermal.poolExtent(hit.x);
    if (!ext || hit.x < -2 || hit.x > this.L + 2) { this.pool.visible = false; return; }
    const len = Math.max(1.5, ext.x1 - ext.x0 + 1);
    const w = Math.min(14, Math.max(2.5, this.G.type === 'bw' ? this.G.W(Math.min(this.G.uOfA(this.fill[i] + this.cur.area[i]), this.G.t)) + 1 : 3 + len * 0.4));
    this.pool.visible = true;
    this.pool.position.set((ext.x0 + ext.x1) / 2, this._topAt(i) + 0.05, clamp(hit.z, -3, 3) * 0.5);
    this.pool.scale.set(len / 2, 0.6, w / 2);
  }

  // ---------------------------------------------------------------
  //  Fine passata: aggiorna lo stato del saggio e restituisce i dati
  // ---------------------------------------------------------------
  endPass() {
    const P = this.cur;
    if (!P) return null;
    if (this.st.arc) this._arcEnd(P, { x: this.st.prevX ?? 0, z: 0 });
    this.st.arc = false;
    this.pool.visible = false;
    // profili definitivi
    for (let i = 0; i < this.N; i++) this._cellProfile(P, i, true);
    P.bead.flush();
    if (this.root && P.passIdx === 0) this._refreshRoot(P, 0, true);
    // dati per cella
    const cells = [];
    for (let i = 0; i < this.N; i++) {
      const cnt = P.cnt[i];
      const fus = this._fusion(P, i);
      cells.push({
        i, x: i * DX, area: P.area[i], visited: cnt > 0,
        dist: cnt ? P.sDist[i] / cnt : null, travel: cnt ? P.sTrav[i] / cnt : null,
        work: cnt ? P.sWork[i] / cnt : null, speed: cnt ? P.sSpeed[i] / cnt : null,
        off: cnt ? P.sOff[i] / cnt : null, stab: cnt ? P.sStab[i] / cnt : 1,
        fusion: fus, pen: this._penetration(P, i),
        poro: P.poro[i], carb: P.carb[i], ox: P.ox[i], tung: P.tung[i],
        fillAfter: this.fill[i] + P.area[i], fillBefore: P.fillBefore[i],
        top: P.bead.has[i] ? P.bead.topAt(i) : null,
      });
    }
    // aggiorna riempimento
    for (let i = 0; i < this.N; i++) {
      this.fill[i] += P.area[i];
      if (P.bead.has[i]) this.top[i] = Math.max(this.top[i], P.bead.topAt(i));
      this.wTop[i] = this.G.W(Math.min(this.G.uOfA(Math.min(this.fill[i], this.G.capA)), this.G.uTop));
    }
    P.cells = cells;
    P.done = true;
    this.cur = null;
    return P;
  }

  // segni visibili dopo pulizia: pori, incisioni marginali, colori
  applyDefectVisuals(P, flags) {
    const b = P.bead;
    const tint = { mma: [1, 1, 1], mag: [1, 1, 1], tig: [1.05, 1.0, 0.92], oaw: [0.95, 0.95, 0.95] }[P.procId];
    for (let i = 0; i < this.N; i++) {
      if (!b.has[i]) continue;
      const f = flags[i] || {};
      let [r, g, bl] = tint;
      if (f.carb) { r *= 0.7; g *= 0.7; bl *= 0.72; }
      if (f.ox) { r *= 0.75; g *= 0.68; bl *= 0.62; }
      if (f.lof) { r *= 0.85; g *= 0.85; bl *= 0.85; }
      b.setCellColor(i, r, g, bl, f.undercut ? 0.15 : 1);
      if (f.pores) {
        for (let k = 0; k < f.pores; k++) {
          const z = (Math.random() - 0.5) * 0.6 * this._cellWidth(P, i);
          this.pores.add(i * DX + (Math.random() - 0.5), b.topAt(i) - 0.1, z, 0.6 + Math.random() * 0.8, 0.5);
        }
      }
    }
    if (P.procId === 'tig') {
      // colori di rinvenimento ai margini (paglierino/blu) dove la protezione era scarsa
      for (let i = 0; i < this.N; i++) if (b.has[i] && P.poro[i] > 0.15) b.setCellColor(i, 0.85, 0.7, 0.45, 0.7);
    }
  }

  _cellWidth(P, i) {
    const G = this.G;
    const u = G.uOfA(Math.min(P.fillBefore[i] + P.area[i], G.capA));
    return G.type === 'bw' ? G.W(Math.min(u, G.t)) : 2 * u;
  }

  removeSlag(P) { P.mat.userData.uniforms.uSlag.value = 0; }

  dispose() {
    for (const p of this.passes) p.bead.dispose();
    this.spatter.dispose(); this.pores.dispose();
    if (this.root) this.root.dispose();
  }
}
