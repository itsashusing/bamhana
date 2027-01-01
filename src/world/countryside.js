import * as THREE from 'three';
import { PLAY, ROAD_STYLE } from '../config.js';
import { instanced, place, finish, lambert } from './instancing.js';
import { crownGeometry, trunkGeometry } from './props.js';

/**
 * The countryside between and around the houses, as it is in winter in this part of UP:
 * rows of safeda (eucalyptus), shisham and neem along the roads, mango orchards at the
 * village edge, sugarcane and mustard fields (wheat is the green ground), tubewells by the
 * fields and uple (dung cake) stacks by the houses.
 * None of this is mapped: where each thing stands is made up, from the roads and houses.
 */
export function buildCountryside(scene, w, rnd, ground, keepOut = []) {
  const houses = w.houses.list;
  const cells = new Map();
  for (const h of houses) { const k = `${Math.floor(h.x / 50)},${Math.floor(h.z / 50)}`; cells.set(k, (cells.get(k) || 0) + 1); }
  /** houses in the 150 m block around x,z */
  const density = (x, z) => {
    const i = Math.floor(x / 50), j = Math.floor(z / 50);
    let n = 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) n += cells.get(`${i + a},${j + b}`) || 0;
    return n;
  };
  const inside = (x, z) => Math.abs(x) < PLAY - 20 && Math.abs(z) < PLAY - 20;
  // keepOut: landmarks (mandir maidan, Gopal Pur...) that are built from photos stay as they are
  const clearOf = (x, z, house, road) => inside(x, z) && !keepOut.some((p) => Math.hypot(p.x - x, p.z - z) < p.r)
    && !w.houses.near(x, z, house) && w.roads.nearest(x, z).m > road;

  const trees = { safeda: [], shisham: [], neem: [], aam: [] };
  roadsideTrees(w, rnd, density, clearOf, trees);
  const patches = cropPatches(w, rnd, density, clearOf);
  w.fields = patches;
  orchards(w, rnd, density, clearOf, trees, patches);
  plantTrees(scene, rnd, trees, w.obstacles);
  plantCrops(scene, rnd, ground, patches);
  tubewells(scene, rnd, clearOf, patches, w.obstacles);
  uple(scene, w, rnd, clearOf);
}

// ---------- trees along the roads ----------
function roadsideTrees(w, rnd, density, clearOf, trees) {
  for (const way of w.ways) {
    if (!way.k.startsWith('h_')) continue;
    const hw = (ROAD_STYLE[way.k] || { w: 4 }).w / 2;
    for (const side of [1, -1]) {
      let run = 0, stretchLeft = 0, kind = 'safeda', gap = false, next = 0;
      for (let i = 1; i < way.p.length; i++) {
        const a = way.p[i - 1], b = way.p[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (L < 0.5) continue;
        const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
        for (let t = next; t < L; t += 0) {
          if (stretchLeft <= 0) { // a new stretch of road: which trees, or none
            stretchLeft = 80 + rnd() * 140;
            const r = rnd();
            gap = r < 0.28;
            kind = r < 0.62 ? 'safeda' : r < 0.86 ? 'shisham' : 'neem';
          }
          const step = kind === 'safeda' ? 7 + rnd() * 4 : 10 + rnd() * 8;
          if (!gap) {
            const off = hw + 2.2 + rnd() * 1.8;
            const x = a[0] + ux * t + uz * off * side, z = a[1] + uz * t - ux * off * side;
            // not inside the village (that has its own trees), not on another road or house
            if (density(x, z) < 25 && clearOf(x, z, 4, 1.5) && rnd() > 0.08) trees[kind].push([x, z, rnd()]);
          }
          t += step; stretchLeft -= step; run += step;
          next = t - L;
        }
      }
    }
  }
}

// ---------- mango orchards near the village ----------
function orchards(w, rnd, density, clearOf, trees, patches) {
  let made = 0;
  for (let n = 0; n < 4000 && made < 14; n++) {
    const h = rnd.pick(w.houses.list);
    const an = rnd() * 6.28, d = 40 + rnd() * 90;
    const cx = h.x + Math.cos(an) * d, cz = h.z + Math.sin(an) * d;
    if (density(cx, cz) > 30 || !clearOf(cx, cz, 25, 15)) continue;
    if (patches.some((p) => Math.hypot(p.x - cx, p.z - cz) < p.r + 40)) continue;
    const cols = 4 + Math.floor(rnd() * 4), rows = 3 + Math.floor(rnd() * 3), gapM = 8 + rnd() * 2, rot = rnd() * 3.14;
    const c = Math.cos(rot), s = Math.sin(rot);
    let put = 0;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const lx = (i - (cols - 1) / 2) * gapM + (rnd() - 0.5) * 1.5, lz = (j - (rows - 1) / 2) * gapM + (rnd() - 0.5) * 1.5;
      const x = cx + lx * c - lz * s, z = cz + lx * s + lz * c;
      if (clearOf(x, z, 5, 3)) { trees.aam.push([x, z, rnd()]); put++; }
    }
    if (put > 6) { made++; patches.push({ x: cx, z: cz, r: Math.max(cols, rows) * gapM * 0.6, kind: 'aam' }); }
  }
}

