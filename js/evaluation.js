// =====================================================================
//  Valutazione della passata
//  - imperfezioni classificate secondo UNI EN ISO 6520-1
//  - livello di qualità INDICATIVO secondo UNI EN ISO 5817 (B/C/D)
//  - punteggio: tecnica 45% + parametri 15% + qualità 40% − sicurezza
//  NB: valutazione simulata a scopo didattico; non sostituisce gli
//  esami visivi (ISO 17637) e distruttivi richiesti dalla ISO 9606-1.
// =====================================================================

export const DEFECTS = {
  '100': { name: 'Cricca', sev: 'crit', cause: '', fix: '' },
  '2011': { name: 'Porosità / soffiature', sev: 'med',
    cause: 'protezione insufficiente: arco troppo lungo, portata gas errata, torcia troppo inclinata o lontana, gas non adatto',
    fix: "mantieni l'arco corto, verifica gas e portata, tieni la torcia entro 10–15° dalla perpendicolare" },
  '401': { name: 'Mancanza di fusione (incollatura)', sev: 'crit',
    cause: 'apporto termico insufficiente: corrente bassa, velocità eccessiva, arco/fiamma non diretti sui lembi',
    fix: 'aumenta la corrente o riduci la velocità, dirigi l\'arco sui lembi del cianfrino' },
  '4011': { name: 'Mancanza di fusione laterale', sev: 'crit',
    cause: 'cordone fuori asse: l\'arco non investe uno dei due lembi',
    fix: 'mantieni l\'elettrodo centrato sul giunto e controlla l\'inclinazione laterale' },
  '402': { name: 'Mancata penetrazione al vertice', sev: 'crit',
    cause: 'radice non fusa: corrente bassa, velocità alta, arco troppo lungo o fuori centro',
    fix: 'in radice tieni l\'arco corto e centrato, rallenta e cerca il "foro di serratura" (keyhole)' },
  '504': { name: 'Eccesso di penetrazione', sev: 'med',
    cause: 'troppo calore in radice: velocità bassa o corrente alta',
    fix: 'aumenta leggermente la velocità o riduci la corrente in radice' },
  '510': { name: 'Sfondamento', sev: 'crit',
    cause: 'apporto termico eccessivo in radice: sosta prolungata, corrente alta',
    fix: 'non fermarti sul bagno in radice, riduci la corrente, aumenta la velocità' },
  '5011': { name: 'Incisione marginale', sev: 'med',
    cause: 'corrente/tensione elevata, arco lungo, velocità eccessiva o inclinazione laterale errata',
    fix: 'riduci corrente o lunghezza d\'arco, sosta brevemente ai lati, correggi l\'inclinazione' },
  '506': { name: 'Sovrapposizione (traboccamento)', sev: 'med',
    cause: 'bagno freddo e troppo materiale: velocità bassa con corrente bassa',
    fix: 'aumenta la corrente o la velocità di avanzamento' },
  '502': { name: 'Sovrametallo eccessivo', sev: 'med',
    cause: 'troppo materiale depositato in finitura: velocità bassa',
    fix: 'aumenta la velocità o riduci la velocità del filo / l\'apporto di bacchetta' },
  '503': { name: 'Convessità eccessiva', sev: 'med',
    cause: 'cordone d\'angolo troppo bombato: bagno freddo, velocità bassa',
    fix: 'aumenta la corrente o la velocità' },
  '511': { name: 'Incompleto riempimento', sev: 'med',
    cause: 'materiale depositato insufficiente: cianfrino non riempito a filo lamiera',
    fix: 'esegui un\'ulteriore passata o riduci la velocità in finitura' },
  '5213': { name: 'Spessore di gola insufficiente', sev: 'med',
    cause: 'cordone d\'angolo troppo piccolo',
    fix: 'riduci la velocità o aggiungi una passata' },
  '514': { name: 'Superficie irregolare', sev: 'low',
    cause: 'velocità e distanza non costanti',
    fix: 'appoggia il braccio, muoviti con ritmo regolare' },
  '517': { name: 'Interruzione / ripresa difettosa', sev: 'med',
    cause: 'tratti di giunto non saldati tra una ripresa e l\'altra',
    fix: 'riprendi l\'arco 10 mm prima del cratere e torna sul cordone' },
  '2025': { name: 'Cratere di fine cordone', sev: 'low',
    cause: 'arco spento in movimento senza riempire il cratere',
    fix: 'a fine cordone fermati un istante (o torna indietro) prima di spegnere' },
  '601': { name: "Colpo d'arco", sev: 'low',
    cause: 'innesco sul materiale base fuori dal giunto',
    fix: 'innesca sempre all\'interno del cianfrino o sul giunto' },
  '602': { name: 'Spruzzi', sev: 'low',
    cause: 'parametri sbilanciati, arco lungo, gas non adatto',
    fix: 'bilancia tensione/velocità filo o corrente, accorcia l\'arco' },
  '3041': { name: 'Inclusione di tungsteno', sev: 'crit',
    cause: 'contatto del tungsteno con il bagno o con la bacchetta',
    fix: 'mantieni 1–3 mm di arco e tieni la bacchetta lontana dal tungsteno; riaffila dopo ogni contatto' },
  '301': { name: 'Inclusione di scoria (rischio)', sev: 'med',
    cause: 'elettrodo inclinato in spinta: la scoria scorre davanti al bagno',
    fix: 'con l\'elettrodo rivestito lavora in tiro (trascinamento) 10–20°' },
  'CARB': { name: 'Carburazione del cordone', sev: 'med',
    cause: 'fiamma carburante (eccesso di acetilene)',
    fix: 'regola una fiamma neutra: il pennacchio bianco deve scomparire dal dardo' },
  'OX': { name: 'Ossidazione / bruciatura', sev: 'med',
    cause: 'fiamma ossidante o protezione gassosa insufficiente',
    fix: 'fiamma neutra; nel TIG controlla gas e post-gas' },
  'CRATOX': { name: 'Cratere ossidato (post-gas)', sev: 'low',
    cause: 'torcia allontanata durante il post-gas',
    fix: 'a fine cordone tieni la torcia ferma sul cratere per 3 s' },
};

