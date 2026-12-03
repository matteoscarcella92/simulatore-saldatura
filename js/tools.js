// =====================================================================
//  Utensili impugnati: pinza MMA, torcia MAG, torcia TIG, cannello
//  ossiacetilenico, bacchetta d'apporto. Unità: metri, nello spazio
//  "grip" del controller (impugnatura lungo -Z).
// =====================================================================
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);
const tmpV = new THREE.Vector3();

function seg(from, to, r0, r1, mat, radial = 12) {
  const len = from.distanceTo(to);
  const geo = new THREE.CylinderGeometry(r1 ?? r0, r0, len, radial);
  const m = new THREE.Mesh(geo, mat);
  m.position.copy(from).add(to).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(UP, tmpV.copy(to).sub(from).normalize());
  return m;
}

function dirDown(deg) {
  const b = THREE.MathUtils.degToRad(deg);
  return new THREE.Vector3(0, -Math.sin(b), -Math.cos(b));
}

function makeMats(envMap) {
  return {
    black: new THREE.MeshStandardMaterial({ color: 0x1a1b1d, roughness: 0.7, metalness: 0.1 }),
    red: new THREE.MeshStandardMaterial({ color: 0xa31515, roughness: 0.6, metalness: 0.1 }),
    blue: new THREE.MeshStandardMaterial({ color: 0x1b4fa0, roughness: 0.6, metalness: 0.1 }),
    copper: new THREE.MeshStandardMaterial({ color: 0xc87533, roughness: 0.35, metalness: 1, envMap }),
    brass: new THREE.MeshStandardMaterial({ color: 0xc9a43a, roughness: 0.3, metalness: 1, envMap }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xd8dade, roughness: 0.2, metalness: 1, envMap }),
    ceramic: new THREE.MeshStandardMaterial({ color: 0xe9c9bf, roughness: 0.8, metalness: 0 }),
    tungsten: new THREE.MeshStandardMaterial({ color: 0x9fa4aa, roughness: 0.3, metalness: 1, envMap }),
    coating: new THREE.MeshStandardMaterial({ color: 0x8c7a5e, roughness: 0.95, metalness: 0 }),
    rod: new THREE.MeshStandardMaterial({ color: 0xb7b2a8, roughness: 0.35, metalness: 0.95, envMap }),
    leather: new THREE.MeshStandardMaterial({ color: 0x8a6a3e, roughness: 0.95, metalness: 0 }),
    hot: new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.2, 0.2) }),
  };
}

// ---------------------------------------------------------------------
export class Tool {
  constructor(kind, envMap) {
    this.kind = kind;
    this.group = new THREE.Group();     // va agganciato al grip del controller
    this.body = new THREE.Group();      // contiene il modello (inclinabile)
    this.group.add(this.body);
    this.tipLocal = new THREE.Vector3();
    this.axisLocal = new THREE.Vector3(0, -1, 0);
    this.m = makeMats(envMap);
    this.pitchDeg = 0;
    this['_' + kind]();
  }

  setPitch(deg) {
    this.pitchDeg = deg;
    this.body.rotation.x = THREE.MathUtils.degToRad(deg);
  }

  // punta e asse in coordinate mondo
  tipWorld(out) { return this.body.localToWorld(out.copy(this.tipLocal)); }
  axisWorld(out) {
    out.copy(this.axisLocal).transformDirection(this.body.matrixWorld);
    return out;
  }

