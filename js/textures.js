// =====================================================================
//  Texture procedurali (canvas) – nessun file esterno da scaricare
// =====================================================================
import * as THREE from 'three';

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function tex(c, repeat = 1, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function noise(ctx, w, h, r, n, alpha, colors) {
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = colors[Math.floor(r() * colors.length)];
    ctx.globalAlpha = alpha * r();
    const s = 1 + r() * 3;
    ctx.fillRect(r() * w, r() * h, s, s);
  }
  ctx.globalAlpha = 1;
}

export function concreteTexture() {
  const c = canvas(512, 512), x = c.getContext('2d'), r = rng(7);
  x.fillStyle = '#8c8a86'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 40; i++) {
    const g = x.createRadialGradient(r() * 512, r() * 512, 0, r() * 512, r() * 512, 60 + r() * 120);
    g.addColorStop(0, `rgba(${r() > 0.5 ? '60,58,55' : '170,168,160'},0.18)`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 512, 512);
  }
  noise(x, 512, 512, r, 9000, 0.35, ['#5e5c58', '#a9a6a0', '#777470']);
  // giunti di dilatazione
  x.strokeStyle = 'rgba(40,40,40,0.55)'; x.lineWidth = 3;
  x.beginPath(); x.moveTo(0, 1); x.lineTo(512, 1); x.moveTo(1, 0); x.lineTo(1, 512); x.stroke();
  return tex(c, 4);
}

export function steelTexture(seed = 3, base = '#3d4248') {
  const c = canvas(256, 256), x = c.getContext('2d'), r = rng(seed);
  x.fillStyle = base; x.fillRect(0, 0, 256, 256);
  // calamina (scaglia di laminazione) a chiazze morbide
  for (let i = 0; i < 26; i++) {
    const cx = r() * 256, cy = r() * 256, rad = 20 + r() * 50;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
    g.addColorStop(0, r() > 0.5 ? 'rgba(28,32,42,0.35)' : 'rgba(95,88,80,0.22)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  }
  noise(x, 256, 256, r, 4000, 0.2, ['#2f3338', '#565c63', '#4a423b']);
  return tex(c, 1);
}

export function groundSteelTexture() {
  const c = canvas(256, 64), x = c.getContext('2d'), r = rng(11);
  x.fillStyle = '#a7adb3'; x.fillRect(0, 0, 256, 64);
  for (let i = 0; i < 400; i++) {
    x.strokeStyle = `rgba(${r() > 0.5 ? '230,235,240' : '110,115,120'},${0.2 * r()})`;
    x.beginPath(); const y = r() * 64; x.moveTo(0, y); x.lineTo(256, y + (r() - 0.5) * 4); x.stroke();
  }
  return tex(c, 1);
}

export function tableTopTexture() {
  const c = canvas(512, 512), x = c.getContext('2d'), r = rng(5);
  x.fillStyle = '#3c4146'; x.fillRect(0, 0, 512, 512);
  noise(x, 512, 512, r, 6000, 0.3, ['#2a2e33', '#5a6066', '#4a3b30']);
  // fori del banco di saldatura (sistema a fori Ø28 su griglia)
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
    const cx = 43 + i * 85, cy = 43 + j * 85;
    const g = x.createRadialGradient(cx, cy, 6, cx, cy, 16);
    g.addColorStop(0, '#08090a'); g.addColorStop(0.75, '#141618'); g.addColorStop(1, 'rgba(90,96,102,0.9)');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, 15, 0, Math.PI * 2); x.fill();
  }
  // spruzzi di saldatura vecchi
  for (let i = 0; i < 300; i++) {
    x.fillStyle = r() > 0.5 ? '#6b6f73' : '#22252a';
    x.beginPath(); x.arc(r() * 512, r() * 512, 0.8 + r() * 1.8, 0, Math.PI * 2); x.fill();
  }
  return tex(c, 1);
}

export function wallTexture() {
  const c = canvas(512, 512), x = c.getContext('2d'), r = rng(9);
  // parte bassa verde industriale, alta bianca
  x.fillStyle = '#d9d8d2'; x.fillRect(0, 0, 512, 512);
  x.fillStyle = '#4c6b5a'; x.fillRect(0, 300, 512, 212);
  x.fillStyle = '#e0b000'; x.fillRect(0, 294, 512, 8);
  noise(x, 512, 512, r, 5000, 0.12, ['#888', '#fff', '#333']);
  // blocchi di cemento
  x.strokeStyle = 'rgba(0,0,0,0.12)'; x.lineWidth = 2;
  for (let row = 0; row < 8; row++) {
    const y = row * 64;
    x.beginPath(); x.moveTo(0, y); x.lineTo(512, y); x.stroke();
    for (let k = 0; k < 4; k++) {
      const xx = k * 128 + (row % 2) * 64;
      x.beginPath(); x.moveTo(xx, y); x.lineTo(xx, y + 64); x.stroke();
    }
  }
  return tex(c, 1);
}

