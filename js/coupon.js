// =====================================================================
//  Saggio di saldatura (coupon): geometria delle lamiere e modello del
//  cianfrino. Coordinate locali in mm:
//    x lungo il giunto [0, L], y verso l'alto (bisettrice PA), z laterale
// =====================================================================
import * as THREE from 'three';
import { COUPON_LENGTH } from './processes.js';

const TAN30 = Math.tan(Math.PI / 6);
const C45 = Math.SQRT1_2;

// ---------------------------------------------------------------------
//  Modelli del cianfrino
// ---------------------------------------------------------------------
export function makeGroove(jointId, t) {
  if (jointId === 'bw') {
    const g = t <= 6 ? 1.5 : 2.0;
    const c = t <= 6 ? 1.0 : 1.5;
    const W = u => (u <= c ? g : g + 2 * (Math.min(u, t) - c) * TAN30);
    const A = u => (u <= c ? g * u : g * c + g * (u - c) + (u - c) * (u - c) * TAN30);
    const capA = A(t);
    const uOfA = a => {
      if (a <= g * c) return a / g;
      const r = a - g * c;
      return c + (-g + Math.sqrt(g * g + 4 * TAN30 * r)) / (2 * TAN30);
    };
    const wallPts = u => {
      // polilinea del fianco sinistro (z<0) dal livello u fino alla superficie lamiera
      const pts = [[-W(u) / 2, u]];
      if (u < c) pts.push([-g / 2, c]);
      pts.push([-W(t) / 2, t], [-90, t]);
      return pts;
    };
    return {
      type: 'bw', t, g, c, W, A, capA, uTop: t, uOfA, wallPts,
      targetArea: capA, // riempimento completo
      label: `gap ${g} mm, spalla ${c} mm, 60°`,
    };
  }
  // giunti a V di 90° (T in PA e sovrapposizione inclinata a 45°)
  const lap = jointId === 'lap';
  const uTop = lap ? t * C45 : 1e6;
  const legTarget = Math.max(5, Math.round(0.7 * t)); // lato z del cordone d'angolo
  const uTarget = legTarget * C45; // altezza di riempimento corrispondente al lato richiesto
  const W = u => 2 * u;
  const A = u => u * u;
  const uOfA = a => Math.sqrt(Math.max(0, a));
  const wallPts = u => [[-u, u], [-(u + 70), u + 70]];
  return {
    type: 'v90', lap, t, W, A, uTop, uOfA, wallPts,
    legTarget, throatTarget: +(legTarget * C45).toFixed(1),
    targetArea: uTarget * uTarget, capA: lap ? uTop * uTop : 1e9,
    label: lap ? `sovrapposizione, lato ${legTarget} mm` : `lato z ≈ ${legTarget} mm (a ≈ ${(legTarget * C45).toFixed(1)} mm)`,
  };
}

// Distanza punto-polilinea 2D
function distSeg(pz, py, az, ay, bz, by) {
  const dz = bz - az, dy = by - ay;
  const l2 = dz * dz + dy * dy;
  let k = l2 > 0 ? ((pz - az) * dz + (py - ay) * dy) / l2 : 0;
  k = Math.max(0, Math.min(1, k));
  const qz = az + k * dz - pz, qy = ay + k * dy - py;
  return Math.hypot(qz, qy);
}

// Distanza dal punto (y,z) alla superficie metallica del giunto, dato il
// livello di riempimento u e l'altezza in mezzeria del cordone yTop
export function surfaceDistance(groove, u, yTop, wTop, y, z) {
  let best = Infinity;
  const top = Math.max(u, yTop);
  // tratto superiore del cordone / fondo cianfrino
  const half = Math.max(0.5, wTop / 2);
  best = Math.min(best, distSeg(z, y, -half, top, half, top));
  const pts = groove.wallPts(Math.min(u, groove.uTop));
  for (const side of [1, -1]) { // pts sono sul fianco sinistro (z<0); side=-1 specchia
    for (let i = 0; i < pts.length - 1; i++) {
      best = Math.min(best, distSeg(z, y, side * pts[i][0], pts[i][1], side * pts[i + 1][0], pts[i + 1][1]));
    }
  }
  // punto sotto la superficie (dentro il metallo): distanza nulla
  if (y < top && Math.abs(z) < half) return 0;
  return best;
}

