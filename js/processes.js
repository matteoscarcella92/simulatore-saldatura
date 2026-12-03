// =====================================================================
//  Dati di processo, parametri impostabili e finestre di riferimento
//  Materiale base: acciaio S235JR (EN 10025-2), gruppo 1.1 ISO/TR 15608
//  Valori indicativi da adattare alle WPS e alle attrezzature della scuola.
// =====================================================================

export const MATERIAL = { name: 'S235JR (EN 10025-2)', group: '1.1 (ISO/TR 15608)', tMelt: 1500 };
export const COUPON_LENGTH = 200; // mm
export const THICKNESSES = [6, 8, 10];

export const JOINTS = [
  { id: 'bw', name: 'Testa a testa (BW)', desig: 'BW – cianfrino a V 60° – PA', passes: ['Radice', 'Riempimento', 'Finitura'] },
  { id: 'fw', name: "A T d'angolo (FW)", desig: 'FW – giunto a T – PA', passes: ['1ª passata', 'Intermedia', 'Finitura / unica'] },
  { id: 'lap', name: 'A sovrapposizione', desig: 'FW – lembi sovrapposti – PA', passes: ['1ª passata', 'Intermedia', 'Finitura / unica'] },
];

export const OAW_NOZZLES = [
  { v: 2, lh: 160, l: 'n° 2 – 160 l/h (1–3 mm)' },
  { v: 3, lh: 250, l: 'n° 3 – 250 l/h (2–4 mm)' },
  { v: 4, lh: 400, l: 'n° 4 – 400 l/h (4–6 mm)' },
  { v: 5, lh: 630, l: 'n° 5 – 630 l/h (6–9 mm)' },
  { v: 6, lh: 1000, l: 'n° 6 – 1000 l/h (9–14 mm)' },
  { v: 7, lh: 1600, l: 'n° 7 – 1600 l/h (14–20 mm)' },
];

export const DIN_OPTIONS = [4, 5, 6, 7, 9, 10, 11, 12, 13];

