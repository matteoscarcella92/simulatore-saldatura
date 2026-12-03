// =====================================================================
//  Mesh del cordone (una per passata), ripresa al rovescio e "puntini"
//  (porosità, spruzzi). Tutto in mm nel sistema locale del pezzo.
// =====================================================================
import * as THREE from 'three';

const P = 13; // punti del profilo trasversale

// ---------------------------------------------------------------------
//  Materiale del cordone: incandescenza da temperatura, increspature,
//  scoria sovrapposta.
// ---------------------------------------------------------------------
export function makeBeadMaterial(proc, envMap) {
  const base = {
    mma: { color: 0x5e6266, rough: 0.55, metal: 0.55 },
    mag: { color: 0x5d6166, rough: 0.5, metal: 0.6 },
    tig: { color: 0x9a9da1, rough: 0.35, metal: 0.75 },
    oaw: { color: 0x585b5e, rough: 0.65, metal: 0.45 },
  }[proc];
  const m = new THREE.MeshStandardMaterial({
    color: base.color, roughness: base.rough, metalness: base.metal,
    vertexColors: true, envMap, envMapIntensity: 0.55,
  });
  m.userData.uniforms = {
    uSlag: { value: 0 },
    uSlagColor: { value: new THREE.Color(0x2a1c12) },
    uRipAmp: { value: proc === 'tig' ? 0.55 : proc === 'oaw' ? 0.35 : 0.45 },
  };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, m.userData.uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float aHeat; attribute float aPhase;
        varying float vHeat; varying float vPhase; varying vec3 vRipDir;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vHeat = aHeat; vPhase = aPhase;
        vRipDir = normalize(normalMatrix * vec3(1.0, 0.0, 0.0));`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uSlag; uniform vec3 uSlagColor; uniform float uRipAmp;
        varying float vHeat; varying float vPhase; varying vec3 vRipDir;
        vec3 heatCol(float T) {
          if (T < 480.0) return vec3(0.0);
          float k = clamp((T - 480.0) / 1150.0, 0.0, 1.0);
          vec3 c = mix(vec3(0.55, 0.02, 0.0), vec3(1.0, 0.32, 0.04), smoothstep(0.0, 0.5, k));
          c = mix(c, vec3(1.0, 0.85, 0.55), smoothstep(0.55, 1.0, k));
          return c * (0.4 + 40.0 * k * k * k);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, uSlagColor, uSlag);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(normal + vRipDir * cos(vPhase) * uRipAmp * (1.0 - 0.6 * uSlag));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += heatCol(vHeat);`);
  };
  m.customProgramCacheKey = () => 'bead-' + proc;
  return m;
}