/** Instanced trees of each kind. Safeda: tall pale trunk, narrow crown. Aam: dense dark dome. */
function plantTrees(scene, rnd, trees, obs) {
  const leaf = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const crowns = [crownGeometry(3), crownGeometry(8), crownGeometry(13)];
  const trunkGeo = trunkGeometry();
  const make = (list, trunkCol, fn) => {
    if (!list.length) return;
    const trunk = instanced(scene, trunkGeo, lambert(trunkCol), list.length, true);
    const cr = crowns.map((g) => instanced(scene, g, leaf, list.length, true));
    for (const t of list) fn(trunk, cr[Math.floor(t[2] * 3) % 3], t);
    const tr = { 0xd8d0c0: 0.18, 0x5e4630: 0.27, 0x4e3a28: 0.36, 0x4a3424: 0.4 }[trunkCol] || 0.3; // trunk radius (the scale each kind uses)
    for (const t of list) obs.add(t[0], t[1], tr);
    finish(trunk); cr.forEach(finish);
  };
  const SAFEDA = [0x6f8f5a, 0x7b9a63, 0x66855a];
  make(trees.safeda, 0xd8d0c0, (trunk, cr, [x, z, r]) => {
    const h = 10 + r * 6, cw = 1.6 + r * 1.2;
    place(trunk, x, 0, z, r * 6, 0.5, h * 0.82, 0.5);
    place(cr, x, h * 0.72, z, r * 6, cw, h * 0.32, cw, SAFEDA[Math.floor(r * 3) % 3]);
  });
  const SHISHAM = [0x557a33, 0x4c7030, 0x608a3a];
  make(trees.shisham, 0x5e4630, (trunk, cr, [x, z, r]) => {
    const h = 5 + r * 3, cw = 2.8 + r * 1.6;
    place(trunk, x, 0, z, r * 6, 0.8, h * 0.75, 0.8);
    place(cr, x, h * 0.85, z, r * 6, cw, cw * 0.8, cw, SHISHAM[Math.floor(r * 3) % 3]);
  });
  const NEEM = [0x4a7a2c, 0x3f6e28, 0x55852f];
  make(trees.neem, 0x4e3a28, (trunk, cr, [x, z, r]) => {
    const h = 6 + r * 3, cw = 3.6 + r * 2;
    place(trunk, x, 0, z, r * 6, 1.1, h * 0.6, 1.1);
    place(cr, x, h * 0.72, z, r * 6, cw, cw * 0.7, cw, NEEM[Math.floor(r * 3) % 3]);
  });
  const AAM = [0x2f5a26, 0x2a5022, 0x37632b];
  make(trees.aam, 0x4a3424, (trunk, cr, [x, z, r]) => {
    const h = 4.5 + r * 2.5, cw = 3.4 + r * 1.4;
    place(trunk, x, 0, z, r * 6, 1.2, h * 0.45, 1.2);
    place(cr, x, h * 0.62, z, r * 6, cw, cw * 0.75, cw, AAM[Math.floor(r * 3) % 3]);
  });
}