export const PROCESSES = {
  mma: {
    id: 'mma', code: '111', name: 'Elettrodo rivestito (MMA)', short: 'MMA – 111',
    descr: "Arco tra elettrodo rivestito e pezzo. Innesco per sfregamento, l'elettrodo si consuma: abbassa la mano mentre avanzi.",
    trigger: false, rod: false, slag: true, color: '#e0703a',
    params: [
      { key: 'etype', label: 'Tipo elettrodo', type: 'opt', options: [
        { v: 'basic', l: 'E 42 4 B 42 H5 (basico)' },
        { v: 'rutile', l: 'E 42 0 RR 12 (rutilo)' },
        { v: 'cellulosic', l: 'E 42 3 C 25 (cellulosico)' }] },
      { key: 'diam', label: 'Ø elettrodo', unit: 'mm', type: 'opt', options: [
        { v: 2.5, l: '2,5 mm' }, { v: 3.2, l: '3,2 mm' }, { v: 4.0, l: '4,0 mm' }] },
      { key: 'current', label: 'Corrente', unit: 'A', type: 'num', min: 40, max: 220, step: 5, dec: 0 },
      { key: 'polarity', label: 'Polarità', type: 'opt', options: [
        { v: 'dcep', l: 'CC+ (elettrodo al +)' }, { v: 'dcen', l: 'CC− (elettrodo al −)' }, { v: 'ac', l: 'CA' }] },
    ],
    defaults: { etype: 'basic', diam: 3.2, current: 80, polarity: 'dcen' },
  },
  mag: {
    id: 'mag', code: '135/136', name: 'Filo continuo sotto gas (MIG/MAG)', short: 'MAG – 135/136',
    descr: 'Arco tra filo continuo e pezzo, protezione con gas attivo. Grilletto = arco. Mantieni costante la distanza punta-pezzo.',
    trigger: true, rod: false, slag: false, color: '#3a8ee0',
    params: [
      { key: 'wire', label: 'Filo', type: 'opt', options: [
        { v: 'g3si1', l: 'G3Si1 filo pieno (135)' }, { v: 'flux', l: 'T 46 4 M M 1 H5 animato (136)' }] },
      { key: 'wdiam', label: 'Ø filo', unit: 'mm', type: 'opt', options: [
        { v: 0.8, l: '0,8 mm' }, { v: 1.0, l: '1,0 mm' }, { v: 1.2, l: '1,2 mm' }] },
      { key: 'wfs', label: 'Velocità filo', unit: 'm/min', type: 'num', min: 2, max: 14, step: 0.2, dec: 1 },
      { key: 'voltage', label: 'Tensione', unit: 'V', type: 'num', min: 14, max: 32, step: 0.5, dec: 1 },
      { key: 'gas', label: 'Gas di protezione', type: 'opt', options: [
        { v: 'M21', l: 'M21 – Ar + 18% CO₂' }, { v: 'C1', l: 'C1 – CO₂ 100%' }, { v: 'I1', l: 'I1 – Argon 100%' }] },
      { key: 'flow', label: 'Portata gas', unit: 'l/min', type: 'num', min: 0, max: 30, step: 1, dec: 0 },
    ],
    defaults: { wire: 'g3si1', wdiam: 1.0, wfs: 5.0, voltage: 24, gas: 'M21', flow: 8 },
  },
  tig: {
    id: 'tig', code: '141', name: 'Elettrodo di tungsteno sotto gas inerte (TIG)', short: 'TIG – 141',
    descr: "Arco tra elettrodo di tungsteno (non consumabile) e pezzo. Grilletto = arco. Con la mano sinistra immergi la bacchetta nel bagno, senza toccare il tungsteno.",
    trigger: true, rod: true, slag: false, color: '#9a6ae0',
    params: [
      { key: 'current', label: 'Corrente', unit: 'A', type: 'num', min: 20, max: 250, step: 5, dec: 0 },
      { key: 'polarity', label: 'Polarità', type: 'opt', options: [
        { v: 'dcen', l: 'CC− (elettrodo al −)' }, { v: 'dcep', l: 'CC+ (elettrodo al +)' }, { v: 'ac', l: 'CA' }] },
      { key: 'wtype', label: 'Tungsteno', type: 'opt', options: [
        { v: 'wc20', l: 'WC20 cerio (grigio)' }, { v: 'wl15', l: 'WL15 lantanio (oro)' }, { v: 'wp', l: 'WP puro (verde)' }] },
      { key: 'wdiam', label: 'Ø tungsteno', unit: 'mm', type: 'opt', options: [
        { v: 1.6, l: '1,6 mm' }, { v: 2.4, l: '2,4 mm' }, { v: 3.2, l: '3,2 mm' }] },
      { key: 'gas', label: 'Gas di protezione', type: 'opt', options: [
        { v: 'I1', l: 'I1 – Argon 100%' }, { v: 'M21', l: 'M21 – Ar + 18% CO₂' }] },
      { key: 'flow', label: 'Portata gas', unit: 'l/min', type: 'num', min: 0, max: 25, step: 1, dec: 0 },
      { key: 'rdiam', label: 'Ø bacchetta W2Si', unit: 'mm', type: 'opt', options: [
        { v: 1.6, l: '1,6 mm' }, { v: 2.4, l: '2,4 mm' }, { v: 3.2, l: '3,2 mm' }] },
    ],
    defaults: { current: 60, polarity: 'dcen', wtype: 'wp', wdiam: 2.4, gas: 'I1', flow: 5, rdiam: 2.4 },
  },
  oaw: {
    id: 'oaw', code: '311', name: 'Saldatura ossiacetilenica', short: 'Ossiacetilenica – 311',
    descr: "Fiamma ossiacetilenica. Regola una fiamma neutra, porta a fusione i lembi prima di avanzare e apporta la bacchetta con la mano sinistra.",
    trigger: false, rod: true, slag: false, color: '#e0b33a',
    params: [
      { key: 'nozzle', label: 'Punta (ugello)', type: 'opt', options: OAW_NOZZLES.map(n => ({ v: n.v, l: n.l })) },
      { key: 'pO2', label: 'Pressione ossigeno', unit: 'bar', type: 'num', min: 0, max: 6, step: 0.1, dec: 1 },
      { key: 'pC2H2', label: 'Pressione acetilene', unit: 'bar', type: 'num', min: 0, max: 2, step: 0.05, dec: 2 },
      { key: 'ratio', label: 'Fiamma (O₂/C₂H₂)', unit: '', type: 'num', min: 0.8, max: 1.6, step: 0.05, dec: 2 },
      { key: 'tech', label: 'Tecnica', type: 'opt', options: [
        { v: 'destra', l: 'A destra (indietro)' }, { v: 'sinistra', l: 'A sinistra (in avanti)' }] },
      { key: 'rdiam', label: 'Ø bacchetta', unit: 'mm', type: 'opt', options: [
        { v: 2, l: '2 mm' }, { v: 3, l: '3 mm' }, { v: 4, l: '4 mm' }, { v: 5, l: '5 mm' }] },
    ],
    defaults: { nozzle: 4, pO2: 2.0, pC2H2: 0.5, ratio: 0.95, tech: 'sinistra', rdiam: 3 },
  },
};

