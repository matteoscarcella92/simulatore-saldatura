// =====================================================================
//  Contenuto dei pannelli. Ogni funzione disegna su un Panel e registra
//  i pulsanti con le azioni dell'app.
// =====================================================================
import { C } from './ui.js';
import { PROCESSES, PROCESS_LIST, JOINTS, THICKNESSES, MATERIAL, DIN_OPTIONS, reference, checkParams, flameType, magCurrent } from './processes.js';
import { LEVEL_TEXT } from './evaluation.js';

const fmt = (v, d = 1) => (v == null || !isFinite(v)) ? '–' : Number(v).toFixed(d).replace('.', ',');
const RES_COL = { ok: C.ok, warn: C.warn, bad: C.bad, crit: C.bad };
const RES_ICON = { ok: '✔', warn: '!', bad: '✖', crit: '⚠' };

function header(p, title, sub) {
  p.bg();
  p.rect(2, 2, p.w - 4, 86, '#1b2129', 28);
  p.rect(2, 60, p.w - 4, 28, '#1b2129', 0);
  p.text(title, 36, 56, { size: 38, bold: true });
  if (sub) p.text(sub, p.w - 36, 54, { size: 22, color: C.dim, align: 'right', max: p.w * 0.45 });
  p.rect(2, 88, p.w - 4, 4, C.accent, 0);
}

// ---------------------------------------------------------------------
export function renderHome(p, app) {
  header(p, 'Simulatore VR di saldatura', 'IISS "G. Salvemini" – Alessano');
  p.text('Scegli il processo di saldatura', 40, 140, { size: 28, semi: true });
  PROCESS_LIST.forEach((id, k) => {
    const pr = PROCESSES[id];
    const x = 40 + (k % 2) * 410, y = 165 + Math.floor(k / 2) * 190;
    const hov = p.hover === 'proc_' + id;
    p.rect(x, y, 390, 170, hov ? '#33414f' : C.panel, 16, hov ? '#fff' : C.line);
    p.rect(x, y, 10, 170, pr.color, 4);
    p.text(pr.short, x + 28, y + 46, { size: 30, bold: true });
    p.wrap(pr.name, x + 28, y + 80, 340, { size: 21, color: C.dim });
    p.wrap(pr.descr, x + 28, y + 112, 345, { size: 17, color: '#c4ccd4', maxLines: 2, lh: 21 });
    p.buttons.push({ id: 'proc_' + id, x, y, w: 390, h: 170, enabled: true, onClick: () => app.chooseProcess(id) });
  });
  // impostazioni rapide
  const y0 = 560;
  p.text('Mano che impugna la torcia', 40, y0, { size: 22, color: C.dim });
  p.button('hand_r', 40, y0 + 14, 180, 54, 'Destra', { selected: !app.s.leftHanded, onClick: () => app.setHand(false) });
  p.button('hand_l', 230, y0 + 14, 180, 54, 'Sinistra', { selected: app.s.leftHanded, onClick: () => app.setHand(true) });
  p.button('info', 450, y0 + 14, 360, 54, 'Istruzioni e comandi', { onClick: () => app.go('info') });
  p.text(`Materiale base: ${MATERIAL.name} – gruppo ${MATERIAL.group} – posizione PA`, 40, y0 + 120, { size: 20, color: C.dim });
  p.text('Valutazione simulata e indicativa: non sostituisce le prove della UNI EN ISO 9606-1.', 40, y0 + 150, { size: 18, color: '#7f8b97' });

  // storico
  const hx = 870;
  p.rect(hx, 120, p.w - hx - 36, p.h - 160, C.panel, 16, C.line);
  p.text('Ultime prove', hx + 24, 166, { size: 26, semi: true });
  const hist = app.history.slice(-9).reverse();
  if (!hist.length) p.text('Nessuna prova registrata', hx + 24, 210, { size: 20, color: C.dim });
  hist.forEach((h, k) => {
    const y = 200 + k * 64;
    const col = h.level === 'NC' ? C.bad : h.level === 'D' ? C.warn : C.ok;
    p.text(`${h.date}`, hx + 24, y + 18, { size: 16, color: C.dim });
    p.text(`${h.proc} · ${h.joint} · ${h.pass}`, hx + 24, y + 44, { size: 19, max: 260 });
    p.text(`${h.score}`, p.w - 120, y + 40, { size: 30, bold: true, align: 'right', color: col });
    p.text(h.level === 'NC' ? 'NC' : h.level, p.w - 64, y + 40, { size: 22, bold: true, align: 'center', color: col });
  });
  if (app.history.length) p.button('clrhist', hx + 24, p.h - 100, p.w - hx - 84, 46, 'Cancella storico', { size: 20, onClick: () => app.clearHistory() });
}