// ---------------------------------------------------------------------
export class Bead {
  constructor(N, dx, material) {
    this.N = N; this.dx = dx;
    const nv = N * P;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(nv * 3);
    this.col = new Float32Array(nv * 3).fill(1);
    this.heat = new Float32Array(nv).fill(20);
    this.phase = new Float32Array(nv);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aHeat', new THREE.BufferAttribute(this.heat, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aPhase', new THREE.BufferAttribute(this.phase, 1).setUsage(THREE.DynamicDrawUsage));
    const idx = [];
    for (let i = 0; i < N - 1; i++) {
      for (let j = 0; j < P - 1; j++) {
        const a = i * P + j, b = (i + 1) * P + j, c = (i + 1) * P + j + 1, d = i * P + j + 1;
        idx.push(a, c, b, a, d, c);
      }
    }
    g.setIndex(idx);
    this.geo = g;
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.frustumCulled = false;
    this.has = new Uint8Array(N);
    for (let i = 0; i < N; i++) this.collapse(i, 0);
    this.dirtyGeo = true;
  }

  collapse(i, y) {
    const x = i * this.dx;
    for (let j = 0; j < P; j++) {
      const k = (i * P + j) * 3;
      this.pos[k] = x; this.pos[k + 1] = y - 0.5; this.pos[k + 2] = 0;
    }
    this.has[i] = 0;
  }

  // imposta il profilo trasversale della cella i
  // prof = { base, w, hc, zc, endDrop, phase, dir }
  setProfile(i, prof) {
    const x = i * this.dx;
    const { base, w, hc, zc, phase, dir } = prof;
    const half = w / 2;
    const sp = Math.min(0.8, Math.max(0.2, (zc + half) / w));
    for (let j = 0; j < P; j++) {
      const s = j / (P - 1);
      const sPrime = s < sp ? 0.5 * s / sp : 0.5 + 0.5 * (s - sp) / (1 - sp);
      let z = -half + s * w;
      let y = base + hc * 4 * sPrime * (1 - sPrime);
      if (j === 0 || j === P - 1) y -= prof.endDrop ?? 0.4;
      const k = (i * P + j) * 3;
      this.pos[k] = x; this.pos[k + 1] = y; this.pos[k + 2] = z;
      const lat = (z - zc) / Math.max(0.5, half);
      this.phase[i * P + j] = phase - dir * lat * lat * 2.2;
    }
    this.has[i] = 1;
    this.dirtyGeo = true;
  }

  topAt(i) { return this.pos[(i * P + (P >> 1)) * 3 + 1]; }

  setCellColor(i, r, g, b, toe = 1) {
    for (let j = 0; j < P; j++) {
      const k = (i * P + j) * 3;
      const f = (j <= 1 || j >= P - 2) ? toe : 1;
      this.col[k] = r * f; this.col[k + 1] = g * f; this.col[k + 2] = b * f;
    }
    this.geo.attributes.color.needsUpdate = true;
  }

  updateHeat(thermal) {
    let any = false;
    for (let i = 0; i < this.N; i++) {
      if (!this.has[i]) continue;
      const T = thermal.T[i + thermal.margin];
      for (let j = 0; j < P; j++) {
        const edge = (j === 0 || j === P - 1) ? 0.85 : 1;
        this.heat[i * P + j] = T * edge;
      }
      if (T > 480) any = true;
    }
    this.geo.attributes.aHeat.needsUpdate = true;
    return any;
  }

  flush() {
    if (!this.dirtyGeo) return;
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aPhase.needsUpdate = true;
    this.geo.computeVertexNormals();
    this.dirtyGeo = false;
  }

  dispose() { this.geo.dispose(); }
}

// ---------------------------------------------------------------------
//  Ripresa al rovescio (solo testa a testa): sporgenza sotto la radice
// ---------------------------------------------------------------------
export class RootBead {
  constructor(N, dx, material) {
    this.N = N; this.dx = dx;
    const nv = N * 7;
    this.pos = new Float32Array(nv * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    const idx = [];
    for (let i = 0; i < N - 1; i++) for (let j = 0; j < 6; j++) {
      const a = i * 7 + j, b = (i + 1) * 7 + j, c = (i + 1) * 7 + j + 1, d = i * 7 + j + 1;
      idx.push(a, b, c, a, c, d);
    }
    g.setIndex(idx);
    this.geo = g;
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.frustumCulled = false;
    for (let i = 0; i < N; i++) this.set(i, 0, 0);
  }
  set(i, w, h) {
    const x = i * this.dx;
    for (let j = 0; j < 7; j++) {
      const s = j / 6, z = (-0.5 + s) * w;
      const y = -h * 4 * s * (1 - s) + (j === 0 || j === 6 ? 0.3 : 0);
      const k = (i * 7 + j) * 3;
      this.pos[k] = x; this.pos[k + 1] = w > 0 ? y : 0.5; this.pos[k + 2] = z;
    }
  }
  flush() { this.geo.attributes.position.needsUpdate = true; this.geo.computeVertexNormals(); }
  dispose() { this.geo.dispose(); }
}

// ---------------------------------------------------------------------
//  Puntini istanziati (pori, spruzzi)
// ---------------------------------------------------------------------
export class Speckles {
  constructor(max, radius, material) {
    this.max = max; this.n = 0;
    const geo = new THREE.SphereGeometry(radius, 6, 4);
    this.mesh = new THREE.InstancedMesh(geo, material, max);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.m = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.s = new THREE.Vector3();
    this.p = new THREE.Vector3();
  }
  add(x, y, z, scale = 1, flat = 1) {
    if (this.n >= this.max) return;
    this.p.set(x, y, z); this.s.set(scale, scale * flat, scale);
    this.m.compose(this.p, this.q, this.s);
    this.mesh.setMatrixAt(this.n++, this.m);
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  clear() { this.n = 0; this.mesh.count = 0; }
  dispose() { this.mesh.geometry.dispose(); }
}