export const PROCESS_LIST = ['mma', 'mag', 'tig', 'oaw'];

export function flameType(ratio) {
  if (ratio < 1.0) return 'carburante';
  if (ratio > 1.25) return 'ossidante';
  if (ratio < 1.05 || ratio > 1.2) return 'quasi neutra';
  return 'neutra';
}

// ---------------------------------------------------------------------
//  Corrente MAG stimata da velocità filo, diametro e distanza punta-pezzo
// ---------------------------------------------------------------------
export function magCurrent(wfs, d, ctwd = 16) {
  return (24 * wfs + 25) * Math.pow(d / 1.0, 1.5) * Math.pow(16 / Math.min(40, Math.max(5, ctwd)), 0.3);
}
export function magIdealVoltage(I) { return 14 + 0.044 * I; }

function win(min, ideal, max) { return { min, ideal, max }; }
const fmt = (v, d = 0) => Number(v).toFixed(d).replace('.', ',');

// ---------------------------------------------------------------------
//  Riferimenti: controlli sui parametri + finestre di tecnica
//  pass: 0 = radice / 1ª, 1 = riempimento / intermedia, 2 = finitura
// ---------------------------------------------------------------------
export function reference(procId, jointId, t, pass) {
  const root = pass === 0;
  const bw = jointId === 'bw';
  const R = { checks: [], tech: {}, ideal: {}, dinBest: 11, notes: [] };

  if (procId === 'mma') {
    const recDiam = bw && root ? 2.5 : (t >= 8 && !root ? 3.2 : 3.2);
    const okDiam = bw && root ? [2.5] : (t >= 10 ? [3.2, 4.0] : [3.2]);
    const Iw = { 2.5: [60, 75, 90], 3.2: [90, 110, 130], 4.0: [130, 155, 180] };
    const k = (root ? 0.95 : 1) * (1 + (t - 8) * 0.02);
    const iw = d => { const w = Iw[d] || Iw[3.2]; return win(Math.round(w[0] * k), Math.round(w[1] * k), Math.round(w[2] * k)); };
    R.ideal = { etype: 'basic', diam: recDiam, current: iw(recDiam).ideal, polarity: 'dcep' };
    R.checks.push({ key: 'etype', label: 'Tipo elettrodo', text: 'basico (rutilo accettabile)',
      eval: p => p.etype === 'basic' ? 'ok' : p.etype === 'rutile' ? 'warn' : 'bad',
      why: { warn: "Il rutilo è accettabile ma per il patentino su S235 si preferisce il basico (migliore tenacità, basso idrogeno).", bad: "Il cellulosico è adatto alla verticale discendente: in piano produce molti spruzzi e superficie irregolare." } });
    R.checks.push({ key: 'diam', label: 'Ø elettrodo', text: okDiam.map(d => fmt(d, 1)).join(' o ') + ' mm',
      eval: p => okDiam.includes(p.diam) ? 'ok' : 'bad',
      why: { bad: bw && root ? 'Per la radice si usa un elettrodo sottile (Ø 2,5) per controllare la penetrazione.' : 'Diametro non adatto a spessore e passata.' } });
    R.checks.push({ key: 'current', label: 'Corrente', textFn: p => { const w = iw(p.diam); return `${w.min}–${w.max} A (Ø ${fmt(p.diam, 1)})`; },
      eval: p => { const w = iw(p.diam); return p.current >= w.min && p.current <= w.max ? 'ok' : (p.current >= w.min * 0.9 && p.current <= w.max * 1.1 ? 'warn' : 'bad'); },
      why: { warn: 'Corrente al limite della finestra consigliata.', bad: 'Corrente fuori finestra: troppo bassa → incollature e sovrapposizioni; troppo alta → incisioni marginali, spruzzi, sfondamento.' } });
    R.checks.push({ key: 'polarity', label: 'Polarità', text: 'CC+ (basico)',
      eval: p => p.etype === 'rutile' ? 'ok' : (p.polarity === 'dcep' ? 'ok' : 'bad'),
      why: { bad: "Gli elettrodi basici e cellulosici si saldano in CC con elettrodo al polo positivo: con polarità errata l'arco è instabile e aumentano porosità e spruzzi." } });
    const d = 3.2;
    R.tech = {
      distLabel: "Lunghezza d'arco",
      dist: null, // dipende dal diametro scelto -> calcolata in techFor()
      travel: win(-25, -15, -5), travelLabel: 'Tiro (trascinamento) 5–25°',
      work: 10,
      speed: (bw && root) ? win(1.3, 1.9, 2.6) : win(1.8, 2.6, 3.6),
      offTol: root ? 1.0 : 1.5,
    };
    R.techFor = p => ({ ...R.tech, dist: win(+(0.6 * p.diam).toFixed(1), p.diam, +(1.3 * p.diam).toFixed(1)) });
    R.dinFor = p => p.current < 80 ? 10 : p.current < 175 ? 11 : 12;
    R.notes.push('Innesco: sfrega la punta sul giunto e rialza subito a circa 1× il diametro.');
  }

  if (procId === 'mag') {
    const base = bw ? (root ? [3.5, 4.2, 5.0] : pass === 1 ? [6.0, 7.0, 8.0] : [5.5, 6.5, 7.5]) : [6.5, 7.5, 8.5];
    const tk = (t - 8) * 0.3;
    const wfsWin = d => { const s = 1 / (d * d); return win(+((base[0] + tk) * s).toFixed(1), +((base[1] + tk) * s).toFixed(1), +((base[2] + tk) * s).toFixed(1)); };
    const okD = root && bw ? [0.8, 1.0] : (t >= 10 ? [1.0, 1.2] : [1.0]);
    const ctwd = root && bw ? win(8, 12, 16) : win(12, 16, 21);
    const idealWfs = wfsWin(1.0).ideal;
    R.ideal = { wire: 'g3si1', wdiam: 1.0, wfs: idealWfs, voltage: +magIdealVoltage(magCurrent(idealWfs, 1.0, ctwd.ideal)).toFixed(1), gas: 'M21', flow: 14 };
    R.checks.push({ key: 'wdiam', label: 'Ø filo', text: okD.map(d => fmt(d, 1)).join(' o ') + ' mm',
      eval: p => okD.includes(p.wdiam) ? 'ok' : 'warn', why: { warn: 'Diametro del filo poco adatto: per 6–10 mm il filo da 1,0 mm è lo standard.' } });
    R.checks.push({ key: 'wfs', label: 'Velocità filo', textFn: p => { const w = wfsWin(p.wdiam); return `${fmt(w.min, 1)}–${fmt(w.max, 1)} m/min`; },
      eval: p => { const w = wfsWin(p.wdiam); return p.wfs >= w.min && p.wfs <= w.max ? 'ok' : (p.wfs >= w.min * 0.85 && p.wfs <= w.max * 1.15 ? 'warn' : 'bad'); },
      why: { warn: 'Velocità filo (cioè corrente) al limite.', bad: 'Velocità filo fuori finestra: bassa → incollature; alta → eccesso di materiale, sfondamento in radice.' } });
    R.checks.push({ key: 'voltage', label: 'Tensione', textFn: p => { const v = magIdealVoltage(magCurrent(p.wfs, p.wdiam, ctwd.ideal)); return `${fmt(v - 1.5, 1)}–${fmt(v + 1.5, 1)} V (con filo a ${fmt(p.wfs, 1)})`; },
      eval: p => { const dv = Math.abs(p.voltage - magIdealVoltage(magCurrent(p.wfs, p.wdiam, ctwd.ideal))); return dv <= 1.5 ? 'ok' : dv <= 3 ? 'warn' : 'bad'; },
      why: { warn: 'Tensione non bilanciata con la velocità del filo.', bad: "Tensione sbilanciata: alta → arco lungo, spruzzi, incisioni; bassa → il filo 'pianta' sul pezzo, spruzzi e incollature." } });
    R.checks.push({ key: 'gas', label: 'Gas', text: 'M21 (C1 accettabile)',
      eval: p => p.gas === 'M21' ? 'ok' : p.gas === 'C1' ? 'warn' : 'bad',
      why: { warn: 'La CO₂ pura funziona ma genera più spruzzi.', bad: "L'argon puro (gas inerte) non va usato sull'acciaio al carbonio in MAG: arco instabile, scarsa bagnabilità." } });
    R.checks.push({ key: 'flow', label: 'Portata gas', text: '10–18 l/min',
      eval: p => p.flow >= 10 && p.flow <= 18 ? 'ok' : (p.flow >= 8 && p.flow <= 22 ? 'warn' : 'bad'),
      why: { warn: 'Portata al limite.', bad: 'Portata errata: bassa → protezione insufficiente e porosità; troppo alta → turbolenza che richiama aria.' } });
    R.tech = {
      distLabel: 'Distanza punta-pezzo', dist: ctwd,
      travel: win(0, 10, 20), travelLabel: 'Spinta 0–20°',
      work: 10,
      speed: root && bw ? win(2.5, 3.5, 4.8) : win(3.5, 4.8, 6.5),
      offTol: root ? 1.0 : 1.5,
    };
    R.techFor = () => R.tech;
    R.dinFor = p => { const I = magCurrent(p.wfs, p.wdiam); return I < 100 ? 10 : I < 175 ? 11 : I < 300 ? 12 : 13; };
    R.notes.push('Mantieni la torcia in spinta di circa 10° e la distanza punta-pezzo costante.');
  }

  if (procId === 'tig') {
    const base = bw ? (root ? [75, 90, 110] : pass === 1 ? [110, 130, 150] : [100, 120, 140]) : [120, 145, 170];
    const tk = (t - 8) * 6;
    const iw = win(base[0] + tk, base[1] + tk, base[2] + tk);
    const okRod = bw && root ? [1.6, 2.4] : (t >= 8 ? [2.4, 3.2] : [2.4]);
    R.ideal = { current: iw.ideal, polarity: 'dcen', wtype: 'wc20', wdiam: 2.4, gas: 'I1', flow: 9, rdiam: 2.4 };
    R.checks.push({ key: 'current', label: 'Corrente', text: `${iw.min}–${iw.max} A`,
      eval: p => p.current >= iw.min && p.current <= iw.max ? 'ok' : (p.current >= iw.min * 0.9 && p.current <= iw.max * 1.1 ? 'warn' : 'bad'),
      why: { warn: 'Corrente al limite.', bad: 'Corrente fuori finestra: bassa → bagno lento e incollature; alta → sfondamento, incisioni.' } });
    R.checks.push({ key: 'polarity', label: 'Polarità', text: 'CC− (elettrodo al −)',
      eval: p => p.polarity === 'dcen' ? 'ok' : 'bad',
      why: { bad: "Sull'acciaio il TIG si esegue in CC−: in CC+ il tungsteno si surriscalda e fonde, in CA l'arco è instabile (la CA serve per l'alluminio)." } });
    R.checks.push({ key: 'wtype', label: 'Tungsteno', text: 'WC20 o WL15',
      eval: p => p.wtype === 'wp' ? 'bad' : 'ok',
      why: { bad: 'Il tungsteno puro (verde) è per la CA: in CC l\'innesco è difficile e la punta si degrada.' } });
    R.checks.push({ key: 'wdiam', label: 'Ø tungsteno', text: '2,4 mm (1,6 ≤ 130 A; 3,2 ≥ 150 A)',
      eval: p => p.wdiam === 2.4 ? 'ok' : (p.wdiam === 1.6 ? (p.current <= 130 ? 'ok' : 'bad') : (p.current >= 150 ? 'ok' : 'warn')),
      why: { warn: 'Tungsteno troppo grosso per la corrente: arco instabile e vagante.', bad: 'Tungsteno troppo sottile per la corrente: si fonde e contamina il bagno.' } });
    R.checks.push({ key: 'gas', label: 'Gas', text: 'Argon I1',
      eval: p => p.gas === 'I1' ? 'ok' : 'bad',
      why: { bad: 'Nel TIG serve un gas inerte: con gas attivi (CO₂) il tungsteno si ossida e si consuma.' } });
    R.checks.push({ key: 'flow', label: 'Portata gas', text: '7–12 l/min',
      eval: p => p.flow >= 7 && p.flow <= 12 ? 'ok' : (p.flow >= 5 && p.flow <= 15 ? 'warn' : 'bad'),
      why: { warn: 'Portata al limite.', bad: 'Portata errata: protezione insufficiente → ossidazione e porosità.' } });
    R.checks.push({ key: 'rdiam', label: 'Ø bacchetta', text: okRod.map(d => fmt(d, 1)).join(' o ') + ' mm',
      eval: p => okRod.includes(p.rdiam) ? 'ok' : 'warn', why: { warn: 'Diametro bacchetta poco adatto alla passata.' } });
    R.tech = {
      distLabel: "Lunghezza d'arco", dist: win(1.0, 2.0, 3.2),
      travel: win(5, 15, 25), travelLabel: 'Spinta 5–25°',
      work: 10,
      speed: root && bw ? win(1.0, 1.5, 2.1) : win(1.3, 1.9, 2.6),
      offTol: 1.0,
    };
    R.techFor = () => R.tech;
    R.dinFor = p => p.current < 100 ? 10 : p.current < 175 ? 11 : 12;
    R.notes.push('Non toccare mai il pezzo o la bacchetta con il tungsteno. A fine cordone lascia la torcia sul cratere durante il post-gas.');
  }

  if (procId === 'oaw') {
    const okN = t <= 6 ? [4, 5] : t <= 8 ? [5, 6] : [6];
    const bestN = t <= 6 ? 5 : t <= 8 ? 5 : 6;
    const rodBest = Math.round(t / 2);
    R.ideal = { nozzle: bestN, pO2: 2.5, pC2H2: 0.5, ratio: 1.1, tech: 'destra', rdiam: Math.min(5, Math.max(2, rodBest)) };
    R.checks.push({ key: 'nozzle', label: 'Punta', text: okN.map(n => 'n° ' + n).join(' o '),
      eval: p => okN.includes(p.nozzle) ? 'ok' : (Math.abs(p.nozzle - bestN) === 1 ? 'warn' : 'bad'),
      why: { warn: 'Punta al limite per lo spessore (regola pratica: circa 100 l/h di acetilene per mm).', bad: 'Punta non adatta: troppo piccola → non si forma il bagno; troppo grande → sfondamento.' } });
    R.checks.push({ key: 'pO2', label: 'Pressione O₂', text: '1,5–3,5 bar',
      eval: p => p.pO2 >= 1.5 && p.pO2 <= 3.5 ? 'ok' : 'bad', why: { bad: 'Pressione ossigeno fuori campo: fiamma instabile, rischio di ritorni di fiamma.' } });
    R.checks.push({ key: 'pC2H2', label: 'Pressione C₂H₂', text: '0,3–0,8 bar (MAI oltre 1,5)',
      eval: p => p.pC2H2 > 1.5 ? 'crit' : (p.pC2H2 >= 0.3 && p.pC2H2 <= 0.8 ? 'ok' : 'bad'),
      why: { bad: 'Pressione acetilene fuori campo.', crit: "PERICOLO: oltre 1,5 bar l'acetilene può decomporsi in modo esplosivo!" } });
    R.checks.push({ key: 'ratio', label: 'Fiamma', text: 'neutra (O₂/C₂H₂ ≈ 1,05–1,2)',
      eval: p => (p.ratio >= 1.05 && p.ratio <= 1.2) ? 'ok' : (p.ratio >= 1.0 && p.ratio <= 1.25 ? 'warn' : 'bad'),
      why: { warn: 'Fiamma quasi neutra: regola meglio.', bad: "Fiamma non neutra: carburante → carburazione e fragilità; ossidante → ossidazione, porosità e scintille." } });
    R.checks.push({ key: 'tech', label: 'Tecnica', text: t >= 6 ? 'a destra (spessori ≥ 5–6 mm)' : 'a sinistra',
      eval: p => (t >= 6 ? p.tech === 'destra' : p.tech === 'sinistra') ? 'ok' : 'warn',
      why: { warn: 'Per spessori oltre 5–6 mm è consigliata la saldatura a destra: penetrazione migliore e minor consumo di gas.' } });
    R.checks.push({ key: 'rdiam', label: 'Ø bacchetta', textFn: p => p.tech === 'destra' ? `≈ s/2 = ${rodBest} mm` : `≈ s/2 + 1 = ${rodBest + 1} mm`,
      eval: p => { const b = p.tech === 'destra' ? rodBest : rodBest + 1; return Math.abs(p.rdiam - b) <= 1 ? 'ok' : 'warn'; },
      why: { warn: 'Diametro bacchetta non proporzionato allo spessore.' } });
    const sk = 8 / t;
    R.techFor = p => ({
      distLabel: 'Distanza dardo-bagno', dist: win(1.5, 3, 5),
      travel: p.tech === 'destra' ? win(-55, -45, -35) : win(30, 40, 50),
      travelLabel: p.tech === 'destra' ? 'Fiamma verso il cordone 35–55°' : 'Fiamma in avanti 30–50°',
      work: 10,
      speed: win(+(0.7 * sk).toFixed(2), +(1.1 * sk).toFixed(2), +(1.6 * sk).toFixed(2)),
      offTol: 1.5,
    });
    R.tech = R.techFor(R.ideal);
    R.dinFor = p => { const lh = (OAW_NOZZLES.find(n => n.v === p.nozzle) || OAW_NOZZLES[3]).lh; return lh <= 70 ? 4 : lh <= 200 ? 5 : lh <= 800 ? 6 : 7; };
    R.notes.push('Porta a fusione entrambi i lembi prima di avanzare: il bagno deve essere lucido e fluido.');
  }

  return R;
}