// ---------------------------------------------------------------------
export function renderInfo(p, app) {
  header(p, 'Istruzioni e comandi', 'Meta Quest 3 – WebXR');
  const L = [
    ['Controller della mano dominante', 'impugna la torcia/pinza. Grilletto = arco (MAG e TIG). Con l\'elettrodo rivestito l\'arco si innesca sfregando la punta sul giunto e rialzandola; il cannello ossiacetilenico è sempre acceso.'],
    ['Altra mano', 'tiene la bacchetta d\'apporto (TIG e ossiacetilenica) e punta il raggio sui pannelli: grilletto = clic.'],
    ['Pulsante A / X', 'abbassa o alza la maschera (gli occhiali per la saldatura a gas). Abbassala SEMPRE prima di innescare!'],
    ['Pulsante B / Y', 'mostra o nasconde l\'HUD dei parametri (solo modalità guidata).'],
    ['Pannello comandi a sinistra del banco', 'fine passata, cambio elettrodo/bacchetta, riaffilatura tungsteno, riaccensione cannello, altezza del banco e inclinazione dell\'impugnatura.'],
    ['Modalità guidata', 'HUD con distanza, inclinazioni, velocità e centratura in tempo reale; valori consigliati visibili in fase di impostazione.'],
    ['Modalità esame', 'nessun aiuto: come all\'esame per il patentino. La valutazione arriva solo a fine passata.'],
    ['Posizione', 'mettiti in piedi davanti al banco. Se il banco non è davanti a te, tieni premuto il tasto Meta per ricentrare la vista. Regola l\'altezza del banco dal pannello comandi.'],
    ['Su PC (anteprima)', 'mouse = posizione della torcia, clic o Spazio = arco, rotella = distanza, Q/E = inclinazione di avanzamento, Z/C = inclinazione laterale, F = bacchetta nel bagno, H = maschera.'],
  ];
  let y = 140;
  for (const [a, b] of L) {
    p.text(a, 40, y, { size: 23, bold: true, color: C.accent });
    y = p.wrap(b, 40, y + 30, p.w - 80, { size: 21, lh: 27 }) + 12;
  }
  p.button('back', p.w - 300, p.h - 86, 260, 58, 'Indietro', { onClick: () => app.go('home') });
}