const pct = (n, d) => d > 0 ? Math.round(100 * n / d) : 0;
const fmt = (v, d = 1) => (v == null || !isFinite(v)) ? '–' : Number(v).toFixed(d).replace('.', ',');

export function evaluatePass(P, job, ctx) {
  const G = job.G, L = job.L, tech = P.tech, cells = P.cells;
  const proc = P.procId;
  const isFinal = ctx.isFinal;
  const isRoot = P.passIdx === 0;
  const bw = G.type === 'bw';
  const deposited = cells.filter(c => c.area > 0.3 || (c.visited && c.fusion > 0.9));
  const welded = deposited.length;
  const N = cells.length;
  const flags = new Array(N);
  const D = {}; // code -> count celle
  const add = (code, i, n = 1) => { D[code] = (D[code] || 0) + n; if (i != null) (flags[i] ||= {}); };

  // ---------- copertura e interruzioni ----------
  const idx = cells.filter(c => c.area > 0.3).map(c => c.i);
  let gaps = 0, ends = 0;
  if (idx.length) {
    const a = idx[0], b = idx[idx.length - 1];
    for (let i = a; i <= b; i++) if (cells[i].area <= 0.3) gaps++;
    ends = a + (N - 1 - b);
  } else ends = N;
  if (gaps > 2) add('517', null, gaps);

  // ---------- analisi per cella ----------
  let widthSum = 0, widthSq = 0, wn = 0;
  const RUN = 8; // zone di innesco/fine (run-on / run-off) escluse dalla valutazione delle imperfezioni
  for (const c of deposited) {
    const f = flags[c.i] = flags[c.i] || {};
    if (c.x < RUN || c.x > L - RUN) continue;
    const off = c.off ?? 0;
    // mancanza di fusione
    if (c.fusion < 0.72 && c.area > 0.3) { add('401', c.i); f.lof = true; }
    else if (Math.abs(off) > tech.offTol * 2.2 + (bw ? 0 : 1)) { add('4011', c.i); f.lof = true; }
    // radice (testa a testa)
    if (bw && isRoot) {
      if (c.pen < 0.85) add('402', c.i);
      else if (c.pen > 1.55) add('510', c.i);
      else if (c.pen > 1.3) add('504', c.i);
    }
    // incisioni marginali
    const distMax = tech.dist.max;
    const hot = c.fusion > 1.3;
    const longArc = c.dist != null && c.dist > distMax * 1.2;
    const fast = c.speed != null && c.speed > tech.speed.max * 1.2;
    const tilt = !bw && c.work != null && Math.abs(c.work) > 15;
    const surfacePass = isFinal || !bw;
    if (surfacePass && (hot || longArc || tilt || (fast && c.fusion > 1.0))) { add('5011', c.i); f.undercut = true; }
    // sovrapposizione
    if (c.speed != null && c.speed < tech.speed.min * 0.8 && c.fusion < 0.95 && c.area > 0) add('506', c.i);
    // porosità
    if (c.poro > 0.25) { add('2011', c.i); f.pores = Math.min(4, Math.ceil(c.poro * 3)); }
    // inclusioni
    if (c.tung) add('3041', c.i);
    if (proc === 'mma' && c.travel != null && c.travel > 5) add('301', c.i);
    if (c.carb > 0.4) { add('CARB', c.i); f.carb = true; }
    if (c.ox > 0.4) { add('OX', c.i); f.ox = true; }
    // larghezza per regolarità
    const u = G.uOfA(Math.min(c.fillAfter, G.capA));
    const w = bw ? G.W(Math.min(u, G.t)) : 2 * u;
    widthSum += c.area; widthSq += c.area * c.area; wn++;
  }
  // regolarità (coefficiente di variazione dell'area depositata)
  if (wn > 20) {
    const m = widthSum / wn, sd = Math.sqrt(Math.max(0, widthSq / wn - m * m));
    if (sd / Math.max(0.1, m) > 0.3) add('514', null, wn);
  }
  // sovrametallo / gola / riempimento (passata finale)
  let fillInfo = '';
  const inner = deposited.filter(c => c.x >= RUN && c.x <= L - RUN);
  if (isFinal && inner.length) {
    const deposited = inner;
    if (bw) {
      let under = 0, excess = 0;
      for (const c of deposited) {
        if (c.fillAfter < G.capA * 0.97) under++;
        if (c.top != null && c.top > G.t) {
          const b = G.W(G.t) + 2;
          if (c.top - G.t > 1 + 0.15 * b) excess++;
        }
      }
      if (under > 3) add('511', null, under);
      if (excess > 3) add('502', null, excess);
      const avgH = deposited.reduce((s, c) => s + Math.max(0, (c.top ?? G.t) - G.t), 0) / deposited.length;
      fillInfo = `Sovrametallo medio h ≈ ${fmt(avgH)} mm (limite livello C: h ≤ 1 + 0,15·b ≈ ${fmt(1 + 0.15 * (G.W(G.t) + 2))} mm)`;
    } else {
      let small = 0, convex = 0, aSum = 0;
      for (const c of deposited) {
        const u = G.uOfA(c.fillAfter);
        const z = u / Math.SQRT1_2;          // lato
        const a = z * Math.SQRT1_2;           // gola teorica
        aSum += a;
        if (a < G.throatTarget * 0.9) small++;
        if (c.top != null && c.top - u > 1 + 0.15 * (2 * u)) convex++;
      }
      if (small > 3) add('5213', null, small);
      if (convex > 3) add('503', null, convex);
      fillInfo = `Gola media a ≈ ${fmt(aSum / deposited.length)} mm (richiesta ≈ ${fmt(G.throatTarget)} mm)`;
    }
  }
  const ev = P.events;
  if (ev.craters) add('2025', null, ev.craters);
  if (ev.strikeOutside) add('601', null, ev.strikeOutside);
  if (ev.spatter > 15 && ev.spatter / Math.max(1, ev.arcTime) > 0.6) add('602', null, ev.spatter);
  if (ev.postflowFail) add('CRATOX', null, ev.postflowFail);

  // ---------- elenco imperfezioni ----------
  const linear = ['401', '4011', '402', '504', '510', '5011', '506', '2011', '3041', '301', 'CARB', 'OX', '511', '502', '503', '5213', '517', '514'];
  const defects = Object.entries(D).map(([code, n]) => {
    const def = DEFECTS[code];
    const isLin = linear.includes(code);
    const ext = isLin ? Math.max(1, pct(Math.min(n, N), N)) : null;
    let sev = def.sev;
    if (code === '2011') sev = ext < 3 ? 'low' : ext > 30 ? 'crit' : 'med';
    if (code === '3041') sev = 'crit';
    return { code, name: def.name, sev, extent: ext, count: n, cause: def.cause, fix: def.fix, isLin };
  }).filter(d => !d.isLin || d.count >= 2 || d.code === '3041');
  const sevRank = { crit: 0, med: 1, low: 2 };
  defects.sort((a, b) => sevRank[a.sev] - sevRank[b.sev] || (b.extent ?? 0) - (a.extent ?? 0));

  // ---------- metriche di tecnica ----------
  const v = deposited.filter(c => c.visited);
  const inWin = (key, w) => pct(v.filter(c => c[key] != null && c[key] >= w.min && c[key] <= w.max).length, v.length);
  const mean = (key) => v.length ? v.reduce((s, c) => s + (c[key] ?? 0), 0) / v.length : null;
  const metrics = [
    { key: 'dist', name: tech.distLabel, unit: 'mm', win: tech.dist, mean: mean('dist'), inPct: inWin('dist', tech.dist) },
    { key: 'travel', name: 'Inclinazione di avanzamento', unit: '°', win: tech.travel, mean: mean('travel'), inPct: inWin('travel', tech.travel), hint: tech.travelLabel },
    { key: 'work', name: 'Inclinazione laterale', unit: '°', win: { min: -tech.work, ideal: 0, max: tech.work }, mean: mean('work'), inPct: inWin('work', { min: -tech.work, max: tech.work }) },
    { key: 'speed', name: 'Velocità di avanzamento', unit: 'mm/s', win: tech.speed, mean: mean('speed'), inPct: inWin('speed', tech.speed) },
    { key: 'off', name: 'Centratura sul giunto', unit: 'mm', win: { min: -tech.offTol, ideal: 0, max: tech.offTol }, mean: mean('off'), inPct: inWin('off', { min: -tech.offTol, max: tech.offTol }) },
  ];
  const techPct = v.length ? metrics.reduce((s, m) => s + m.inPct, 0) / metrics.length : 0;

  // ---------- parametri ----------
  const pv = { ok: 1, warn: 0.5, bad: 0, crit: 0 };
  const paramPct = 100 * P.checks.reduce((s, c) => s + pv[c.res], 0) / Math.max(1, P.checks.length);

  // ---------- qualità ----------
  const coverage = pct(welded, N);
  const sevW = { crit: 2.2, med: 1.0, low: 0.35 };
  let pen = 0;
  for (const d of defects) pen += sevW[d.sev] * (d.extent != null ? Math.min(60, d.extent) / 100 * 2.2 : Math.min(3, d.count) * 0.05);
  pen += Math.max(0, 95 - coverage) / 100 * 1.5;
  const qualityPct = Math.max(0, 100 * (1 - pen));

  // ---------- sicurezza ----------
  const safety = [];
  let safetyPen = 0;
  if (!ctx.dpiOk) { safety.push('Lista DPI non confermata prima di iniziare'); safetyPen += 5; }
  if (ev.noHelmet > 0.3) { safety.push(`Arco/fiamma osservati senza protezione per ${fmt(ev.noHelmet)} s (rischio di colpo d'arco agli occhi)`); safetyPen += 10; }
  if (ctx.shadeRes === 'light') { safety.push(`Filtro DIN ${ctx.shade} troppo chiaro: consigliato DIN ${ctx.shadeBest}`); safetyPen += 4; }
  if (ctx.shadeRes === 'dark') { safety.push(`Filtro DIN ${ctx.shade} troppo scuro: visibilità del bagno ridotta (consigliato DIN ${ctx.shadeBest})`); safetyPen += 1; }
  if (P.checks.some(c => c.res === 'crit')) { safety.push("Pressione dell'acetilene oltre 1,5 bar: condizione pericolosa!"); safetyPen += 15; }
  if (ev.backfires) safety.push(`Ritorni di fiamma: ${ev.backfires} (mantieni il dardo a 2–5 mm dal bagno)`);
  if (ev.interpassT > 250) safety.push(`Temperatura di interpass ≈ ${Math.round(ev.interpassT)} °C: oltre 250 °C attendi il raffreddamento`);

  let score = 0.45 * techPct + 0.15 * paramPct + 0.40 * qualityPct - safetyPen;
  if (!welded) score = 0;
  score = Math.round(Math.max(0, Math.min(100, score)));

  // ---------- livello indicativo ISO 5817 ----------
  const crit = defects.filter(d => d.sev === 'crit');
  const med = defects.filter(d => d.sev === 'med');
  const low = defects.filter(d => d.sev === 'low');
  let level = 'B';
  if (low.length > 2) level = 'C';
  if (med.some(d => (d.extent ?? 5) > 3)) level = 'C';
  if (med.some(d => (d.extent ?? 5) > 12) || crit.some(d => (d.extent ?? 1) <= 3)) level = 'D';
  if (crit.some(d => (d.extent ?? 5) > 3) || coverage < 85 || crit.some(d => d.code === '510' || d.code === '3041')) level = 'NC';
  if (!welded) level = 'NC';

  // ---------- consigli ----------
  const tips = [];
  for (const m of metrics) {
    if (m.mean == null || m.inPct >= 75) continue;
    const lo = m.mean < m.win.min, hi = m.mean > m.win.max;
    let t = `${m.name}: media ${fmt(m.mean)} ${m.unit}, nel campo solo il ${m.inPct}% (rif. ${fmt(m.win.min)}…${fmt(m.win.max)} ${m.unit}).`;
    if (m.key === 'dist') t += lo ? " Allontana leggermente la punta." : hi ? " Avvicinati: arco/fiamma troppo lontani." : ' Mantienila più costante.';
    if (m.key === 'speed') t += lo ? ' Avanza più rapidamente.' : hi ? ' Rallenta.' : ' Cerca un ritmo più regolare.';
    if (m.key === 'travel') t += (m.win.min < 0 && m.mean > m.win.max) ? ' Inclina di più in tiro (fiamma/elettrodo verso il cordone).' : (m.mean < m.win.min ? ' Riduci l\'inclinazione.' : ' Aumenta l\'inclinazione.');
    if (m.key === 'work') t += ' Tieni la torcia sulla bisettrice del giunto.';
    if (m.key === 'off') t += ' Segui il centro del giunto.';
    tips.push(t);
  }
  for (const c of P.checks) if (c.res !== 'ok' && c.why) tips.push(`${c.label}: ${c.why}`);
  if (ev.sticks) tips.push(`Elettrodo incollato ${ev.sticks} volte: dopo l'innesco rialza subito a ~1× diametro.`);
  if (ev.touches) tips.push(`Contatti del tungsteno: ${ev.touches}.`);
  if (ev.backwards > 2) tips.push('Hai arretrato più volte durante l\'avanzamento.');
  if (ends > 10) tips.push(`Il cordone non copre tutto il giunto (${pct(ends, N)}% non saldato agli estremi).`);

  return {
    score, level, coverage, techPct: Math.round(techPct), paramPct: Math.round(paramPct), qualityPct: Math.round(qualityPct),
    defects, metrics, safety, tips, fillInfo, flags, cells,
    proc, passIdx: P.passIdx, isFinal, checks: P.checks, events: ev,
  };
}

export const LEVEL_TEXT = {
  B: 'B – elevato', C: 'C – intermedio', D: 'D – moderato', NC: 'Non conforme',
};