// Controlli completi sui parametri scelti
export function checkParams(R, p) {
  return R.checks.map(c => {
    const res = c.eval(p);
    return { key: c.key, label: c.label, ref: c.textFn ? c.textFn(p) : c.text, res, why: c.why?.[res] || '' };
  });
}

// ---------------------------------------------------------------------
//  Fisica istantanea: potenza termica, deposito, spruzzi, porosità
//  dyn = { dist (mm), travel (°), touching }
// ---------------------------------------------------------------------
export function instant(procId, p, dyn, R) {
  const o = { P: 0, dep: 0, sigma: 2.5, spatter: 0, poro: 0, stab: 1, Iarc: 0, glow: 1, carb: 0, ox: 0, burnRate: 0, transfer: '' };
  const L = dyn.dist;
  if (procId === 'mma') {
    const d = p.diam, I = p.current;
    const U = 20 + 0.04 * I + (L - d) * 1.0;
    const pol = p.etype === 'rutile' ? 1 : (p.polarity === 'dcep' ? 1 : p.polarity === 'dcen' ? 0.88 : 0.8);
    const tf = p.etype === 'rutile' ? 0.9 : p.etype === 'cellulosic' ? 1.12 : 1;
    o.P = 0.8 * U * I * pol * tf;
    // Ø3,2 a 110 A: ≈ 4,8 mm/s di elettrodo, ≈ 1,1 kg/h di deposito
    o.burnRate = 0.45 * I / (d * d);
    o.dep = o.burnRate * Math.PI * d * d / 4;
    const Iid = { 2.5: 75, 3.2: 110, 4.0: 155 }[d] || 110;
    const r = I / Iid;
    o.spatter = 2 + 30 * Math.max(0, L / d - 1.25) + 30 * Math.max(0, r - 1.15) + (pol < 1 ? 10 : 0) + (p.etype === 'cellulosic' ? 12 : 0);
    o.poro = 1.4 * Math.max(0, L / d - 1.4) + (pol < 1 && p.etype === 'basic' ? 0.25 : 0) + (r > 1.25 ? 0.3 : 0);
    o.stab = Math.max(0.2, 1 - (pol < 1 ? 0.3 : 0) - Math.max(0, 0.85 - r) * 1.5 - Math.max(0, L / d - 1.5) * 0.6);
    o.sigma = 2.2 + d * 0.15; o.Iarc = I;
    o.stickDist = r < 0.85 ? 1.1 : 0.6;
  } else if (procId === 'mag') {
    const ctwd = L;
    const I = magCurrent(p.wfs, p.wdiam, ctwd);
    const dv = p.voltage - magIdealVoltage(I);
    o.P = 0.8 * p.voltage * I;
    o.dep = Math.PI * p.wdiam * p.wdiam / 4 * p.wfs * 1000 / 60 * (p.gas === 'C1' ? 0.9 : 0.95);
    o.spatter = 2 + 7 * Math.max(0, Math.abs(dv) - 0.5) + (dv < -2 ? 15 : 0) + (p.gas === 'C1' ? 10 : 0) + (p.gas === 'I1' ? 8 : 0) + (ctwd < 6 ? 20 : 0);
    const f = p.flow;
    o.poro = (f < 9 ? (9 - f) / 4 : 0) + (f > 20 ? (f - 20) / 8 : 0) + (ctwd > 22 ? (ctwd - 22) / 5 : 0) + (Math.abs(dyn.travel || 0) > 25 ? 0.4 : 0) + (p.gas === 'I1' ? 0.2 : 0);
    o.stab = Math.max(0.2, 1 - Math.abs(dv) * 0.08 - (p.gas === 'I1' ? 0.35 : 0));
    o.sigma = 2.6 + p.wdiam; o.Iarc = I * 1.15;
    o.transfer = I < 180 ? 'short-arc' : I < 220 ? 'globulare' : 'spray-arc';
    o.dv = dv; o.I = I;
  } else if (procId === 'tig') {
    const I = p.current;
    const U = 10 + 0.03 * I + 0.8 * L;
    const pol = p.polarity === 'dcen' ? 1 : p.polarity === 'ac' ? 0.75 : 0.45;
    o.P = 0.62 * U * I * pol;
    o.spatter = 0;
    const f = p.flow;
    o.poro = (f < 6 ? (6 - f) / 3 : 0) + (f > 15 ? (f - 15) / 6 : 0) + (p.gas === 'M21' ? 1.0 : 0) + (L > 4 ? (L - 4) * 0.3 : 0);
    o.stab = Math.max(0.2, 1 - (p.polarity !== 'dcen' ? 0.4 : 0) - (p.wtype === 'wp' ? 0.25 : 0) - (p.wdiam === 3.2 && I < 150 ? 0.2 : 0));
    o.sigma = 1.9; o.Iarc = I * 0.9;
  } else if (procId === 'oaw') {
    const n = OAW_NOZZLES.find(x => x.v === p.nozzle) || OAW_NOZZLES[3];
    const ff = p.ratio < 1 ? 0.88 : p.ratio > 1.25 ? 1.08 : 1;
    const df = Math.exp(-Math.max(0, L - 3) / 9);
    o.P = n.lh / 3600 * 56000 * 0.3 * ff * df;
    o.spatter = p.ratio > 1.25 ? 25 * (p.ratio - 1.2) * 4 : 0.5;
    o.poro = p.ratio > 1.25 ? (p.ratio - 1.25) * 3 : 0;
    o.carb = p.ratio < 1.0 ? (1.0 - p.ratio) * 4 : 0;
    o.ox = p.ratio > 1.25 ? (p.ratio - 1.25) * 4 : 0;
    o.stab = (p.pO2 < 1.5 || p.pC2H2 < 0.3) ? 0.5 : 1;
    o.sigma = 5.5; o.Iarc = 0;
  }
  return o;
}
