// =====================================================================
//  Simulatore VR di saldatura – IISS "G. Salvemini" Alessano
//  WebXR per Meta Quest 3 (stand-alone, Meta Quest Browser)
// =====================================================================
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PROCESSES, JOINTS, reference } from './processes.js';
import { buildEnvironment, TABLE_Z, DEFAULT_TABLE_Y } from './environment.js';
import { Coupon } from './coupon.js';
import { Tool } from './tools.js';
import { WeldJob } from './weldsim.js';
import { Effects } from './effects.js';
import { Helmet } from './helmet.js';
import { WeldAudio } from './audio.js';
import { Panel, UIManager } from './ui.js';
import * as PN from './panels.js';
import { evaluatePass } from './evaluation.js';

// ---------------------------------------------------------------------
//  Renderer, scena, camera
// ---------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1;
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
renderer.xr.setFoveation(1);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x202326);
const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.02, 40);
camera.position.set(0, 1.55, 0.05);
camera.lookAt(0, 0.95, -0.62);
scene.add(camera);

const pmrem = new THREE.PMREMGenerator(renderer);
const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
pmrem.dispose();

const env = buildEnvironment(scene, envMap);
const effects = new Effects(scene);
const helmet = new Helmet(camera);
const audio = new WeldAudio();
const ui = new UIManager(scene);
ui.onClickSound = () => audio.click();
window.__ui = ui; // debug

// ---------------------------------------------------------------------
//  Stato dell'applicazione (persistente dove utile)
// ---------------------------------------------------------------------
const LS = 'vrweld.v1';
const saved = JSON.parse(localStorage.getItem(LS) || '{}');
const app = {
  s: {
    state: 'home', procId: 'mma', jointId: 'bw', t: 8, mode: 'guided', showRef: true, isFinal: false,
    leftHanded: saved.leftHanded || false, toolPitch: saved.toolPitch || 0,
    tableY: saved.tableY || DEFAULT_TABLE_Y, shade: 10, dpi: {},
    params: Object.fromEntries(Object.keys(PROCESSES).map(k => [k, { ...PROCESSES[k].defaults }])),
  },
  history: JSON.parse(localStorage.getItem(LS + '.hist') || '[]'),
  helmet, job: null, coupon: null, live: null, result: null, resTab: 'sum', needSlag: false,
  hudOn: true, warning: '', lastPassLabel: '',
};
window.__app = app; // utile per il debug

function persist() {
  localStorage.setItem(LS, JSON.stringify({ leftHanded: app.s.leftHanded, toolPitch: app.s.toolPitch, tableY: app.s.tableY }));
}

// ---------------------------------------------------------------------
//  Pannelli
// ---------------------------------------------------------------------
const mainPanel = ui.add(new Panel('main', 1280, 900, 1.15));
mainPanel.mesh.position.set(0, 1.45, -1.2);
mainPanel.mesh.rotation.x = -0.08;
scene.add(mainPanel.mesh);

const sidePanel = ui.add(new Panel('side', 420, 900, 0.3));
sidePanel.mesh.position.set(-0.72, 1.12, -0.62);
sidePanel.mesh.rotation.set(-0.25, 0.75, 0, 'YXZ');
scene.add(sidePanel.mesh);
sidePanel.render = p => PN.renderSide(p, app);

const hudPanel = ui.add(new Panel('hud', 560, 330, 0.34));
hudPanel.mesh.rotation.set(-0.45, -0.18, 0, 'YXZ');
scene.add(hudPanel.mesh);
hudPanel.render = p => PN.renderHud(p, app);

function placeHud() { hudPanel.mesh.position.set(0.24, app.s.tableY + 0.26, TABLE_Z - 0.2); }

const RENDER = { home: PN.renderHome, info: PN.renderInfo, setup: PN.renderSetup, dpi: PN.renderDpi, results: PN.renderResults };

function refreshPanels() {
  const st = app.s.state;
  mainPanel.render = p => RENDER[st]?.(p, app);
  mainPanel.setVisible(st !== 'weld');
  sidePanel.setVisible(st === 'weld');
  hudPanel.setVisible(st === 'weld' && app.s.mode === 'guided' && app.hudOn);
  if (st === 'results') { mainPanel.mesh.position.set(0.15, 1.42, -1.25); mainPanel.mesh.rotation.y = -0.12; }
  else { mainPanel.mesh.position.set(0, 1.45, -1.2); mainPanel.mesh.rotation.y = 0; }
  mainPanel.redraw(); sidePanel.redraw(); hudPanel.redraw();
}