  // --- pinza porta-elettrodo -----------------------------------------
  _mma() {
    const m = this.m, b = this.body;
    b.add(seg(new THREE.Vector3(0, 0, 0.05), new THREE.Vector3(0, 0, -0.08), 0.018, 0.02, m.black));
    b.add(seg(new THREE.Vector3(0, 0, -0.08), new THREE.Vector3(0, 0, -0.1), 0.02, 0.016, m.red));
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.026, 0.035), m.copper);
    jaw.position.set(0, -0.004, -0.115); b.add(jaw);
    const lever = seg(new THREE.Vector3(0, 0.02, -0.02), new THREE.Vector3(0, 0.028, -0.1), 0.007, 0.006, m.black);
    b.add(lever);
    b.add(seg(new THREE.Vector3(0, 0, 0.05), new THREE.Vector3(0, -0.12, 0.25), 0.011, 0.011, m.black, 8));
    this.jaw = new THREE.Vector3(0, -0.012, -0.118);
    this.eDir = dirDown(72);
    this.axisLocal.copy(this.eDir);
    // elettrodo: cilindro unitario scalato in lunghezza
    const geo = new THREE.CylinderGeometry(1, 1, 1, 10);
    geo.translate(0, 0.5, 0);
    this.electrode = new THREE.Mesh(geo, m.coating);
    this.electrode.position.copy(this.jaw);
    this.electrode.quaternion.setFromUnitVectors(UP, this.eDir);
    b.add(this.electrode);
    this.eTip = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), m.hot);
    b.add(this.eTip);
    this.setElectrode(3.2, 350);
  }
  // diametro [mm], lunghezza residua [mm]
  setElectrode(d, lenMM) {
    this.eDiam = d; this.eLen = lenMM;
    const vis = Math.max(0.005, (lenMM - 25) * 0.001);
    const r = d * 0.0008;
    this.electrode.scale.set(r, vis, r);
    this.tipLocal.copy(this.jaw).addScaledVector(this.eDir, vis);
    this.eTip.position.copy(this.tipLocal);
    this.eTip.scale.setScalar(d * 0.00045);
  }
  setHot(h) { if (this.eTip) this.eTip.visible = h; }

  // --- torcia MAG -----------------------------------------------------
  _mag() {
    const m = this.m, b = this.body;
    b.add(seg(new THREE.Vector3(0, 0, 0.05), new THREE.Vector3(0, 0, -0.09), 0.018, 0.016, m.black));
    const trig = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.02, 0.03), m.red);
    trig.position.set(0, -0.022, -0.045); b.add(trig);
    b.add(seg(new THREE.Vector3(0, 0, 0.05), new THREE.Vector3(0, -0.15, 0.3), 0.012, 0.012, m.black, 8));
    const d = dirDown(48);
    const n0 = new THREE.Vector3(0, 0, -0.09);
    const n1 = n0.clone().addScaledVector(d, 0.1);
    const n2 = n1.clone().addScaledVector(d, 0.055);
    b.add(seg(n0, n1, 0.009, 0.008, m.black));
    b.add(seg(n1, n2, 0.012, 0.0085, m.chrome));
    const tip = n2.clone().addScaledVector(d, -0.002);
    b.add(seg(tip.clone().addScaledVector(d, -0.012), tip, 0.004, 0.003, m.copper));
    this.wire = seg(tip, tip.clone().addScaledVector(d, 0.012), 0.0005, 0.0005, m.copper, 6);
    b.add(this.wire);
    this.tipLocal.copy(tip);
    this.axisLocal.copy(d);
  }

  // --- torcia TIG -----------------------------------------------------
  _tig() {
    const m = this.m, b = this.body;
    b.add(seg(new THREE.Vector3(0, 0, 0.04), new THREE.Vector3(0, 0, -0.09), 0.013, 0.012, m.black));
    const btn = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.008, 0.02), m.red);
    btn.position.set(0, 0.014, -0.05); b.add(btn);
    b.add(seg(new THREE.Vector3(0, 0, 0.04), new THREE.Vector3(0, -0.15, 0.3), 0.009, 0.009, m.black, 8));
    const d = dirDown(70);
    const h = new THREE.Vector3(0, -0.004, -0.105);
    b.add(seg(h.clone().addScaledVector(d, -0.02), h.clone().addScaledVector(d, 0.03), 0.013, 0.012, m.black));
    b.add(seg(h.clone().addScaledVector(d, -0.085), h.clone().addScaledVector(d, -0.02), 0.008, 0.009, m.black)); // cappuccio lungo
    b.add(seg(h.clone().addScaledVector(d, 0.03), h.clone().addScaledVector(d, 0.056), 0.01, 0.0068, m.ceramic)); // ugello ceramico
    const t0 = h.clone().addScaledVector(d, 0.045), t1 = h.clone().addScaledVector(d, 0.061);
    this.tungsten = seg(t0, t1, 0.0012, 0.0004, m.tungsten, 8);
    b.add(this.tungsten);
    this.tipLocal.copy(t1);
    this.axisLocal.copy(d);
  }
  setContaminated(c) {
    if (!this.tungsten) return;
    this.tungsten.material = c ? new THREE.MeshStandardMaterial({ color: 0x3a3330, roughness: 0.9 }) : this.m.tungsten;
  }

  // --- cannello ossiacetilenico --------------------------------------
  _oaw() {
    const m = this.m, b = this.body;
    b.add(seg(new THREE.Vector3(0, 0, 0.07), new THREE.Vector3(0, 0, -0.11), 0.014, 0.013, m.brass));
    for (const [x, mat] of [[0.018, m.blue], [-0.018, m.red]]) {
      const k = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.012, 12), mat);
      k.rotation.z = Math.PI / 2; k.position.set(x, 0, 0.045); b.add(k);
    }
    b.add(seg(new THREE.Vector3(0.004, 0, 0.07), new THREE.Vector3(0.03, -0.15, 0.32), 0.006, 0.006, m.blue, 6));
    b.add(seg(new THREE.Vector3(-0.004, 0, 0.07), new THREE.Vector3(-0.03, -0.15, 0.32), 0.006, 0.006, m.red, 6));
    const l0 = new THREE.Vector3(0, 0, -0.11), l1 = new THREE.Vector3(0, 0, -0.27);
    b.add(seg(l0, l1, 0.0055, 0.005, m.brass));
    const d = dirDown(55);
    const l2 = l1.clone().addScaledVector(d, 0.07);
    b.add(seg(l1, l2, 0.005, 0.0042, m.copper));
    this.tipLocal.copy(l2);
    this.axisLocal.copy(d);
  }

  // --- bacchetta d'apporto (mano sinistra) ---------------------------
  static makeRod(envMap) {
    const t = new Tool('rodHolder', envMap);
    return t;
  }
  _rodHolder() {
    const m = this.m, b = this.body;
    const glove = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.06, 4, 10), m.leather);
    glove.rotation.x = Math.PI / 2; glove.position.set(0, 0, 0.0);
    b.add(glove);
    this.glove = glove;
    this.rDir = dirDown(28);
    this.r0 = new THREE.Vector3(0, -0.008, -0.04);
    const geo = new THREE.CylinderGeometry(1, 1, 1, 8);
    geo.translate(0, 0.5, 0);
    this.rod = new THREE.Mesh(geo, m.rod);
    this.rod.position.copy(this.r0);
    this.rod.quaternion.setFromUnitVectors(UP, this.rDir);
    b.add(this.rod);
    this.rodTip = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), m.hot);
    this.rodTip.visible = false;
    b.add(this.rodTip);
    this.axisLocal.copy(this.rDir);
    this.setRod(2.4, 450);
  }
  setRod(d, lenMM) {
    this.rDiam = d; this.rLen = lenMM;
    const vis = Math.max(0.01, lenMM * 0.001);
    const r = d * 0.0005;
    this.rod.scale.set(r, vis, r);
    this.tipLocal.copy(this.r0).addScaledVector(this.rDir, vis);
    this.rodTip.position.copy(this.tipLocal);
    this.rodTip.scale.setScalar(d * 0.0006);
  }
  showRod(v) { this.rod.visible = v; if (!v) this.rodTip.visible = false; }
  setRodHot(h) { this.rodTip.visible = h && this.rod.visible; }

  // posa calcolata (modalità desktop): punta e asse desiderati in mondo
  poseFromTip(tipW, axisW, parentInv) {
    const q = new THREE.Quaternion().setFromUnitVectors(this.axisLocal, axisW);
    // corregge il rollio: l'impugnatura (−Z) resta il più possibile orizzontale verso l'utente
    const handle = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
    const want = new THREE.Vector3(0, 0.6, 1).normalize();
    const proj = (v) => v.clone().sub(axisW.clone().multiplyScalar(v.dot(axisW))).normalize();
    const a = proj(handle), bb = proj(want);
    let ang = Math.acos(Math.max(-1, Math.min(1, a.dot(bb))));
    if (new THREE.Vector3().crossVectors(a, bb).dot(axisW) < 0) ang = -ang;
    if (isFinite(ang)) q.premultiply(new THREE.Quaternion().setFromAxisAngle(axisW, ang));
    this.group.quaternion.copy(q);
    const off = this.tipLocal.clone().applyQuaternion(q);
    this.group.position.copy(tipW).sub(off);
    if (parentInv) this.group.applyMatrix4(parentInv);
  }
}
