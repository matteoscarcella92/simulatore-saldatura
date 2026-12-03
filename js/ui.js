// =====================================================================
//  Pannelli 2D disegnati su canvas e mostrati come piani nello spazio.
//  Interazione con raggio laser (controller) o mouse (desktop).
// =====================================================================
import * as THREE from 'three';

export const C = {
  bg: 'rgba(18,22,28,0.94)', panel: '#232a33', line: '#3a4552',
  text: '#eef2f6', dim: '#9aa7b4', accent: '#ff8a2a', accent2: '#3aa0ff',
  ok: '#3ccf6e', warn: '#f2c230', bad: '#ff4d4d', btn: '#2d3744', btnHi: '#3d4b5c', sel: '#ff8a2a',
};
const FONT = 'system-ui, "Segoe UI", Roboto, Arial, sans-serif';

export class Panel {
  constructor(name, wPx, hPx, widthM) {
    this.name = name;
    this.w = wPx; this.h = hPx;
    this.canvas = document.createElement('canvas');
    this.canvas.width = wPx; this.canvas.height = hPx;
    this.ctx = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
    this.tex.generateMipmaps = false;
    this.tex.minFilter = THREE.LinearFilter;
    const hM = widthM * hPx / wPx;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(widthM, hM),
      new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, toneMapped: false, depthWrite: true }));
    this.mesh.userData.panel = this;
    this.mesh.renderOrder = 10;
    this.buttons = [];
    this.hover = null;
    this.render = null;
    this.visible = true;
  }

  setVisible(v) { this.visible = v; this.mesh.visible = v; }

  redraw() {
    if (!this.render) return;
    this.buttons = [];
    const x = this.ctx;
    x.clearRect(0, 0, this.w, this.h);
    this.render(this);
    this.tex.needsUpdate = true;
  }

  // ---------- primitive di disegno ----------
  bg(color = C.bg, r = 28) {
    const x = this.ctx;
    x.fillStyle = color;
    x.beginPath(); x.roundRect(2, 2, this.w - 4, this.h - 4, r); x.fill();
    x.strokeStyle = C.line; x.lineWidth = 3; x.stroke();
  }
  rect(x0, y0, w, h, color, r = 10, stroke) {
    const x = this.ctx;
    x.fillStyle = color; x.beginPath(); x.roundRect(x0, y0, w, h, r); x.fill();
    if (stroke) { x.strokeStyle = stroke; x.lineWidth = 2; x.stroke(); }
  }
  text(s, x0, y0, o = {}) {
    const x = this.ctx;
    x.font = `${o.bold ? '700' : o.semi ? '600' : '400'} ${o.size || 26}px ${FONT}`;
    x.fillStyle = o.color || C.text;
    x.textAlign = o.align || 'left';
    x.textBaseline = o.base || 'alphabetic';
    if (o.max) {
      let str = String(s);
      while (x.measureText(str).width > o.max && str.length > 3) str = str.slice(0, -2);
      if (str !== String(s)) str = str.slice(0, -1) + '…';
      x.fillText(str, x0, y0);
    } else x.fillText(s, x0, y0);
  }
  // testo a capo; restituisce la y finale
  wrap(s, x0, y0, maxW, o = {}) {
    const x = this.ctx;
    const size = o.size || 24, lh = o.lh || size * 1.3;
    x.font = `${o.bold ? '700' : '400'} ${size}px ${FONT}`;
    x.fillStyle = o.color || C.text; x.textAlign = 'left'; x.textBaseline = 'alphabetic';
    const words = String(s).split(' ');
    let line = '', y = y0, lines = 0;
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (x.measureText(test).width > maxW && line) {
        x.fillText(line, x0, y); y += lh; line = w; lines++;
        if (o.maxLines && lines >= o.maxLines) { return y; }
      } else line = test;
    }
    if (line) { x.fillText(line, x0, y); y += lh; }
    return y;
  }
  button(id, x0, y0, w, h, label, o = {}) {
    const hov = this.hover === id && o.enabled !== false;
    const bgc = o.enabled === false ? '#1d232b' : o.selected ? (o.selColor || C.sel) : hov ? C.btnHi : (o.color || C.btn);
    this.rect(x0, y0, w, h, bgc, o.r ?? 12, hov ? '#ffffff' : (o.selected ? '#ffd2a8' : C.line));
    const fc = o.enabled === false ? '#58636e' : o.selected ? '#1a1206' : (o.textColor || C.text);
    if (o.sub) {
      this.text(label, x0 + w / 2, y0 + h / 2 - 4, { size: o.size || 26, bold: true, align: 'center', color: fc, max: w - 16 });
      this.text(o.sub, x0 + w / 2, y0 + h / 2 + 24, { size: o.subSize || 19, align: 'center', color: o.selected ? '#3a2410' : C.dim, max: w - 16 });
    } else {
      this.text(label, x0 + w / 2, y0 + h / 2 + 1, { size: o.size || 26, bold: !o.light, align: 'center', base: 'middle', color: fc, max: w - 14 });
    }
    this.buttons.push({ id, x: x0, y: y0, w, h, onClick: o.onClick, enabled: o.enabled !== false });
  }
  bar(x0, y0, w, h, val, win, range, o = {}) {
    // barra con finestra ammessa e indicatore
    const [lo, hi] = range;
    const X = v => x0 + (Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo) * w;
    this.rect(x0, y0, w, h, '#151a20', 6);
    this.rect(X(win.min), y0, X(win.max) - X(win.min), h, 'rgba(60,207,110,0.35)', 4);
    if (win.ideal != null) { const xi = X(win.ideal); this.rect(xi - 1, y0, 2, h, 'rgba(60,207,110,0.9)', 0); }
    if (val != null && isFinite(val)) {
      const ok = val >= win.min && val <= win.max;
      const near = val >= win.min - (win.max - win.min) * 0.3 && val <= win.max + (win.max - win.min) * 0.3;
      const col = ok ? C.ok : near ? C.warn : C.bad;
      const xv = X(val);
      this.rect(xv - 6, y0 - 6, 12, h + 12, col, 4);
      return col;
    }
    return C.dim;
  }

  hitButton(uv) {
    const px = uv.x * this.w, py = (1 - uv.y) * this.h;
    for (let i = this.buttons.length - 1; i >= 0; i--) {
      const b = this.buttons[i];
      if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) return b;
    }
    return null;
  }
}