// ---------------------------------------------------------------------
//  Azioni (richiamate dai pannelli)
// ---------------------------------------------------------------------
Object.assign(app, {
  go(state) { app.s.state = state; refreshPanels(); updateToolsVisibility(); },
  params() { return app.s.params[app.s.procId]; },
  passesDone() { return app.job ? app.job.passes.filter(p => p.done).length : 0; },
  refPass() { const n = app.passesDone(); return n === 0 ? 0 : (app.s.isFinal ? 2 : 1); },
  passLabel(n = app.passesDone()) {
    const J = JOINTS.find(j => j.id === app.s.jointId);
    if (n === 0) return (J.id !== 'bw' && app.s.isFinal) ? 'Passata unica' : J.passes[0];
    return app.s.isFinal ? J.passes[2].replace(' / unica', '') : J.passes[1];
  },
  defaultFinal() {
    const n = app.passesDone();
    app.s.isFinal = app.s.jointId === 'bw' ? n >= 2 : n === 0 ? true : true;
  },
  chooseProcess(id) {
    if (app.s.procId !== id) { app.s.procId = id; }
    app.s.dpi = {};
    if (app.job && app.job.passes.length && app.job.passes[0].procId !== id) app.newCoupon(false);
    app.defaultFinal();
    app.go('setup');
  },
  setHand(l) { app.s.leftHanded = l; persist(); attachTools(); mainPanel.redraw(); },
  clearHistory() { app.history = []; localStorage.removeItem(LS + '.hist'); mainPanel.redraw(); },
  set(key, val) {
    app.s[key] = val;
    if (key === 'jointId' || key === 't') { app.newCoupon(false); app.defaultFinal(); }
    if (key === 'mode' && val === 'exam') app.s.showRef = false;
    refreshPanels();
  },
  stepParam(key, dir, live = false) {
    const def = PROCESSES[app.s.procId].params.find(d => d.key === key);
    const prm = app.params();
    if (def.type === 'num') {
      prm[key] = Math.round(Math.min(def.max, Math.max(def.min, prm[key] + dir * def.step)) / def.step) * def.step;
      prm[key] = +prm[key].toFixed(3);
    } else {
      const k = def.options.findIndex(o => o.v === prm[key]);
      prm[key] = def.options[(k + dir + def.options.length) % def.options.length].v;
    }
    if (live && app.job?.cur) app.job.cur.params[key] = prm[key];
    mainPanel.redraw(); sidePanel.redraw();
  },
  toggleDpi(k) { app.s.dpi[k] = !app.s.dpi[k]; mainPanel.redraw(); },
  newCoupon(goSetup) {
    if (app.coupon) { env.work.remove(app.coupon.group); app.job?.dispose(); app.coupon.dispose(); }
    app.coupon = null; app.job = null; app.result = null;
    ensureCoupon();
    app.defaultFinal();
    if (goSetup) app.go('setup'); else refreshPanels();
  },
  startWelding() {
    audio.init();
    ensureCoupon();
    const s = app.s;
    const items = PN.dpiItems(s.procId);
    app.dpiOk = items.every(([k]) => s.dpi[k]);
    const prm = { ...app.params() };
    const n = app.passesDone();
    app.coupon.setFlipped(false);
    const P = app.job.startPass(s.procId, prm, app.refPass());
    P.label = app.passLabel(n);
    P.isFinal = s.isFinal;
    const R = P.R;
    app.shadeBest = R.dinFor(prm);
    app.shadeRes = s.shade < app.shadeBest - 1 ? 'light' : s.shade > app.shadeBest + 1 ? 'dark' : 'ok';
    helmet.setGoggles(s.procId === 'oaw');
    helmet.setDown(false);
    attachTools();
    toolR.setPitch(s.toolPitch);
    if (s.procId === 'mma') toolR.setElectrode(prm.diam, 350);
    if (PROCESSES[s.procId].rod) rodTool.setRod(prm.rdiam, 450);
    app.hudOn = true;
    app.live = null;
    app.go('weld');
  },
  endPass() {
    if (!app.job?.cur) return;
    const P = app.job.endPass();
    app.lastPassLabel = P.label;
    const r = evaluatePass(P, app.job, { isFinal: P.isFinal, dpiOk: app.dpiOk, shade: app.s.shade, shadeBest: app.shadeBest, shadeRes: app.shadeRes });
    app.result = r; app.resP = P; app.resTab = 'sum';
    app.needSlag = !!P.slag;
    if (!app.needSlag) app.job.applyDefectVisuals(P, r.flags);
    effects.clearSparks();
    // storico
    const d = new Date();
    app.history.push({
      date: d.toLocaleDateString('it-IT') + ' ' + d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }),
      proc: PROCESSES[P.procId].short.split(' ')[0], joint: app.s.jointId.toUpperCase() + ' ' + app.s.t, pass: P.label, score: r.score, level: r.level,
    });
    if (app.history.length > 60) app.history.shift();
    localStorage.setItem(LS + '.hist', JSON.stringify(app.history));
    helmet.setDown(false);
    app.defaultFinal();
    app.go('results');
  },
  removeSlag() {
    audio.chip();
    app.job.removeSlag(app.resP);
    app.job.applyDefectVisuals(app.resP, app.result.flags);
    app.needSlag = false;
    mainPanel.redraw();
  },
  nextPass() { app.coupon.setFlipped(false); app.defaultFinal(); app.go('setup'); },
  flip() { app.coupon.setFlipped(!app.coupon.flipped); mainPanel.redraw(); },
  abortPass() {
    if (app.job?.cur) {
      const P = app.job.cur;
      app.job.endPass();
      // passata annullata: rimuovila dallo storico del saggio
      app.job.passes = app.job.passes.filter(p => p !== P);
      for (let i = 0; i < app.job.N; i++) app.job.fill[i] -= P.area[i];
      app.coupon.content.remove(P.bead.mesh); P.bead.dispose();
    }
    app.go('home');
  },
  toggleHelmet() { helmet.toggle(); sidePanel.redraw(); },
  toggleHud() { app.hudOn = !app.hudOn; refreshPanels(); },
  newElectrode() { if (app.job?.st) { app.job.st.eLen = 350; app.job.st.mmaState = 'idle'; toolR.setElectrode(app.params().diam, 350); } },
  newRod() { if (app.job?.st) { app.job.st.rodLen = 450; rodTool.setRod(app.params().rdiam, 450); } },
  regrind() { if (app.job?.st) { app.job.st.contaminated = false; toolR.setContaminated(false); sidePanel.redraw(); } },
  relight() {
    if (!app.job?.st) return;
    app.job.st.flameLit = true; audio.ignite();
    if (!helmet.isDown) app.job.setMsg('Indossa gli occhiali prima di accendere il cannello!', 3);
    sidePanel.redraw();
  },
  moveTable(d) { app.s.tableY = Math.min(1.2, Math.max(0.6, app.s.tableY + d)); env.setTableHeight(app.s.tableY); effects.floorY = app.s.tableY; placeHud(); persist(); sidePanel.redraw(); },
  pitch(d) { app.s.toolPitch = Math.max(-40, Math.min(40, app.s.toolPitch + d)); toolR.setPitch(app.s.toolPitch); persist(); sidePanel.redraw(); },
});

