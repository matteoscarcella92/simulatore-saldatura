// =====================================================================
//  Effetti: luce d'arco, alone, plasma TIG, fiamma ossiacetilenica,
//  scintille (strisce), fumo. Tutto in coordinate mondo (metri).
// =====================================================================
import * as THREE from 'three';
import { glowTexture, smokeTexture } from './textures.js';

const MAX_SPARKS = 260;
const MAX_SMOKE = 22;

export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);

    // luce dell'arco (sempre presente: evita ricompilazioni shader)
    this.light = new THREE.PointLight(0xcfe0ff, 0, 4, 2);
    this.group.add(this.light);

    // alone luminoso
    this.glowTex = glowTexture();
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.glowTex, color: new THREE.Color(30, 32, 40), blending: THREE.AdditiveBlending,
      depthWrite: false, transparent: true,
    }));
    this.glow.visible = false;
    this.group.add(this.glow);
    this.core = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(60, 60, 70) }));
    this.core.visible = false;
    this.group.add(this.core);

    // plasma TIG (cono)
    const cg = new THREE.ConeGeometry(1, 1, 14, 1, true);
    cg.translate(0, -0.5, 0);
    this.plasma = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({
      color: new THREE.Color(6, 7, 14), transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    this.plasma.visible = false;
    this.group.add(this.plasma);

    // fiamma ossiacetilenica: base all'ugello (y=0), punta verso il pezzo (y=-1)
    const fg = new THREE.ConeGeometry(1, 1, 16, 1, true);
    fg.rotateX(Math.PI); fg.translate(0, -0.5, 0);
    this.flame = new THREE.Group();
    const mk = (color, opacity) => new THREE.Mesh(fg, new THREE.MeshBasicMaterial({
      color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    this.fInner = mk(new THREE.Color(1.6, 2.2, 3.6), 0.9);   // dardo
    this.fFeather = mk(new THREE.Color(1.2, 1.2, 1.3), 0.35); // pennacchio (fiamma carburante)
    this.fOuter = mk(new THREE.Color(0.25, 0.35, 1.2), 0.16); // fiamma esterna
    this.fOuter2 = mk(new THREE.Color(0.9, 0.45, 0.15), 0.07); // coda gialla
    this.flame.add(this.fInner, this.fFeather, this.fOuter, this.fOuter2);
    this.flame.visible = false;
    this.group.add(this.flame);

    // scintille (strisce)
    this.sp = { pos: new Float32Array(MAX_SPARKS * 3), vel: new Float32Array(MAX_SPARKS * 3), life: new Float32Array(MAX_SPARKS), max: new Float32Array(MAX_SPARKS) };
    const sg = new THREE.BufferGeometry();
    this.spLine = new Float32Array(MAX_SPARKS * 6);
    this.spCol = new Float32Array(MAX_SPARKS * 6);
    sg.setAttribute('position', new THREE.BufferAttribute(this.spLine, 3).setUsage(THREE.DynamicDrawUsage));
    sg.setAttribute('color', new THREE.BufferAttribute(this.spCol, 3).setUsage(THREE.DynamicDrawUsage));
    this.sparks = new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    this.sparks.frustumCulled = false;
    this.group.add(this.sparks);
    this.spawnAcc = 0;

    // fumo
    this.smokeTex = smokeTexture();
    this.smoke = [];
    for (let i = 0; i < MAX_SMOKE; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.smokeTex, color: 0x9a9a98, transparent: true, opacity: 0, depthWrite: false }));
      s.visible = false; s.userData = { life: 0, vel: new THREE.Vector3() };
      this.group.add(s); this.smoke.push(s);
    }
    this.smokeAcc = 0;
    this.floorY = 0.86;
    this.t = 0;
  }

  // st = { mode, arcOn, pos(Vector3), axis(Vector3), intensity, spatter, flameOn, flameTip, flameDir, coneLen(m), ratio, power }
  update(dt, st) {
    this.t += dt;
    const on = st.arcOn;
    const flick = 0.75 + 0.25 * Math.sin(this.t * 90) * Math.sin(this.t * 37 + 1) + 0.15 * (Math.random() - 0.5);

    // ---- arco elettrico ----
    if (on && st.mode !== 'oaw') {
      const I = st.intensity;
      const col = st.mode === 'tig' ? 0xbcd0ff : st.mode === 'mag' ? 0xe4ecff : 0xfff0d8;
      this.light.color.setHex(col);
      this.light.intensity = (1 + I * 0.025) * flick * (st.stab ?? 1);
      this.light.position.copy(st.pos).addScaledVector(st.axis, -0.02);
      this.glow.visible = this.core.visible = true;
      this.glow.position.copy(st.pos);
      const gs = (0.05 + I * 0.0004) * (0.85 + 0.3 * flick);
      this.glow.scale.setScalar(gs);
      this.glow.material.color.setRGB(25 * flick, 26 * flick, 32 * flick);
      this.core.position.copy(st.pos);
      this.core.scale.setScalar(0.002 + I * 0.000012);
      if (st.mode === 'tig') {
        this.plasma.visible = true;
        this.plasma.position.copy(st.tipPos);
        this.plasma.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), st.axis);
        const L = Math.max(0.0015, st.arcLen || 0.002);
        this.plasma.scale.set(L * 0.9 + 0.0015, L, L * 0.9 + 0.0015);
      } else this.plasma.visible = false;
    } else {
      this.light.intensity = 0;
      this.glow.visible = this.core.visible = this.plasma.visible = false;
    }

    // ---- fiamma ----
    if (st.flameOn) {
      this.flame.visible = true;
      this.flame.position.copy(st.flameTip);
      this.flame.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), st.flameDir);
      const cone = st.coneLen, r = st.ratio ?? 1.1;
      const w = cone * 0.32;
      const fl = 1 + 0.05 * Math.sin(this.t * 60);
      const oxid = r > 1.2 ? Math.min(1, (r - 1.2) * 3) : 0;
      this.fInner.scale.set(w * (1 - 0.3 * oxid), cone * (1 - 0.35 * oxid), w * (1 - 0.3 * oxid));
      const feather = r < 1.05 ? Math.min(3, (1.05 - r) * 12) : 0;
      this.fFeather.visible = feather > 0.05;
      this.fFeather.scale.set(w * 1.3, cone * (1 + feather), w * 1.3);
      this.fOuter.scale.set(w * 3.2 * fl, cone * (6 - oxid * 2) * fl, w * 3.2 * fl);
      this.fOuter2.scale.set(w * 4.5, cone * 10 * fl, w * 4.5);
      // l'inviluppo si schiaccia sul pezzo e si allarga
      const squash = st.flameDist != null ? Math.max(0.25, Math.min(1, st.flameDist / (cone * 6))) : 1;
      const spread = 1 / Math.sqrt(squash);
      this.fOuter.scale.y *= squash; this.fOuter2.scale.y *= squash;
      this.fOuter.scale.x *= spread; this.fOuter.scale.z *= spread;
      this.fOuter2.scale.x *= spread * 1.3; this.fOuter2.scale.z *= spread * 1.3;
      this.light.color.setHex(0xffd2a0);
      this.light.intensity = 0.35 * fl;
      this.light.position.copy(st.flameTip).addScaledVector(st.flameDir, cone);
    } else this.flame.visible = false;

    // ---- scintille ----
    const rate = (on || st.flameOn) ? (st.spatter || 0) : 0;
    this.spawnAcc += rate * dt;
    while (this.spawnAcc >= 1) { this.spawnAcc -= 1; this._spawnSpark(st.pos, st.mode); }
    this._updateSparks(dt);

    // ---- fumo ----
    const smokeRate = on ? (st.mode === 'mma' ? 10 : st.mode === 'mag' ? 7 : 1.5) : st.flameOn ? 2 : 0;
    this.smokeAcc += smokeRate * dt;
    while (this.smokeAcc >= 1) { this.smokeAcc -= 1; this._spawnSmoke(st.pos); }
    for (const s of this.smoke) {
      if (!s.visible) continue;
      const u = s.userData;
      u.life += dt;
      const k = u.life / u.max;
      if (k >= 1) { s.visible = false; continue; }
      s.position.addScaledVector(u.vel, dt);
      u.vel.x += (Math.random() - 0.5) * 0.02;
      s.scale.setScalar(0.03 + k * 0.22);
      s.material.opacity = 0.32 * Math.sin(Math.PI * k) * (st.mode === 'mma' ? 1 : 0.6);
    }
  }

  _spawnSpark(p, mode) {
    const S = this.sp;
    let i = -1;
    for (let k = 0; k < MAX_SPARKS; k++) if (S.life[k] <= 0) { i = k; break; }
    if (i < 0) return;
    const sp = mode === 'oaw' ? 0.9 : 1.8 + Math.random() * 1.5;
    const th = Math.random() * Math.PI * 2, up = 0.3 + Math.random() * 0.9;
    S.pos[i * 3] = p.x; S.pos[i * 3 + 1] = p.y + 0.002; S.pos[i * 3 + 2] = p.z;
    S.vel[i * 3] = Math.cos(th) * sp * (1 - up * 0.5);
    S.vel[i * 3 + 1] = up * sp;
    S.vel[i * 3 + 2] = Math.sin(th) * sp * (1 - up * 0.5);
    S.max[i] = S.life[i] = 0.25 + Math.random() * 0.8;
  }

  _updateSparks(dt) {
    const S = this.sp, L = this.spLine, C = this.spCol;
    const fy = this.floorY;
    for (let i = 0; i < MAX_SPARKS; i++) {
      const o = i * 3, l = i * 6;
      if (S.life[i] <= 0) { for (let k = 0; k < 6; k++) { L[l + k] = 0; C[l + k] = 0; } continue; }
      S.life[i] -= dt;
      S.vel[o + 1] -= 9.8 * dt;
      S.pos[o] += S.vel[o] * dt; S.pos[o + 1] += S.vel[o + 1] * dt; S.pos[o + 2] += S.vel[o + 2] * dt;
      if (S.pos[o + 1] < fy && S.vel[o + 1] < 0) { S.pos[o + 1] = fy; S.vel[o + 1] *= -0.35; S.vel[o] *= 0.6; S.vel[o + 2] *= 0.6; }
      const k = Math.max(0, S.life[i] / S.max[i]);
      const tail = 0.012;
      L[l] = S.pos[o]; L[l + 1] = S.pos[o + 1]; L[l + 2] = S.pos[o + 2];
      L[l + 3] = S.pos[o] - S.vel[o] * tail; L[l + 4] = S.pos[o + 1] - S.vel[o + 1] * tail; L[l + 5] = S.pos[o + 2] - S.vel[o + 2] * tail;
      const b = 6 * k;
      C[l] = b * 1.0; C[l + 1] = b * 0.75; C[l + 2] = b * 0.35;
      C[l + 3] = b * 0.6; C[l + 4] = b * 0.2; C[l + 5] = 0;
    }
    this.sparks.geometry.attributes.position.needsUpdate = true;
    this.sparks.geometry.attributes.color.needsUpdate = true;
  }

  _spawnSmoke(p) {
    const s = this.smoke.find(x => !x.visible);
    if (!s) return;
    s.visible = true;
    s.position.copy(p).add(new THREE.Vector3((Math.random() - 0.5) * 0.01, 0.01, (Math.random() - 0.5) * 0.01));
    s.userData.life = 0; s.userData.max = 1.5 + Math.random() * 1.5;
    s.userData.vel.set((Math.random() - 0.5) * 0.03, 0.12 + Math.random() * 0.08, -0.04 - Math.random() * 0.04);
  }

  clearSparks() { this.sp.life.fill(0); }
}