// Distanza lungo l'asse dell'utensile (y0,z0)+t·(ay,az) fino alla superficie
// (t è nella stessa scala del vettore 3D unitario dell'asse)
function raySeg(y0, z0, ay, az, za, ya, zb, yb) {
  const ez = zb - za, ey = yb - ya;
  const den = az * ey - ay * ez;
  if (Math.abs(den) < 1e-9) return Infinity;
  const t = ((za - z0) * ey - (ya - y0) * ez) / den;
  const s = Math.abs(ez) > Math.abs(ey) ? (z0 + t * az - za) / ez : (y0 + t * ay - ya) / ey;
  return (t >= 0 && s >= -0.01 && s <= 1.01) ? t : Infinity;
}
export function axialDistance(groove, u, yTop, wTop, y, z, ay, az) {
  const top = Math.max(u, yTop);
  const half = Math.max(0.5, wTop / 2);
  let best = raySeg(y, z, ay, az, -half, top, half, top);
  const pts = groove.wallPts(Math.min(u, groove.uTop));
  for (const side of [1, -1]) {
    for (let i = 0; i < pts.length - 1; i++) {
      best = Math.min(best, raySeg(y, z, ay, az, side * pts[i][0], pts[i][1], side * pts[i + 1][0], pts[i + 1][1]));
    }
  }
  return best;
}

// ---------------------------------------------------------------------
//  Costruzione delle lamiere
// ---------------------------------------------------------------------
function extrudePoly(polyZY, L, mat) {
  // shape in coordinate (a=-z, b=y), estrusa lungo L e ruotata: (a,b,d)->(x=d,y=b,z=-a)
  const shape = new THREE.Shape();
  polyZY.forEach(([z, y], i) => (i ? shape.lineTo(-z, y) : shape.moveTo(-z, y)));
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: L, bevelEnabled: false, steps: 1 });
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

function rot45(pts) {
  return pts.map(([z, y]) => [z * C45 - y * C45, z * C45 + y * C45]);
}

export class Coupon {
  constructor(jointId, t, mats) {
    this.jointId = jointId;
    this.t = t;
    this.L = COUPON_LENGTH;
    this.groove = makeGroove(jointId, t);
    this.group = new THREE.Group();     // posizionato nel mondo (metri)
    this.pivot = new THREE.Group();     // per capovolgere il pezzo in ispezione
    this.content = new THREE.Group();   // contenuto in mm
    this.content.scale.setScalar(0.001);
    this.group.add(this.pivot);
    this.pivot.add(this.content);
    this.flipped = false;
    this._build(mats);
  }

  _build(mats) {
    const L = this.L, t = this.t, G = this.groove;
    const plate = mats.plate, bevel = mats.plateGround;
    if (this.jointId === 'bw') {
      const tw = G.W(t) / 2, g = G.g / 2, c = G.c, Wp = 75 + g;
      const left = [[-g, 0], [-g, c], [-tw, t], [-Wp, t], [-Wp, 0]];
      const right = left.map(([z, y]) => [-z, y]).reverse();
      this.content.add(extrudePoly(left, L, plate), extrudePoly(right, L, plate));
      // smussi molati (strisce lucide sul cianfrino)
      const bl = [[-g, c], [-tw, t], [-tw - 0.05, t - 0.05], [-g - 0.05, c]];
      this.content.add(extrudePoly(bl, L, bevel), extrudePoly(bl.map(([z, y]) => [-z, y]).reverse(), L, bevel));
      this.pivotY = t / 2;
      this.minY = 0;
    } else if (this.jointId === 'fw') {
      const web = rot45([[-t, 0], [0, 0], [0, 70], [-t, 70]]);
      const base = rot45([[-50, -t], [70, -t], [70, 0], [-50, 0]]);
      this.content.add(extrudePoly(web, L, plate), extrudePoly(base, L, plate));
      this.pivotY = 10;
      this.minY = Math.min(...web.map(p => p[1]), ...base.map(p => p[1]));
    } else {
      const upper = rot45([[-90, 0], [0, 0], [0, t], [-90, t]]);
      const lower = rot45([[-50, -t], [70, -t], [70, 0], [-50, 0]]);
      this.content.add(extrudePoly(upper, L, plate), extrudePoly(lower, L, plate));
      this.pivotY = 5;
      this.minY = Math.min(...upper.map(p => p[1]), ...lower.map(p => p[1]));
    }
    // il pivot di capovolgimento passa per l'asse del giunto
    this.content.position.y = -this.pivotY * 0.001;
    this.pivot.position.y = this.pivotY * 0.001;

    // supporti (cavalletti) sotto il pezzo
    const standH = 0.03;
    const standMat = mats.darkSteel;
    for (const x of [0.03, L * 0.001 - 0.03]) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.012, standH, 0.11), standMat);
      s.position.set(x, this.minY * 0.001 - standH / 2, 0);
      this.group.add(s);
    }
    this.standH = standH;
  }

  // altezza (m) del punto più basso del supporto rispetto all'origine del gruppo
  get bottomOffset() { return this.minY * 0.001 - this.standH; }

  setFlipped(f) {
    this.flipped = f;
    this.pivot.rotation.x = f ? Math.PI : 0;
  }

  dispose() {
    this.group.traverse(o => { if (o.geometry) o.geometry.dispose(); });
  }
}