function ensureCoupon() {
  if (app.coupon && app.coupon.jointId === app.s.jointId && app.coupon.t === app.s.t) return;
  if (app.coupon) { env.work.remove(app.coupon.group); app.job?.dispose(); app.coupon.dispose(); }
  app.coupon = new Coupon(app.s.jointId, app.s.t, env.mats);
  // il gruppo "work" ha origine sul piano del banco (y = tableY)
  app.coupon.group.position.set(-app.coupon.L * 0.0005, -app.coupon.bottomOffset, TABLE_Z + 0.14);
  env.work.add(app.coupon.group);
  app.job = new WeldJob(app.coupon, envMap);
}

// ---------------------------------------------------------------------
//  Utensili e controller
// ---------------------------------------------------------------------
const tools = {};
for (const k of ['mma', 'mag', 'tig', 'oaw']) tools[k] = new Tool(k, envMap);
const rodTool = new Tool('rodHolder', envMap);
let toolR = tools.mma;

const ctrls = [0, 1].map(i => {
  const ray = renderer.xr.getController(i);
  const grip = renderer.xr.getControllerGrip(i);
  scene.add(ray, grip);
  const c = { i, ray, grip, src: null, hand: null, prev: [], line: null, dot: null };
  ray.addEventListener('connected', e => { c.src = e.data; c.hand = e.data.handedness; attachTools(); });
  ray.addEventListener('disconnected', () => { c.src = null; c.hand = null; });
  const lg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]);
  c.line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.8 }));
  c.line.visible = false;
  ray.add(c.line);
  c.dot = new THREE.Mesh(new THREE.SphereGeometry(0.006, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffc080 }));
  c.dot.visible = false;
  scene.add(c.dot);
  ray.addEventListener('selectstart', () => onSelect(c));
  return c;
});