// ---------------------------------------------------------------------
export function renderSetup(p, app) {
  const s = app.s, pr = PROCESSES[s.procId];
  const job = app.job;
  const nDone = app.passesDone();
  header(p, `${pr.short} – impostazione`, pr.name);
  const locked = nDone > 0;
  // riga giunto
  let y = 112;
  p.text('Giunto', 40, y + 36, { size: 22, color: C.dim });
  JOINTS.forEach((j, k) => p.button('j_' + j.id, 180 + k * 250, y, 240, 56, j.name, { size: 21, selected: s.jointId === j.id, enabled: !locked || s.jointId === j.id, onClick: () => app.set('jointId', j.id) }));
  p.text('Spessore', 960, y + 36, { size: 22, color: C.dim });
  THICKNESSES.forEach((t, k) => p.button('t_' + t, 1060 + k * 68, y, 62, 56, String(t), { size: 22, selected: s.t === t, enabled: !locked || s.t === t, onClick: () => app.set('t', t) }));
  y += 72;
  const J = JOINTS.find(j => j.id === s.jointId);
  const passLabel = app.passLabel();
  p.text('Passata', 40, y + 36, { size: 22, color: C.dim });
  p.rect(180, y, 330, 56, '#1b2129', 12, C.line);
  p.text(`n° ${nDone + 1} – ${passLabel}`, 196, y + 37, { size: 23, bold: true, max: 300 });
  p.button('final', 520, y, 300, 56, s.isFinal ? '☑ Passata finale' : '☐ Passata finale', { size: 21, selected: s.isFinal, onClick: () => app.set('isFinal', !s.isFinal) });
  p.button('newc', 830, y, 200, 56, 'Nuovo saggio', { size: 21, enabled: locked, onClick: () => app.newCoupon() });
  p.text(J.desig, 1046, y + 24, { size: 16, color: C.dim, max: 210 });
  p.text(`${s.t} mm`, 1046, y + 48, { size: 16, color: C.dim });
  y += 72;
  p.text('Modalità', 40, y + 36, { size: 22, color: C.dim });
  p.button('m_g', 180, y, 240, 56, 'Guidata', { selected: s.mode === 'guided', onClick: () => app.set('mode', 'guided') });
  p.button('m_e', 430, y, 240, 56, 'Esame', { selected: s.mode === 'exam', onClick: () => app.set('mode', 'exam') });
  const showRef = s.mode === 'guided' && s.showRef;
  p.button('ref', 690, y, 330, 56, showRef ? 'Nascondi valori consigliati' : 'Mostra valori consigliati', { size: 20, enabled: s.mode === 'guided', onClick: () => app.set('showRef', !s.showRef) });
  y += 80;
  p.rect(30, y, p.w - 60, 4, C.line, 0);
  y += 18;

  // parametri
  const prm = app.params();
  const R = reference(s.procId, s.jointId, s.t, app.refPass());
  const checks = checkParams(R, prm);
  p.text('Parametri della saldatrice', 40, y + 26, { size: 26, semi: true });
  if (showRef) p.text('Valore consigliato', 860, y + 26, { size: 20, color: C.dim });
  y += 44;
  pr.params.forEach((d, k) => {
    const yy = y + k * 66;
    const v = prm[d.key];
    p.text(d.label, 40, yy + 38, { size: 24 });
    let txt;
    if (d.type === 'num') txt = `${fmt(v, d.dec)} ${d.unit || ''}`;
    else txt = (d.options.find(o => o.v === v) || {}).l || String(v);
    p.button('dec_' + d.key, 360, yy, 64, 54, d.type === 'num' ? '−' : '◀', { size: 30, onClick: () => app.stepParam(d.key, -1) });
    p.rect(432, yy, 340, 54, '#11161c', 10, C.line);
    p.text(txt, 602, yy + 36, { size: 23, bold: true, align: 'center', max: 330 });
    p.button('inc_' + d.key, 780, yy, 64, 54, d.type === 'num' ? '+' : '▶', { size: 30, onClick: () => app.stepParam(d.key, +1) });
    if (showRef) {
      const c = checks.find(cc => cc.key === d.key);
      if (c) {
        p.text(RES_ICON[c.res], 872, yy + 38, { size: 26, bold: true, color: RES_COL[c.res] });
        p.text(c.ref, 906, yy + 37, { size: 19, color: C.dim, max: p.w - 950 });
      }
    }
  });
  y += pr.params.length * 66 + 6;
  // info sintetiche
  let info = '';
  if (s.procId === 'mag') { const I = magCurrent(prm.wfs, prm.wdiam); info = `Corrente stimata ≈ ${Math.round(I)} A – trasferimento ${I < 180 ? 'short-arc' : I < 220 ? 'globulare' : 'spray-arc'}`; }
  if (s.procId === 'oaw') info = `Fiamma ${flameType(prm.ratio)}${prm.pC2H2 > 1.5 ? ' – ⚠ ACETILENE OLTRE 1,5 bar!' : ''}`;
  if (info) p.text(info, 40, y + 24, { size: 21, color: prm.pC2H2 > 1.5 ? C.bad : C.accent2 });
  if (showRef && R.notes.length) p.text('Suggerimento: ' + R.notes[0], 40, y + 52, { size: 18, color: C.dim, max: p.w - 80 });
  p.button('back', 40, p.h - 84, 240, 60, 'Indietro', { onClick: () => app.go('home') });
  p.button('next', p.w - 340, p.h - 84, 300, 60, 'Avanti: DPI ▶', { color: '#7a3d0e', onClick: () => app.go('dpi') });
}

// ---------------------------------------------------------------------
export function dpiItems(procId) {
  const items = [
    ['mask', procId === 'oaw' ? 'Occhiali per saldatura a gas con filtro adeguato' : 'Maschera da saldatore con filtro adeguato (EN 175 / EN 169 / EN 379)'],
    ['gloves', 'Guanti da saldatore (EN 12477)'],
    ['clothes', 'Indumenti ignifughi (EN ISO 11611), grembiule e scarpe antinfortunistiche'],
    ['fume', 'Aspirazione fumi attiva e posizionata vicino all\'arco'],
    ['area', 'Area sgombra da materiali infiammabili, estintore a portata di mano'],
  ];
  if (procId === 'oaw') items.push(['valves', 'Valvole antiritorno di fiamma montate, tubi integri, bombole fissate']);
  else items.push(['ground', 'Morsetto di massa collegato vicino al giunto, cavi integri, bombola fissata']);
  return items;
}