export function curtainTexture() {
  const c = canvas(256, 256), x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 256, 0);
  for (let i = 0; i <= 8; i++) {
    g.addColorStop(i / 8, i % 2 ? '#a3260d' : '#c63a16');
  }
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  // strisce sovrapposte delle tende in PVC
  for (let i = 0; i < 8; i++) {
    x.fillStyle = 'rgba(255,140,90,0.18)'; x.fillRect(i * 32, 0, 3, 256);
    x.fillStyle = 'rgba(40,0,0,0.25)'; x.fillRect(i * 32 + 29, 0, 3, 256);
  }
  return tex(c, 1);
}

export function glowTexture(inner = 'rgba(255,255,255,1)', mid = 'rgba(255,240,200,0.5)') {
  const c = canvas(128, 128), x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, inner); g.addColorStop(0.18, mid); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function smokeTexture() {
  const c = canvas(128, 128), x = c.getContext('2d'), r = rng(21);
  for (let i = 0; i < 18; i++) {
    const cx = 40 + r() * 48, cy = 40 + r() * 48, rad = 18 + r() * 26;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
    g.addColorStop(0, 'rgba(200,200,200,0.25)'); g.addColorStop(1, 'rgba(200,200,200,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Cartelli di sicurezza (UNI EN ISO 7010) – disegnati a mano
export function signTexture(kind) {
  const c = canvas(256, 340), x = c.getContext('2d');
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, 256, 340);
  x.strokeStyle = '#ccc'; x.lineWidth = 4; x.strokeRect(2, 2, 252, 336);
  const cx = 128, cy = 120;
  if (kind === 'warn') {
    x.fillStyle = '#f5c400'; x.strokeStyle = '#111'; x.lineWidth = 10;
    x.beginPath(); x.moveTo(cx, 25); x.lineTo(232, 205); x.lineTo(24, 205); x.closePath(); x.fill(); x.stroke();
    x.fillStyle = '#111'; x.font = 'bold 110px sans-serif'; x.textAlign = 'center'; x.fillText('!', cx, 190);
  } else {
    x.fillStyle = kind === 'fire' ? '#c4141b' : '#1d5fb4';
    x.beginPath(); x.arc(cx, cy, 98, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#fff'; x.strokeStyle = '#fff'; x.lineWidth = 8;
    if (kind === 'mask') {
      x.beginPath(); x.ellipse(cx, cy - 6, 52, 64, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#1d5fb4'; x.fillRect(cx - 34, cy - 26, 68, 26);
    } else if (kind === 'gloves') {
      x.beginPath(); x.roundRect(cx - 40, cy - 50, 80, 110, 20); x.fill();
      x.beginPath(); x.roundRect(cx - 70, cy - 20, 34, 60, 14); x.fill();
    } else if (kind === 'fire') {
      x.beginPath(); x.moveTo(cx, cy - 60); x.quadraticCurveTo(cx + 60, cy, cx, cy + 60); x.quadraticCurveTo(cx - 60, cy, cx, cy - 60); x.fill();
    }
  }
  x.fillStyle = '#111'; x.font = 'bold 26px sans-serif'; x.textAlign = 'center';
  const label = { mask: ['OBBLIGO', 'MASCHERA'], gloves: ['OBBLIGO', 'GUANTI'], warn: ['ATTENZIONE', 'RADIAZIONI'], fire: ['ESTINTORE', ''] }[kind];
  x.fillText(label[0], cx, 270); x.fillText(label[1], cx, 305);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function machinePanelTexture(title, lines) {
  const c = canvas(256, 192), x = c.getContext('2d');
  x.fillStyle = '#20262c'; x.fillRect(0, 0, 256, 192);
  x.fillStyle = '#0b2a1a'; x.fillRect(20, 20, 140, 60);
  x.fillStyle = '#58ff9a'; x.font = 'bold 34px monospace'; x.fillText(lines[0] || '', 28, 64);
  x.fillStyle = '#e8e8e8'; x.font = 'bold 18px sans-serif'; x.fillText(title, 20, 112);
  x.fillStyle = '#9aa3ab'; x.font = '14px sans-serif'; x.fillText(lines[1] || '', 20, 136);
  for (let i = 0; i < 3; i++) {
    x.fillStyle = '#111'; x.beginPath(); x.arc(195 + (i % 2) * 30, 45 + i * 40, 13, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#d33'; x.fillRect(193 + (i % 2) * 30, 33 + i * 40, 4, 10);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