function toolHandName() { return app.s.leftHanded ? 'left' : 'right'; }
function ctrlFor(hand) { return ctrls.find(c => c.hand === hand); }

function attachTools() {
  toolR = tools[app.s.procId] || tools.mma;
  for (const t of [...Object.values(tools), rodTool]) t.group.parent?.remove(t.group);
  if (renderer.xr.isPresenting) {
    const th = ctrlFor(toolHandName()), oh = ctrlFor(app.s.leftHanded ? 'right' : 'left');
    if (th) { th.grip.add(toolR.group); toolR.group.position.set(0, 0, 0); toolR.group.quaternion.identity(); }
    if (oh) { oh.grip.add(rodTool.group); rodTool.group.position.set(0, 0, 0); rodTool.group.quaternion.identity(); }
  } else {
    scene.add(toolR.group, rodTool.group);
  }
  updateToolsVisibility();
}

function updateToolsVisibility() {
  toolR = tools[app.s.procId] || tools.mma;
  const weld = app.s.state === 'weld';
  for (const t of Object.values(tools)) t.group.visible = weld && t === toolR;
  rodTool.group.visible = weld || renderer.xr.isPresenting;
  rodTool.showRod(weld && PROCESSES[app.s.procId].rod);
  if (!renderer.xr.isPresenting && !(weld && PROCESSES[app.s.procId].rod)) rodTool.group.visible = false;
}

function onSelect(c) {
  const hit = c.lastHit;
  if (hit && ui.click(hit)) { c.consumed = true; return; }
}

function haptic(c, intensity, ms) {
  const gp = c?.src?.gamepad;
  if (!gp) return;
  try {
    if (gp.hapticActuators && gp.hapticActuators[0]) gp.hapticActuators[0].pulse(intensity, ms);
    else if (gp.vibrationActuator) gp.vibrationActuator.playEffect('dual-rumble', { duration: ms, strongMagnitude: intensity, weakMagnitude: intensity });
  } catch (e) { /* non supportato */ }
}

// ---------------------------------------------------------------------
//  Modalità desktop (anteprima su PC): mouse e tastiera
// ---------------------------------------------------------------------
const desk = { mouse: new THREE.Vector2(0, -0.3), down: false, keys: {}, dist: null, travel: null, work: 0, strikeT: 0 };
const raycaster = new THREE.Raycaster();
renderer.domElement.addEventListener('pointermove', e => {
  desk.mouse.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
});
renderer.domElement.addEventListener('pointerdown', e => {
  audio.init();
  if (desk.hit && ui.click(desk.hit)) return;
  if (e.button === 0) { desk.down = true; desk.strikeT = 0.25; }
});
window.addEventListener('pointerup', () => { desk.down = false; });
window.addEventListener('wheel', e => {
  if (app.s.state !== 'weld' || !app.job?.cur) return;
  const T = app.job.cur.tech;
  desk.dist = Math.max(0, Math.min(40, (desk.dist ?? T.dist.ideal) + (e.deltaY > 0 ? 0.5 : -0.5)));
}, { passive: true });
window.addEventListener('keydown', e => {
  desk.keys[e.code] = true;
  if (e.code === 'KeyH') app.toggleHelmet();
  if (e.code === 'Space') { desk.down = true; desk.strikeT = 0.25; e.preventDefault(); }
});
window.addEventListener('keyup', e => { desk.keys[e.code] = false; if (e.code === 'Space') desk.down = false; });