export function renderDpi(p, app) {
  const s = app.s;
  header(p, 'Sicurezza – dispositivi di protezione', 'D.Lgs. 81/08');
  const items = dpiItems(s.procId);
  let y = 120;
  items.forEach(([k, label]) => {
    const on = !!s.dpi[k];
    p.button('dpi_' + k, 40, y, 70, 62, on ? '✔' : '', { size: 34, selected: on, selColor: C.ok, onClick: () => app.toggleDpi(k) });
    p.wrap(label, 130, y + 38, p.w - 200, { size: 24, maxLines: 2 });
    y += 80;
  });
  y += 10;
  const prm = app.params();
  const R = reference(s.procId, s.jointId, s.t, app.refPass());
  const best = R.dinFor(prm);
  p.text(`Grado del filtro (DIN, EN 169)`, 40, y + 34, { size: 24 });
  DIN_OPTIONS.forEach((d, k) => p.button('din_' + d, 420 + k * 80, y, 72, 56, String(d), { size: 24, selected: s.shade === d, onClick: () => app.set('shade', d) }));
  if (s.mode === 'guided' && s.showRef) p.text(`Consigliato per questi parametri: DIN ${best}`, 420, y + 92, { size: 20, color: C.dim });
  const all = items.every(([k]) => s.dpi[k]);
  p.button('back', 40, p.h - 84, 240, 60, 'Indietro', { onClick: () => app.go('setup') });
  p.button('start', p.w - 420, p.h - 84, 380, 60, all ? 'Inizia la saldatura ▶' : 'Inizia comunque (penalità)', { color: all ? '#1d6b3a' : '#6b4a1d', onClick: () => app.startWelding() });
}

// ---------------------------------------------------------------------
export function renderSide(p, app) {
  const s = app.s;
  p.bg(C.bg, 20);
  p.text('Comandi', 24, 46, { size: 30, bold: true });
  p.text(PROCESSES[s.procId].short + ' · ' + app.passLabel(), 24, 80, { size: 18, color: C.dim, max: p.w - 40 });
  let y = 100;
  const B = (id, label, fn, o = {}) => { p.button(id, 20, y, p.w - 40, 56, label, { size: 22, onClick: fn, ...o }); y += 64; };
  B('end', 'Fine passata ✔', () => app.endPass(), { color: '#1d6b3a' });
  B('helm', app.helmet.down ? 'Alza maschera (A)' : 'Abbassa maschera (A)', () => app.toggleHelmet());
  if (s.procId === 'mma') B('elec', 'Nuovo elettrodo', () => app.newElectrode());
  if (s.procId === 'tig') B('grind', 'Riaffila tungsteno', () => app.regrind(), { enabled: !!app.live?.contaminated });
  if (s.procId === 'tig' || s.procId === 'oaw') B('rod', 'Nuova bacchetta', () => app.newRod());
  if (s.procId === 'oaw') {
    B('ign', 'Riaccendi cannello', () => app.relight(), { enabled: !app.job?.st?.flameLit });
    const r = app.params().ratio;
    p.text(`Fiamma: ${flameType(r)} (${fmt(r, 2)})`, 24, y + 22, { size: 19, color: C.dim }); y += 34;
    p.button('rminus', 20, y, (p.w - 50) / 2, 50, '− O₂', { size: 22, onClick: () => app.stepParam('ratio', -1, true) });
    p.button('rplus', 30 + (p.w - 50) / 2, y, (p.w - 50) / 2, 50, '+ O₂', { size: 22, onClick: () => app.stepParam('ratio', +1, true) });
    y += 60;
  }
  const half = (p.w - 50) / 2;
  p.text('Altezza banco', 24, y + 22, { size: 19, color: C.dim }); y += 32;
  p.button('tup', 20, y, half, 48, '▲ +2 cm', { size: 20, onClick: () => app.moveTable(0.02) });
  p.button('tdn', 30 + half, y, half, 48, '▼ −2 cm', { size: 20, onClick: () => app.moveTable(-0.02) });
  y += 56;
  p.text(`Impugnatura (${s.toolPitch > 0 ? '+' : ''}${s.toolPitch}°)`, 24, y + 22, { size: 19, color: C.dim }); y += 32;
  p.button('pup', 20, y, half, 48, '↺ −5°', { size: 20, onClick: () => app.pitch(-5) });
  p.button('pdn', 30 + half, y, half, 48, '↻ +5°', { size: 20, onClick: () => app.pitch(5) });
  y += 60;
  if (s.mode === 'guided') { p.button('hud', 20, y, p.w - 40, 50, app.hudOn ? 'Nascondi HUD (B)' : 'Mostra HUD (B)', { size: 20, onClick: () => app.toggleHud() }); y += 58; }
  p.button('abort', 20, p.h - 70, p.w - 40, 52, 'Annulla e torna al menu', { size: 20, color: '#5a1f1f', onClick: () => app.abortPass() });
}

