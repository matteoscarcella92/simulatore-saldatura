// =====================================================================
//  Maschera da saldatore / occhiali per saldatura a gas
//  Agganciata alla camera: cornice nera con finestra del filtro.
// =====================================================================
import * as THREE from 'three';

export class Helmet {
  constructor(camera) {
    this.group = new THREE.Group();
    camera.add(this.group);
    this.down = false;
    this.k = 0; // 0 = alzata, 1 = abbassata
    this.goggles = false;

    const outer = new THREE.Shape();
    outer.moveTo(-0.5, -0.5); outer.lineTo(0.5, -0.5); outer.lineTo(0.5, 0.5); outer.lineTo(-0.5, 0.5); outer.closePath();
    const hole = new THREE.Path();
    const hw = 0.075, hh = 0.045;
    hole.moveTo(-hw, -hh); hole.lineTo(-hw, hh); hole.lineTo(hw, hh); hole.lineTo(hw, -hh); hole.closePath();
    outer.holes.push(hole);
    const frameMat = new THREE.MeshBasicMaterial({ color: 0x050505, depthTest: false, depthWrite: false, toneMapped: false });
    this.frame = new THREE.Mesh(new THREE.ShapeGeometry(outer), frameMat);
    this.frame.renderOrder = 1000;
    this.lens = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, hh * 2), new THREE.MeshBasicMaterial({
      color: 0x2e7a3a, transparent: true, opacity: 0.22, depthTest: false, depthWrite: false, toneMapped: false,
    }));
    this.lens.renderOrder = 1001;
    this.inner = new THREE.Group();
    this.inner.add(this.frame, this.lens);
    this.inner.position.z = -0.085;
    this.group.add(this.inner);

    // occhiali (due lenti tonde) per la saldatura a gas
    const gShape = new THREE.Shape();
    gShape.moveTo(-0.5, -0.5); gShape.lineTo(0.5, -0.5); gShape.lineTo(0.5, 0.5); gShape.lineTo(-0.5, 0.5); gShape.closePath();
    for (const x of [-0.034, 0.034]) {
      const h = new THREE.Path(); h.absellipse(x, 0, 0.03, 0.026, 0, Math.PI * 2, true); gShape.holes.push(h);
    }
    this.gFrame = new THREE.Mesh(new THREE.ShapeGeometry(gShape, 24), frameMat);
    this.gFrame.renderOrder = 1000;
    this.gLens = new THREE.Group();
    for (const x of [-0.034, 0.034]) {
      const l = new THREE.Mesh(new THREE.CircleGeometry(0.03, 24), this.lens.material);
      l.scale.y = 0.87; l.position.x = x; l.renderOrder = 1001; this.gLens.add(l);
    }
    this.ginner = new THREE.Group();
    this.ginner.add(this.gFrame, this.gLens);
    this.ginner.position.z = -0.06;
    this.group.add(this.ginner);
    this._apply();
  }

  setGoggles(g) { this.goggles = g; this._apply(); }
  toggle() { this.down = !this.down; }
  setDown(d) { this.down = d; }

  update(dt) {
    const target = this.down ? 1 : 0;
    const sp = 6;
    this.k += Math.sign(target - this.k) * Math.min(Math.abs(target - this.k), dt * sp);
    this._apply();
  }
  get isDown() { return this.k > 0.95; }

  _apply() {
    const k = this.k;
    const vis = k > 0.01;
    const a = (1 - k) * 1.3;
    this.inner.visible = vis && !this.goggles;
    this.ginner.visible = vis && this.goggles;
    for (const g of [this.inner, this.ginner]) {
      g.position.y = a * 0.12;
      g.rotation.x = a;
    }
  }

  // tinta del filtro: chiara a riposo, scura con arco acceso
  setDark(dark) {
    this.lens.material.opacity = dark ? 0.35 : 0.22;
  }
}