const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();

function desktopPose(dt) {
  const job = app.job, P = job.cur, T = P.tech, c = app.coupon.content;
  if (desk.dist == null) desk.dist = T.dist.ideal;
  if (desk.travel == null) desk.travel = T.travel.ideal;
  if (desk.keys.KeyQ) desk.travel -= 40 * dt;
  if (desk.keys.KeyE) desk.travel += 40 * dt;
  if (desk.keys.KeyZ) desk.work -= 30 * dt;
  if (desk.keys.KeyC) desk.work += 30 * dt;
  desk.travel = Math.max(-70, Math.min(70, desk.travel));
  desk.work = Math.max(-45, Math.min(45, desk.work));
  // punto sul giunto sotto il mouse
  c.updateMatrixWorld();
  const origin = c.localToWorld(_v1.set(0, 0, 0));
  raycaster.setFromCamera(desk.mouse, camera);
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -origin.y);
  const pw = raycaster.ray.intersectPlane(plane, _v2) || origin.clone();
  const pl = c.worldToLocal(pw.clone());
  const x = Math.max(-15, Math.min(job.L + 15, pl.x)), z = Math.max(-25, Math.min(25, pl.z));
  const i = Math.max(0, Math.min(job.N - 1, Math.round(x)));
  const G = job.G;
  const plateY = G.type === 'bw' ? (Math.abs(z) > G.W(G.t) / 2 ? G.t : 0) : Math.abs(z);
  const top = Math.max(job._topAt(i), plateY);
  const dir = job.st.dirSign || 1;
  const tr = THREE.MathUtils.degToRad(desk.travel), wk = THREE.MathUtils.degToRad(desk.work);
  const a = new THREE.Vector3(Math.tan(tr) * dir, -1, Math.tan(wk)).normalize();
  let d = desk.dist;
  if (app.s.procId === 'mma') {
    if (desk.down && job.st.mmaState === 'idle') d = 0.3;          // innesco per sfregamento
    if (job.st.mmaState === 'contact') d = Math.max(desk.dist, 1);
    if (job.st.mmaState === 'stuck') d = 12;                        // strappo
  }
  if (app.s.procId === 'oaw') d += job.coneLen;
  const surf = new THREE.Vector3(x, top, z);
  const tipL = surf.clone().addScaledVector(a, -d);
  const tipW = c.localToWorld(tipL.clone());
  const axW = a.clone().transformDirection(c.matrixWorld);
  toolR.poseFromTip(tipW, axW);
  // bacchetta: F = nel bagno
  if (PROCESSES[app.s.procId].rod) {
    const rodIn = desk.keys.KeyF;
    const rt = surf.clone().add(new THREE.Vector3(dir * 3, rodIn ? 0.6 : 9, 0));
    const ra = new THREE.Vector3(-dir * 0.9, -0.4, 0.15).normalize();
    rodTool.poseFromTip(c.localToWorld(rt), ra.transformDirection(c.matrixWorld));
  }
}

// ---------------------------------------------------------------------
//  Ciclo principale
// ---------------------------------------------------------------------
// camera di anteprima su PC: inquadra il menu o il pezzo
const camPos = new THREE.Vector3(0, 1.5, 0.35), camLook = new THREE.Vector3(0, 1.35, -1.2);
function desktopCamera(dt) {
  const weld = app.s.state === 'weld', res = app.s.state === 'results';
  const ty = app.s.tableY;
  const p = weld ? _v1.set(0, ty + 0.38, TABLE_Z + 0.42) : res ? _v1.set(0.05, 1.45, 0.25) : _v1.set(0, 1.45, 0.25);
  const l = weld ? _v2.set(0, ty + 0.02, TABLE_Z + 0.1) : res ? _v2.set(0.05, 1.25, -1.2) : _v2.set(0, 1.42, -1.2);
  if (app.debugCam) { p.fromArray(app.debugCam[0]); l.fromArray(app.debugCam[1]); }
  const k = app.debugCam ? 1 : Math.min(1, dt * 4);
  camPos.lerp(p, k); camLook.lerp(l, k);
  camera.position.copy(camPos); camera.lookAt(camLook);
}