// ---------------------------------------------------------------------
export function renderHud(p, app) {
  const o = app.live, s = app.s;
  p.bg('rgba(10,14,18,0.82)', 18);
  if (!o || !app.job?.cur) return;
  const T = app.job.cur.tech;
  p.text(`${PROCESSES[s.procId].short} · ${app.passLabel()}`, 20, 34, { size: 20, bold: true, color: C.accent, max: 330 });
  const state = o.arcOn ? (s.procId === 'oaw' ? '' : 'ARCO ACCESO') : (s.procId === 'oaw' ? (o.flameLit ? 'FIAMMA ACCESA' : 'CANNELLO SPENTO') : (o.mmaState === 'stuck' ? 'INCOLLATO' : 'arco spento'));
  p.text(state, p.w - 20, 34, { size: 20, bold: true, align: 'right', color: o.arcOn || o.flameLit ? C.ok : C.dim });
  const rows = [
    [T.distLabel, o.dist, T.dist, [0, T.dist.max * 2.2], 'mm', 1],
    ['Inclinazione avanz.', o.dirKnown ? o.travel : null, T.travel, [T.travel.min - 30, T.travel.max + 30], '°', 0],
    ['Inclinazione lat.', o.work, { min: -T.work, ideal: 0, max: T.work }, [-35, 35], '°', 0],
    ['Velocità', (o.arcOn || o.heatOn) ? o.speed : null, T.speed, [0, T.speed.max * 2], 'mm/s', 1],
    ['Centratura', o.off, { min: -T.offTol, ideal: 0, max: T.offTol }, [-6, 6], 'mm', 1],
  ];
  rows.forEach(([lab, val, win, rng, unit, dec], k) => {
    const y = 56 + k * 40;
    p.text(lab, 20, y + 22, { size: 18, color: C.dim, max: 190 });
    const col = p.bar(215, y + 8, 300, 16, val, win, rng);
    p.text(val == null || Math.abs(val) > 500 ? '–' : `${fmt(val, dec)} ${unit}`, p.w - 20, y + 23, { size: 19, bold: true, align: 'right', color: col });
  });
  let y = 262;
  const bits = [];
  if (s.procId === 'mma') bits.push(`Elettrodo ${Math.max(0, Math.round(o.eLen))} mm`);
  if (o.rodLen != null) bits.push(`Bacchetta ${Math.max(0, Math.round(o.rodLen))} mm`);
  bits.push(`Bagno ${o.molten ? 'fuso' : '—'}`);
  bits.push(`Riempim. ${Math.round(Math.min(1.5, o.fillRatio || 0) * 100)}%`);
  p.text(bits.join('  ·  '), 20, y, { size: 17, color: C.dim, max: p.w - 40 });
  const msg = app.warning || o.msg;
  if (msg) {
    p.rect(12, y + 10, p.w - 24, 40, app.warning ? 'rgba(200,30,30,0.9)' : 'rgba(180,120,20,0.85)', 8);
    p.text(msg, p.w / 2, y + 37, { size: 19, bold: true, align: 'center', max: p.w - 40 });
  }
}