// ---------- fields ----------
/** Where roads meet or end: the ends of every road and points two roads share. */
function junctions(w) {
  if (w._junctions) return w._junctions;
  const seen = new Map(), out = [];
  for (const way of w.ways) if (way.k.startsWith('h_')) way.p.forEach((q, i) => {
    const k = Math.round(q[0]) + ',' + Math.round(q[1]);
    const n = (seen.get(k) || 0) + 1;
    seen.set(k, n);
    if (i === 0 || i === way.p.length - 1 || n === 2) out.push(q);
  });
  return (w._junctions = out);
}

function cropPatches(w, rnd, density, clearOf) {
  const out = [];
  const roads = w.ways.filter((x) => x.k.startsWith('h_'));
  for (let n = 0; n < 3000 && out.length < 110; n++) {
    const way = rnd.pick(roads), i = 1 + Math.floor(rnd() * (way.p.length - 1));
    const a = way.p[i - 1], b = way.p[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 5) continue;
    const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, t = rnd() * L, side = rnd() < 0.5 ? 1 : -1;
    const len = 26 + rnd() * 24, wid = 16 + rnd() * 18;
    const off = (ROAD_STYLE[way.k] || { w: 4 }).w / 2 + 7 + wid / 2 + rnd() * 40;
    const x = a[0] + ux * t + uz * off * side, z = a[1] + uz * t - ux * off * side;
    if (density(x, z) > 40) continue;
    // the whole patch must be free, checked every ~3 m (corners alone let a road cut through,
    // user 2027-01-01), and a field stays well back from the roads so a crossing stays open
    let ok = true;
    const nl = Math.ceil(len / 3), nw = Math.ceil(wid / 3);
    for (let p = 0; p <= nl && ok; p++) for (let q = 0; q <= nw; q++) {
      const a = (p / nl - 0.5) * len, c = (q / nw - 0.5) * wid;
      const px = x + ux * a + uz * c, pz = z + uz * a - ux * c;
      if (!clearOf(px, pz, 6, 6)) { ok = false; break; }
    }
    if (ok && junctions(w).some(([jx, jz]) => Math.hypot(jx - x, jz - z) < Math.hypot(len, wid) / 2 + 20)) ok = false;
    const r = Math.hypot(len, wid) / 2;
    if (!ok || out.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + r + 2)) continue;
    const k = rnd();
    out.push({ x, z, len, wid, ux, uz, r, kind: k < 0.4 ? 'ganna' : k < 0.75 ? 'sarson' : 'gehun' });
  }
  return out;
}