const timer = new THREE.Timer();
let hudT = 0, exposure = 1;

function pollButtons() {
  for (const c of ctrls) {
    const gp = c.src?.gamepad;
    if (!gp) continue;
    const b = gp.buttons.map(x => x.pressed);
    const edge = k => b[k] && !c.prev[k];
    if (edge(4)) app.toggleHelmet();
    if (edge(5) && app.s.state === 'weld' && app.s.mode === 'guided') app.toggleHud();
    if (!b[0]) c.consumed = false;
    c.trigger = b[0] && !c.consumed;
    c.prev = b;
  }
}

function updatePointers() {
  const hits = [];
  const xr = renderer.xr.isPresenting;
  if (xr) {
    for (const c of ctrls) {
      c.lastHit = null; c.line.visible = false; c.dot.visible = false;
      if (!c.src) continue;
      // durante la saldatura il raggio è attivo solo sull'altra mano
      const isToolHand = c.hand === toolHandName();
      if (app.s.state === 'weld' && isToolHand) continue;
      c.ray.updateMatrixWorld();
      const o = _v1.setFromMatrixPosition(c.ray.matrixWorld);
      const d = _v2.set(0, 0, -1).transformDirection(c.ray.matrixWorld);
      const h = ui.pick(o, d);
      c.lastHit = h;
      if (h) {
        c.line.visible = true; c.line.scale.z = h.distance;
        c.dot.visible = true; c.dot.position.copy(h.point);
        hits.push(h);
      } else if (app.s.state !== 'weld') { c.line.visible = true; c.line.scale.z = 1.5; }
    }
  } else {
    raycaster.setFromCamera(desk.mouse, camera);
    desk.hit = ui.pick(raycaster.ray.origin, raycaster.ray.direction);
    if (desk.hit) hits.push(desk.hit);
    renderer.domElement.style.cursor = desk.hit?.button ? 'pointer' : 'default';
  }
  ui.setHover(hits);
}