// ---------------------------------------------------------------------
function chart(p, x, y, w, h, cells, key, win, title, unit) {
  p.rect(x, y, w, h, '#11161c', 8, C.line);
  p.text(title, x + 10, y + 22, { size: 17, color: C.dim, max: w - 20 });
  const vals = cells.filter(c => c.visited && c[key] != null);
  const gx = x + 8, gy = y + 30, gw = w - 16, gh = h - 40;
  let lo = Math.min(win.min, ...vals.map(c => c[key])), hi = Math.max(win.max, ...vals.map(c => c[key]));
  const pad = (hi - lo) * 0.15 + 0.5; lo -= pad; hi += pad;
  const Y = v => gy + gh - (v - lo) / (hi - lo) * gh;
  const X = xx => gx + xx / 200 * gw;
  p.rect(gx, Y(win.max), gw, Y(win.min) - Y(win.max), 'rgba(60,207,110,0.18)', 0);
  const ctx = p.ctx;
  ctx.strokeStyle = C.accent2; ctx.lineWidth = 2.5; ctx.beginPath();
  let started = false, last = -9;
  for (const c of vals) {
    if (!started || c.x - last > 3) { ctx.moveTo(X(c.x), Y(c[key])); started = true; } else ctx.lineTo(X(c.x), Y(c[key]));
    last = c.x;
  }
  ctx.stroke();
  p.text(`${fmt(win.min)}…${fmt(win.max)} ${unit}`, x + w - 10, y + 22, { size: 15, color: C.ok, align: 'right' });
}