function tuftGeometry(h, r, bottom, top) {
  const g = new THREE.ConeGeometry(r, h, 5, 2, true).translate(0, h / 2, 0).toNonIndexed();
  const p = g.attributes.position, c = [], B = new THREE.Color(bottom), T = new THREE.Color(top), C = new THREE.Color();
  for (let i = 0; i < p.count; i++) { C.copy(B).lerp(T, Math.min(1, p.getY(i) / h)); c.push(C.r, C.g, C.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.computeVertexNormals();
  return g;
}

function plantCrops(scene, rnd, ground, patches) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const fields = patches.filter((p) => p.kind !== 'aam');
  const count = (kind, sp) => fields.filter((p) => p.kind === kind).reduce((n, p) => n + Math.ceil(p.len / sp) * Math.ceil(p.wid / sp), 0);
  const GANNA = 1.1, SARSON = 1.0;
  const ganna = instanced(scene, tuftGeometry(2.7, 0.45, 0x3d5a22, 0x8fb04a), mat, count('ganna', GANNA), false);
  const sarson = instanced(scene, tuftGeometry(1.0, 0.32, 0x5a7a2e, 0xf0d43a), mat, count('sarson', SARSON), false);
  for (const f of fields) {
    const ang = Math.atan2(f.uz, f.ux);
    if (f.kind === 'gehun') { ground.paintPatch(f.x, f.z, f.len, f.wid, ang, '#7fb543', 'rgba(60,90,30,.25)'); continue; }
    const ganna_ = f.kind === 'ganna', sp = ganna_ ? GANNA : SARSON, mesh = ganna_ ? ganna : sarson;
    ground.paintPatch(f.x, f.z, f.len, f.wid, ang, ganna_ ? '#4d6b2a' : '#cdb83a');
    for (let a = -f.len / 2 + sp / 2; a < f.len / 2; a += sp) for (let b = -f.wid / 2 + sp / 2; b < f.wid / 2; b += sp) {
      const x = f.x + f.ux * a + f.uz * b + (rnd() - 0.5) * 0.3, z = f.z + f.uz * a - f.ux * b + (rnd() - 0.5) * 0.3;
      const s = 0.8 + rnd() * 0.4;
      place(mesh, x, 0, z, rnd() * 6, s, s * (0.85 + rnd() * 0.3), s);
    }
  }
  finish(ganna);
  finish(sarson);
}

// ---------- tubewells by the fields ----------
function tubewells(scene, rnd, clearOf, patches, obs) {
  const spots = [];
  for (const f of patches) {
    if (f.kind === 'aam' || rnd() > 0.3) continue;
    // at a corner of the field, just outside it
    const a = (rnd() < 0.5 ? 1 : -1) * (f.len / 2 + 3), b = (rnd() < 0.5 ? 1 : -1) * (f.wid / 2 - 2);
    const x = f.x + f.ux * a + f.uz * b, z = f.z + f.uz * a - f.ux * b;
    if (clearOf(x, z, 5, 2)) spots.push([x, z, Math.atan2(-f.uz, f.ux)]);
  }
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const room = instanced(scene, box, lambert(0xa9553a), spots.length, true);
  const roof = instanced(scene, box, lambert(0x9a948a), spots.length, true);
  const door = instanced(scene, box, lambert(0x2f5f7a), spots.length, false);
  const hauz = instanced(scene, box, lambert(0x8c8478), spots.length, true);
  const water = instanced(scene, box, new THREE.MeshLambertMaterial({ color: 0x4d7f99 }), spots.length, false);
  const pipe = instanced(scene, new THREE.CylinderGeometry(0.09, 0.09, 1, 8).rotateX(Math.PI / 2).translate(0, 0, 0.5), lambert(0x3a3a3a), spots.length, false);
  for (const [x, z, r] of spots) {
    const c = Math.cos(r), s = Math.sin(r);
    const at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    place(room, x, 0, z, r, 2.6, 2.2, 2.2);
    place(roof, x, 2.2, z, r, 2.9, 0.15, 2.5);
    const [dx, dz] = at(0, 1.11);
    place(door, dx, 0, dz, r, 0.8, 1.7, 0.04);
    const [hx, hz] = at(0, 2.4);
    place(hauz, hx, 0, hz, r, 1.8, 0.55, 1.4);
    obs.add(x, z, 1.5); obs.add(hx, hz, 1.0);
    place(water, hx, 0.46, hz, r, 1.5, 0.05, 1.1);
    const [px, pz] = at(0, 1.1);
    place(pipe, px, 0.95, pz, r, 1, 1, 0.9);
  }
  [room, roof, door, hauz, water, pipe].forEach(finish);
}

// ---------- uple (dung cakes) stacked by the houses ----------
function uple(scene, w, rnd, clearOf) {
  const list = [];
  for (const h of w.houses.list) {
    if (rnd() > 0.07) continue;
    const an = rnd() * 6.28, d = h.r + 2.5 + rnd() * 3, x = h.x + Math.cos(an) * d, z = h.z + Math.sin(an) * d;
    if (clearOf(x, z, 1.8, 2)) list.push([x, z, rnd()]);
  }
  // a bitaura: a dome of stacked uple, plastered over with dung, the top a little pointed
  const geo = new THREE.SphereGeometry(1, 9, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, Math.pow(p.getY(i), 0.8));
  geo.computeVertexNormals();
  const stack = instanced(scene, geo, lambert(0x7a5a3c), list.length, true);
  for (const [x, z, r] of list) { const s = 1 + r * 0.6; w.obstacles.add(x, z, s * 0.9); place(stack, x, 0, z, r * 6, s, s * 1.6, s, r < 0.5 ? 0x7a5a3c : 0x6e5236); }
  finish(stack);
}
