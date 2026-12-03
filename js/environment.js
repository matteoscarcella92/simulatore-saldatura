// =====================================================================
//  Officina di saldatura: cabina con tende, banco, generatori, bombole,
//  aspirazione fumi, cartelli. Geometria leggera per Quest 3.
// =====================================================================
import * as THREE from 'three';
import * as TX from './textures.js';

export const TABLE_Z = -0.62;      // centro banco
export const DEFAULT_TABLE_Y = 0.86;

function blobShadow(w, d, opacity = 0.5) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 4, 32, 32, 32);
  g.addColorStop(0, `rgba(0,0,0,${opacity})`); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

function cylinder(r, h, mat, seg = 16) {
  return new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat);
}

export function buildEnvironment(scene, envMap) {
  const mats = {
    floor: new THREE.MeshLambertMaterial({ map: TX.concreteTexture() }),
    wall: new THREE.MeshLambertMaterial({ map: TX.wallTexture() }),
    ceiling: new THREE.MeshBasicMaterial({ color: 0x5c5f62 }),
    curtain: new THREE.MeshLambertMaterial({ map: TX.curtainTexture(), side: THREE.DoubleSide }),
    tableTop: new THREE.MeshStandardMaterial({ map: TX.tableTopTexture(), roughness: 0.7, metalness: 0.6, envMap }),
    darkSteel: new THREE.MeshStandardMaterial({ color: 0x2c3035, roughness: 0.6, metalness: 0.7, envMap }),
    paintBlue: new THREE.MeshStandardMaterial({ color: 0x1f4e8c, roughness: 0.5, metalness: 0.2, envMap }),
    paintOrange: new THREE.MeshStandardMaterial({ color: 0xd8641c, roughness: 0.5, metalness: 0.2, envMap }),
    paintYellow: new THREE.MeshStandardMaterial({ color: 0xe8b40c, roughness: 0.5, metalness: 0.2, envMap }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.9, metalness: 0 }),
    plate: new THREE.MeshStandardMaterial({ map: TX.steelTexture(), roughness: 0.72, metalness: 0.45, envMap, envMapIntensity: 0.45 }),
    plateGround: new THREE.MeshStandardMaterial({ map: TX.groundSteelTexture(), color: 0x9a9fa5, roughness: 0.4, metalness: 0.85, envMap, envMapIntensity: 0.45 }),
    light: new THREE.MeshBasicMaterial({ color: 0xfafcff }),
  };
  mats.plate.map.repeat.set(1 / 80, 1 / 80);
  mats.tableTop.map.repeat.set(2, 1.33);
  mats.plateGround.map.repeat.set(1 / 60, 1 / 10);

  const root = new THREE.Group();
  scene.add(root);

  // ---------- stanza ----------
  const RW = 9, RD = 8, RH = 4;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(RW, RD), mats.floor);
  floor.rotation.x = -Math.PI / 2; floor.position.z = -1;
  mats.floor.map.repeat.set(RW / 2, RD / 2);
  root.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(RW, RD), mats.ceiling);
  ceil.rotation.x = Math.PI / 2; ceil.position.set(0, RH, -1);
  root.add(ceil);
  const wallDefs = [
    [RW, 0, -1 - RD / 2, 0], [RW, 0, -1 + RD / 2, Math.PI],
    [RD, -RW / 2, -1, Math.PI / 2], [RD, RW / 2, -1, -Math.PI / 2],
  ];
  for (const [w, x, z, ry] of wallDefs) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, RH), mats.wall.clone());
    m.material.map = mats.wall.map.clone(); m.material.map.needsUpdate = true;
    m.material.map.repeat.set(w / 3, RH / 3 * 0.75);
    m.position.set(x, RH / 2, z); m.rotation.y = ry;
    root.add(m);
  }
  // linee gialle a pavimento (zona di lavoro)
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xd9a400 });
  for (const [w, d, x, z] of [[3.2, 0.06, 0, -2.05], [0.06, 2.6, -1.6, -0.78], [0.06, 2.6, 1.6, -0.78]]) {
    const l = new THREE.Mesh(new THREE.PlaneGeometry(w, d), lineMat);
    l.rotation.x = -Math.PI / 2; l.position.set(x, 0.002, z);
    root.add(l);
  }
  // plafoniere
  for (const [x, z] of [[-2, -1], [2, -1], [0, -3.2], [0, 1.4]]) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.06, 0.22), mats.light);
    f.position.set(x, RH - 0.05, z);
    root.add(f);
  }

  // ---------- cabina con tende ignifughe ----------
  const curtH = 1.9, curtY = 0.25 + curtH / 2;
  const frameMat = mats.paintYellow;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(3.2, curtH), mats.curtain);
  back.position.set(0, curtY, -2.0); root.add(back);
  for (const sx of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.PlaneGeometry(2.4, curtH), mats.curtain);
    side.rotation.y = Math.PI / 2; side.position.set(sx * 1.6, curtY, -0.8);
    root.add(side);
  }
  for (const [x, z] of [[-1.6, -2], [1.6, -2], [-1.6, 0.4], [1.6, 0.4]]) {
    const p = cylinder(0.025, 2.2, frameMat, 8); p.position.set(x, 1.1, z); root.add(p);
  }
  for (const [w, x, z, ry] of [[3.2, 0, -2, 0], [2.4, -1.6, -0.8, Math.PI / 2], [2.4, 1.6, -0.8, Math.PI / 2]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, 0.04), frameMat);
    b.position.set(x, 2.18, z); b.rotation.y = ry; root.add(b);
  }

  // ---------- cartelli ----------
  const signs = [['mask', -0.9], ['gloves', -0.45], ['warn', 0.45], ['fire', 0.9]];
  for (const [k, x] of signs) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.4), new THREE.MeshLambertMaterial({ map: TX.signTexture(k) }));
    s.position.set(x, 1.75, -1.98); root.add(s);
  }

  // ---------- banco di saldatura (in un gruppo regolabile in altezza) ----------
  const work = new THREE.Group();
  root.add(work);
  const TW = 1.2, TD = 0.8, TT = 0.04;
  const top = new THREE.Mesh(new THREE.BoxGeometry(TW, TT, TD), [mats.darkSteel, mats.darkSteel, mats.tableTop, mats.darkSteel, mats.darkSteel, mats.darkSteel]);
  top.position.set(0, -TT / 2, TABLE_Z);
  work.add(top);
  const legs = new THREE.Group();
  for (const [x, z] of [[-0.52, -0.33], [0.52, -0.33], [-0.52, 0.33], [0.52, 0.33]]) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.4, 0.06), mats.darkSteel);
    l.position.set(x, -0.7 - TT, TABLE_Z + z); legs.add(l);
  }
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.02, 0.66), mats.darkSteel);
  shelf.position.set(0, -0.6, TABLE_Z); legs.add(shelf);
  work.add(legs);
  // morsetto di massa sul banco
  const clamp = new THREE.Group();
  const cb = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.025, 0.03), mats.paintBlue);
  const cj = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.04, 0.035), mats.darkSteel);
  cj.position.x = -0.04; clamp.add(cb, cj);
  clamp.position.set(0.5, 0.015, TABLE_Z + 0.25);
  work.add(clamp);
  // martellina e spazzola sul banco
  const hammer = new THREE.Group();
  const hh = cylinder(0.012, 0.25, new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 0.8 }), 8);
  hh.rotation.z = Math.PI / 2; hammer.add(hh);
  const hd = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.15, 0.02), mats.darkSteel);
  hd.position.x = 0.13; hammer.add(hd);
  hammer.rotation.x = Math.PI / 2; hammer.position.set(-0.42, 0.012, TABLE_Z + 0.22);
  work.add(hammer);
  const brush = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, 0.04), new THREE.MeshStandardMaterial({ color: 0x6b4a2a, roughness: 0.9 }));
  brush.position.set(-0.4, 0.013, TABLE_Z + 0.32); brush.rotation.y = 0.3;
  work.add(brush);
  const tableShadow = blobShadow(1.6, 1.2, 0.55);
  tableShadow.position.set(0, 0.003, TABLE_Z); root.add(tableShadow);

  // ---------- generatori ----------
  const machines = new THREE.Group();
  root.add(machines);
  function machine(w, h, d, mat, title, lines, x, z, ry = -0.35) {
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    box.position.y = h / 2; g.add(box);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.85, h * 0.55), new THREE.MeshBasicMaterial({ map: TX.machinePanelTexture(title, lines) }));
    p.position.set(0, h * 0.55, d / 2 + 0.002); g.add(p);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, 0.025, 0.03), mats.rubber);
    handle.position.set(0, h + 0.03, 0); g.add(handle);
    g.position.set(x, 0, z); g.rotation.y = ry;
    const sh = blobShadow(w * 1.6, d * 1.6, 0.5); sh.position.y = 0.003; g.add(sh);
    machines.add(g);
    return g;
  }
  // carrello con generatore MAG + trainafilo
  const cart = machine(0.34, 0.55, 0.6, mats.paintBlue, 'INVERTER MIG/MAG', ['24.0V', 'trainafilo 4 rulli'], 1.05, -0.95, -0.5);
  const feeder = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.5), mats.paintBlue);
  feeder.position.set(0, 0.72, 0); cart.add(feeder);
  const bobbin = cylinder(0.14, 0.08, mats.darkSteel, 20); bobbin.rotation.z = Math.PI / 2; bobbin.position.set(0.16, 0.74, 0); cart.add(bobbin);
  // generatore MMA/TIG
  machine(0.24, 0.38, 0.5, mats.paintOrange, 'INVERTER MMA/TIG', ['110A', 'CC / HF / post-gas'], 0.95, -0.25, -0.9);

  // ---------- bombole (colori secondo UNI EN 1089-3) ----------
  function cylinderBottle(bodyColor, shoulderColor, x, z, label) {
    const g = new THREE.Group();
    const body = cylinder(0.11, 1.3, new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.45, metalness: 0.3, envMap }), 18);
    body.position.y = 0.65; g.add(body);
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: shoulderColor, roughness: 0.45, metalness: 0.3, envMap }));
    sh.position.y = 1.3; g.add(sh);
    const v = cylinder(0.025, 0.08, new THREE.MeshStandardMaterial({ color: 0xb08d3c, roughness: 0.3, metalness: 1, envMap }), 10);
    v.position.y = 1.44; g.add(v);
    const reg = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshStandardMaterial({ color: 0xc9c9c9, roughness: 0.3, metalness: 0.9, envMap }));
    reg.position.set(0.05, 1.47, 0); g.add(reg);
    g.position.set(x, 0, z); g.userData.label = label;
    machines.add(g);
    return g;
  }
  cylinderBottle(0x7a7a7a, 0x4fbf3a, 1.35, -1.55, 'Ar + CO₂ (M21)');     // spalla verde brillante
  cylinderBottle(0x7a7a7a, 0x1e5a2c, 1.1, -1.75, 'Argon');              // spalla verde scuro
  // carrello ossiacetilenico
  cylinderBottle(0x1d1f22, 0xf2f2f2, -1.2, -1.45, 'Ossigeno');          // spalla bianca
  cylinderBottle(0x6e1f1f, 0x6e1f1f, -0.95, -1.5, 'Acetilene');          // marrone
  const chain = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.006, 4, 24), mats.darkSteel);
  chain.rotation.x = Math.PI / 2; chain.scale.set(1.6, 1, 1); chain.position.set(-1.07, 1.0, -1.47);
  machines.add(chain);

  // ---------- braccio di aspirazione fumi ----------
  const arm = new THREE.Group();
  const tubeMat = new THREE.MeshStandardMaterial({ color: 0xd0d3d6, roughness: 0.6, metalness: 0.4, envMap });
  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.2, 2.6, -1.95), new THREE.Vector3(1.15, 1.8, -1.3),
    new THREE.Vector3(0.85, 1.2, -0.85), new THREE.Vector3(0.62, 1.07, -0.6),
  ]);
  arm.add(new THREE.Mesh(new THREE.TubeGeometry(path, 24, 0.055, 10), tubeMat));
  const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.16, 0.14, 16, 1, true), mats.paintYellow);
  hood.position.set(0.56, 1.02, -0.55); hood.rotation.x = -0.3; hood.rotation.z = 0.9;
  hood.material.side = THREE.DoubleSide;
  arm.add(hood);
  root.add(arm);
  const duct = cylinder(0.08, 1.4, tubeMat, 12); duct.position.set(1.2, 3.3, -1.95); root.add(duct);

  // ---------- estintore ----------
  const ext = new THREE.Group();
  const eb = cylinder(0.08, 0.5, new THREE.MeshStandardMaterial({ color: 0xc4141b, roughness: 0.35, metalness: 0.2, envMap }), 16);
  eb.position.y = 0.25; ext.add(eb);
  const eh = cylinder(0.02, 0.08, mats.rubber, 8); eh.position.y = 0.54; ext.add(eh);
  ext.position.set(-1.45, 0, 0.2);
  root.add(ext);

  // ---------- luci ----------
  const hemi = new THREE.HemisphereLight(0xe8eef8, 0x4a4238, 1.1);
  root.add(hemi);
  const dir = new THREE.DirectionalLight(0xffffff, 1.4);
  dir.position.set(0.6, 3.5, 0.8);
  dir.target.position.set(0, 0.8, TABLE_Z);
  root.add(dir, dir.target);

  return {
    root, work, mats, hemi, dir,
    setTableHeight(y) { work.position.y = y; },
  };
}