export function renderResults(p, app) {
  const r = app.result, s = app.s;
  if (!r) return;
  header(p, `Risultato – ${PROCESSES[r.proc].short} · ${app.lastPassLabel}`, `${JOINTS.find(j => j.id === s.jointId).name} · ${s.t} mm`);
  if (app.needSlag) {
    p.wrap('La passata è coperta di scoria. Rimuovila con la martellina e la spazzola per ispezionare il cordone.', 60, 200, p.w - 120, { size: 30 });
    p.button('slag', p.w / 2 - 260, 330, 520, 90, 'Rimuovi la scoria', { size: 32, color: '#7a3d0e', onClick: () => app.removeSlag() });
    return;
  }
  const tabs = [['sum', 'Riepilogo'], ['def', 'Imperfezioni'], ['tech', 'Tecnica'], ['par', 'Parametri e sicurezza']];
  tabs.forEach(([id, l], k) => p.button('tab_' + id, 40 + k * 250, 104, 240, 50, l, { size: 21, selected: app.resTab === id, onClick: () => { app.resTab = id; p.redraw(); } }));
  const y0 = 176;
  const levCol = r.level === 'NC' ? C.bad : r.level === 'D' ? C.warn : C.ok;
  if (app.resTab === 'sum') {
    p.rect(40, y0, 360, 300, C.panel, 16, C.line);
    p.text('Punteggio', 220, y0 + 44, { size: 24, color: C.dim, align: 'center' });
    p.text(String(r.score), 220, y0 + 160, { size: 110, bold: true, align: 'center', color: levCol });
    p.text('/ 100', 220, y0 + 200, { size: 22, color: C.dim, align: 'center' });
    p.text('Livello indicativo ISO 5817', 220, y0 + 244, { size: 18, color: C.dim, align: 'center' });
    p.text(LEVEL_TEXT[r.level], 220, y0 + 280, { size: 26, bold: true, align: 'center', color: levCol });
    const comp = [['Tecnica', r.techPct], ['Parametri', r.paramPct], ['Qualità del cordone', r.qualityPct], ['Copertura del giunto', r.coverage]];
    comp.forEach(([l, v], k) => {
      const y = y0 + 20 + k * 62;
      p.text(l, 430, y + 24, { size: 22 });
      p.rect(700, y + 6, 300, 24, '#11161c', 8);
      p.rect(700, y + 6, 3 * Math.max(0, Math.min(100, v)), 24, v >= 75 ? C.ok : v >= 50 ? C.warn : C.bad, 8);
      p.text(v + '%', 1020, y + 26, { size: 22, bold: true });
    });
    let y = y0 + 290;
    if (r.fillInfo) p.text(r.fillInfo, 430, y, { size: 19, color: C.dim, max: p.w - 470 });
    y = y0 + 330;
    p.text('Consigli', 40, y, { size: 24, bold: true, color: C.accent });
    y += 32;
    const tips = r.tips.length ? r.tips : ['Ottimo lavoro: tecnica regolare e parametri corretti.'];
    for (const t of tips.slice(0, 4)) { y = p.wrap('• ' + t, 40, y, p.w - 80, { size: 19, lh: 24, maxLines: 2 }) + 4; }
  } else if (app.resTab === 'def') {
    if (!r.defects.length) p.text('Nessuna imperfezione rilevata.', 40, y0 + 40, { size: 26, color: C.ok });
    let y = y0 + 10;
    const sevCol = { crit: C.bad, med: C.warn, low: C.dim };
    const sevTxt = { crit: 'grave', med: 'media', low: 'lieve' };
    for (const d of r.defects.slice(0, 7)) {
      p.rect(40, y, p.w - 80, 70, C.panel, 10, C.line);
      p.rect(40, y, 8, 70, sevCol[d.sev], 4);
      p.text(/^\d/.test(d.code) ? d.code : '—', 64, y + 30, { size: 20, bold: true, color: C.dim });
      p.text(d.name, 140, y + 30, { size: 22, bold: true, max: 640 });
      p.text(d.extent != null ? `${d.extent}% della lunghezza` : `${d.count} volte`, p.w - 60, y + 30, { size: 19, align: 'right', color: sevCol[d.sev] });
      p.text(`(${sevTxt[d.sev]}) Rimedio: ${d.fix}`, 64, y + 58, { size: 16, color: '#b9c3cc', max: p.w - 130 });
      y += 78;
    }
    p.text('Codici secondo UNI EN ISO 6520-1. Livello di qualità indicativo secondo UNI EN ISO 5817.', 40, p.h - 110, { size: 16, color: '#7f8b97' });
  } else if (app.resTab === 'tech') {
    const m = r.metrics;
    const cw = (p.w - 100) / 2, ch = 205;
    const keys = [['dist', 0], ['travel', 1], ['work', 2], ['speed', 3]];
    keys.forEach(([k, j], n) => {
      const mm = m[j];
      chart(p, 40 + (n % 2) * (cw + 20), y0 + Math.floor(n / 2) * (ch + 14), cw, ch, r.cells, k, mm.win, `${mm.name}: ${mm.inPct}% nel campo`, mm.unit);
    });
    const yy = y0 + 2 * (ch + 14) + 10;
    p.text(`Centratura sul giunto: ${m[4].inPct}% entro ±${fmt(m[4].win.max)} mm (media ${fmt(m[4].mean)} mm)`, 40, yy + 20, { size: 20 });
    p.text(`Tempo d'arco/fiamma: ${fmt(r.events.arcTime)} s · inneschi: ${r.events.strikes} · spruzzi: ${r.events.spatter}`, 40, yy + 52, { size: 20, color: C.dim });
    p.text('Asse x: posizione lungo il giunto 0–200 mm. Fascia verde = campo consigliato.', 40, yy + 82, { size: 17, color: '#7f8b97' });
  } else {
    let y = y0 + 6;
    p.text('Parametri impostati', 40, y + 20, { size: 23, bold: true, color: C.accent });
    y += 34;
    for (const c of r.checks) {
      p.text(RES_ICON[c.res], 50, y + 22, { size: 22, bold: true, color: RES_COL[c.res] });
      p.text(c.label, 84, y + 22, { size: 20 });
      p.text('consigliato: ' + c.ref, 330, y + 22, { size: 18, color: C.dim, max: p.w - 370 });
      y += 32;
    }
    y += 14;
    p.text('Sicurezza', 40, y + 20, { size: 23, bold: true, color: C.accent });
    y += 34;
    if (!r.safety.length) p.text('✔ Nessuna violazione rilevata', 50, y + 20, { size: 20, color: C.ok });
    for (const t of r.safety) { y = p.wrap('• ' + t, 50, y + 20, p.w - 100, { size: 19, lh: 24 }) - 8; y += 10; }
  }
  // azioni
  const by = p.h - 80;
  const canNext = app.passesDone() < 6;
  p.button('next', 40, by, 300, 58, 'Passata successiva', { size: 22, enabled: canNext, color: '#1d6b3a', onClick: () => app.nextPass() });
  p.button('flip', 350, by, 260, 58, app.coupon?.flipped ? 'Gira: dritto' : 'Gira: rovescio', { size: 22, onClick: () => app.flip() });
  p.button('again', 620, by, 300, 58, 'Nuovo saggio', { size: 22, onClick: () => app.newCoupon(true) });
  p.button('menu', 930, by, p.w - 970, 58, 'Menu', { size: 22, onClick: () => app.go('home') });
}