// ---------------------------------------------------------------------
export class UIManager {
  constructor(scene) {
    this.panels = [];
    this.ray = new THREE.Raycaster();
    this.onClickSound = null;
  }
  add(p) { this.panels.push(p); return p; }

  meshes() { return this.panels.filter(p => p.visible && p.mesh.visible).map(p => p.mesh); }

  // restituisce { panel, button, point, distance } o null
  pick(origin, dir) {
    this.ray.set(origin, dir);
    this.ray.far = 6;
    const hits = this.ray.intersectObjects(this.meshes(), false);
    if (!hits.length) return null;
    const h = hits[0];
    const panel = h.object.userData.panel;
    return { panel, button: panel.hitButton(h.uv), point: h.point, distance: h.distance };
  }

  setHover(hits) {
    // hits: array di risultati pick (uno per puntatore)
    for (const p of this.panels) {
      const mine = hits.find(h => h && h.panel === p);
      const id = mine && mine.button && mine.button.enabled ? mine.button.id : null;
      if (p.hover !== id) { p.hover = id; p.redraw(); }
    }
  }

  click(hit) {
    if (!hit || !hit.button || !hit.button.enabled) return false;
    if (this.onClickSound) this.onClickSound();
    if (hit.button.onClick) hit.button.onClick();
    return true;
  }
}