function loop(time) {
  timer.update(time);
  const dt = Math.min(0.05, timer.getDelta());
  const xr = renderer.xr.isPresenting;
  pollButtons();
  if (!xr) desktopCamera(dt);
  updatePointers();
  helmet.update(dt);

  let arcOn = false, flameOn = false;
  if (app.s.state === 'weld' && app.job?.cur) {
    const proc = app.s.procId, prm = app.job.cur.params;
    const th = ctrlFor(toolHandName());
    if (!xr) desktopPose(dt);
    toolR.group.updateWorldMatrix(true, true);
    rodTool.group.updateWorldMatrix(true, true);
    const tipW = toolR.tipWorld(new THREE.Vector3());
    const axisW = toolR.axisWorld(new THREE.Vector3());
    const trigger = xr ? !!th?.trigger : desk.down;
    const rodTipW = PROCESSES[proc].rod ? rodTool.tipWorld(new THREE.Vector3()) : null;
    const out = app.job.update(dt, { tipW, axisW, trigger, rodTipW });
    app.live = out;
    arcOn = out.arcOn && proc !== 'oaw';
    flameOn = proc === 'oaw' && out.flameLit;
    if (proc === 'mma') { toolR.setElectrode(prm.diam, out.eLen); toolR.setHot(out.arcOn || out.mmaState === 'stuck'); }
    if (proc === 'tig') toolR.setContaminated(out.contaminated);
    if (PROCESSES[proc].rod && out.rodLen != null) { if (Math.abs(rodTool.rLen - out.rodLen) > 0.5) rodTool.setRod(prm.rdiam, out.rodLen); rodTool.setRodHot(out.rodHot); }
    // sicurezza: arco/fiamma senza protezione
    app.warning = '';
    if ((arcOn || flameOn) && !helmet.isDown) {
      app.job.cur.events.noHelmet += dt;
      app.warning = proc === 'oaw' ? 'INDOSSA GLI OCCHIALI (A)!' : 'ABBASSA LA MASCHERA (A)!';
    }
    // effetti
    const ph = out.ph || {};
    const flameTip = flameOn ? toolR.tipWorld(new THREE.Vector3()) : null;
    effects.update(dt, {
      mode: proc, arcOn, pos: out.arcPosW, axis: axisW, tipPos: tipW, intensity: ph.Iarc || 100, stab: ph.stab,
      spatter: (out.arcOn || (flameOn && out.heatOn)) ? (ph.spatter || 0) * (proc === 'tig' ? 0 : 1) + (proc === 'oaw' ? 0 : 3) : 0,
      arcLen: (out.dist || 2) * 0.001,
      flameOn, flameTip, flameDir: axisW, coneLen: (app.job.coneLen || 6) * 0.001, ratio: prm.ratio, flameDist: out.dist != null ? (out.dist + (app.job.coneLen || 0)) * 0.001 : null,
    });
    audio.update({ mode: proc, arcOn: out.arcOn, flameOn, instab: 1 - (ph.stab ?? 1), transfer: ph.transfer, ratio: prm.ratio, gasFlow: out.arcOn });
    for (const e of out.events) {
      if (e === 'stick') audio.stick();
      if (e === 'backfire') { audio.pop(); effects.clearSparks(); }
      if (e === 'touch') audio.stick();
    }
    if (xr && th) {
      if (out.haptic) haptic(th, out.haptic, 120);
      else if (out.arcOn) haptic(th, 0.08 + 0.25 * (1 - (ph.stab ?? 1)) + Math.random() * 0.06, 40);
    }
    hudT -= dt;
    if (hudT <= 0 && hudPanel.visible) { hudT = 0.1; hudPanel.redraw(); }
    if (out.events.length) sidePanel.redraw();
  } else {
    effects.update(dt, { arcOn: false, flameOn: false, spatter: 0, pos: _v3 });
    audio.update({ arcOn: false, flameOn: false });
    // raffreddamento del pezzo dopo la passata
    if (app.job && !app.job.cur) {
      app.job.thermal.step(dt, null);
      for (const p of app.job.passes) p.bead.updateHeat(app.job.thermal);
      app.job._updateGlowStrip();
    }
  }

  // esposizione: maschera / filtro DIN
  let target = 1;
  const best = app.shadeBest || 11, shade = app.s.shade;
  if (helmet.k > 0.5) {
    if (app.s.procId === 'oaw' && app.s.state === 'weld') target = 0.6 * Math.pow(1.45, best - shade);
    else if (arcOn) target = 0.07 * Math.pow(1.45, best - shade);
    else target = 0.5; // filtro auto-oscurante a riposo (DIN 3–4)
  }
  helmet.setDark(arcOn && helmet.k > 0.5);
  const sp = target < exposure ? 40 : 8; // l'oscuramento è quasi istantaneo
  exposure += (target - exposure) * Math.min(1, dt * sp);
  renderer.toneMappingExposure = exposure;

  renderer.render(scene, camera);
}

// ---------------------------------------------------------------------
//  Avvio della sessione VR
// ---------------------------------------------------------------------
const vrBtn = document.getElementById('vr');
const msg = document.getElementById('msg');
async function setupVR() {
  if (!navigator.xr) { msg.textContent = 'WebXR non disponibile in questo browser: modalità anteprima su PC.'; vrBtn.disabled = true; return; }
  const ok = await navigator.xr.isSessionSupported('immersive-vr').catch(() => false);
  if (!ok) { msg.textContent = 'Visore VR non rilevato: modalità anteprima su PC (mouse e tastiera).'; vrBtn.disabled = true; return; }
  msg.textContent = 'Visore pronto.';
  vrBtn.onclick = async () => {
    audio.init();
    try {
      const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor'] });
      await renderer.xr.setSession(session);
      if (session.updateTargetFrameRate && session.supportedFrameRates?.includes(72)) session.updateTargetFrameRate(72).catch(() => {});
      document.body.classList.add('in-vr');
      session.addEventListener('end', () => { document.body.classList.remove('in-vr'); attachTools(); });
      attachTools();
    } catch (e) { msg.textContent = 'Impossibile avviare la sessione VR: ' + e.message; }
  };
}
setupVR();

window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

env.setTableHeight(app.s.tableY);
effects.floorY = app.s.tableY;
placeHud();
ensureCoupon();
attachTools();
refreshPanels();
renderer.setAnimationLoop(loop);
document.getElementById('loading')?.remove();
