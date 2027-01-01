import * as THREE from 'three';
import { tiling } from './textures.js';
import { ROAD_STYLE } from '../config.js';
import { splitAlong, clearRoads } from './data.js';

/*
 * Gopal Pur: where road 18 reaches the first houses. Built from the user's five Street View
 * photos (docs/gopalpur-photos.md, reference only). Each house below is the footprint nearest
 * to a point picked from where the camera stood and looked; which footprint is which is a best guess.
 */

const BRICK = 0xb5553a;
const SPOTS = {
  // photo 1 (796,672 looking NE) and photo 7 (same spot looking ENE)
  whiteVerandah: [772, 678], brickTall: [776, 630], blueRoom: [808, 652], mintHouse: [821, 667], brickEnd: [822, 675], brickBack: [827, 647],
  brickMural: [797, 679], brickMural2: [804.5, 683],
  // photo 2 (799,620)
  pink: [780, 608],
  // photos 8 and 9 (803,606 looking W at the pink house, then N up the kharanja lane)
  tinShed: [790.7, 594.7], thatchHut: [805, 583], brickRight: [813, 602.6],
  // photo 3 (826,593)
  whiteGateA: [847, 585], whiteGateB: [830, 571], cream: [826, 599],
  // photo 4 (901,612 looking W)
  lavender: [882, 608], oldTiledA: [875, 631], oldTiledB: [857, 630],
  // photo 5 (909,605 looking NE)
  brickFlat: [889, 576], orange: [953, 617],
  // photo 6 (784,765 looking N up road 18, before Gopal Pur)
  laneShop: [772, 753], whiteTwo: [770, 744], beigeRoom: [763, 730],
};

const segDist = (x, z, a, b) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
};

const nearest = (houses, [x, z], max = 18) => {
  let best = null, bd = max;
  for (const h of houses) { const d = Math.hypot(h.x - x, h.z - z); if (d < bd) { bd = d; best = h; } }
  return best;
};

export function prepareGopalpur(place, houses, ways) {
  const H = {};
  const plain = { hut: false, gable: false, roof: undefined, parapet: undefined, kiosk: false, tank: false };
  const set = (key, look) => { const h = nearest(houses, SPOTS[key]); if (h && !h.kit) { Object.assign(h, plain, look, { kit: key }); H[key] = h; } };
  set('whiteVerandah', { col: 0xeeeae0, h: 2.9, floors: 1, parapet: false });
  set('brickTall', { col: BRICK, h: 6.2, floors: 2, tank: true });
  set('blueRoom', { col: 0x8fcfd6, h: 2.7, floors: 1, parapet: false });
  set('mintHouse', { col: 0xdfe8dc, h: 3.1, floors: 1 });
  set('brickEnd', { col: BRICK, h: 3.6, floors: 1 });
  set('brickMural', { col: BRICK, h: 3.6, floors: 1, parapet: false });
  set('brickMural2', { col: BRICK, h: 3.6, floors: 1, parapet: false });
  set('brickBack', { col: BRICK, h: 3.6, floors: 1 });
  set('pink', { col: 0xf2b4ab, h: 6.4, floors: 2, tank: true });
  set('tinShed', { col: BRICK, h: 2.9, floors: 1, parapet: false });
  set('thatchHut', { col: 0xa98a64, h: 2.3, floors: 1, hut: true, gable: true });
  set('brickRight', { col: BRICK, h: 3.2, floors: 1 });
  set('whiteGateA', { col: 0xf3f1ea, h: 3.3, floors: 1 });
  set('whiteGateB', { col: 0xf3f1ea, h: 3.3, floors: 1 });
  set('cream', { col: 0xefe1bf, h: 6.2, floors: 2 });
  set('lavender', { col: 0xe2cbe8, h: 3.4, floors: 1 });
  set('oldTiledA', { col: BRICK, h: 2.8, floors: 1, parapet: false });
  set('oldTiledB', { col: BRICK, h: 2.8, floors: 1, parapet: false });
  set('brickFlat', { col: BRICK, h: 3.2, floors: 1, tank: true });
  set('orange', { col: 0xf08c3c, h: 3.6, floors: 1 });
  set('laneShop', { col: BRICK, h: 3.4, floors: 1, parapet: false, plain: true }); // photo 6: bare brick, no windows
  set('whiteTwo', { col: 0xf1efe8, h: 6.3, floors: 2, tank: true });
  set('beigeRoom', { col: 0xcdb596, h: 2.9, floors: 1 });

  // (user, 2027-01-01, Street View from the photo 3 spot looking ENE) a brick-paved lane runs from the
  // road 17 corner east to road 16. OSM doesn't have it and a merged footprint covers it: add it, cut the footprint.
  const lane = { k: 'h_service', kit: true, p: [[818, 590], [826, 593], [905, 580]] };
  ways.push(lane);
  splitAlong(houses, lane.p[1], lane.p[2], ROAD_STYLE.h_service.w / 2 + 0.8);
  clearRoads(houses, [lane]);
  const noTrees = [];
  for (let i = 1; i < lane.p.length; i++) {
    const [a, b] = [lane.p[i - 1], lane.p[i]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4);
    for (let k = 0; k <= n; k++) noTrees.push({ x: a[0] + ((b[0] - a[0]) * k) / n, z: a[1] + ((b[1] - a[1]) * k) / n, r: 5 });
  }
  return { noTrees, build: (scene, world) => buildGopalpur(scene, world, H, ways, lane) };
}

/* ---------- small helpers ---------- */

const matCache = new Map();
const M = (c) => matCache.get(c) || matCache.set(c, new THREE.MeshLambertMaterial({ color: c })).get(c);

function nearestRoad(ways, x, z) {
  let best = { d: Infinity, q: [x, z - 1] };
  for (const w of ways) {
    if (!w.k.startsWith('h_')) continue;
    for (let i = 1; i < w.p.length; i++) {
      const a = w.p[i - 1], b = w.p[i], dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L));
      const q = [a[0] + t * dx, a[1] + t * dz], d = Math.hypot(q[0] - x, q[1] - z);
      if (d < best.d) best = { d, q };
    }
  }
  return best;
}

/**
 * The wall of house h that faces the nearest lane: its middle m, outward normal n, length L.
 * at(u, w, y) = a world point u metres along the wall and w metres out from it.
 */
function face(h, ways, toward) {
  const q = toward || nearestRoad(ways, h.x, h.z).q, p = h.p, n = p.length;
  let best = null, bs = -Infinity;
  for (let i = 0; i < n; i++) {
    const a = p[i], b = p[(i + 1) % n], ex = b[0] - a[0], ez = b[1] - a[1], L = Math.hypot(ex, ez);
    if (L < 1.5) continue;
    let nx = ez / L, nz = -ex / L;
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    if ((mx - h.x) * nx + (mz - h.z) * nz < 0) { nx = -nx; nz = -nz; }
    const tx = q[0] - mx, tz = q[1] - mz, tl = Math.hypot(tx, tz) || 1;
    const score = (tx * nx + tz * nz) / tl + L * 0.02;
    if (score > bs) { bs = score; best = { mx, mz, nx, nz, L }; }
  }
  const f = best;
  f.yaw = Math.atan2(f.nx, f.nz); // local +z = outward, local +x along the wall
  f.at = (u, w, y = 0) => [f.mx + f.nz * u + f.nx * w, y, f.mz - f.nx * u + f.nz * w];
  return f;
}

function kit(scene) {
  const g = new THREE.Group();
  scene.add(g);
  const add = (geo, col, [x, y, z], yaw = 0, tilt = 0, shadow = true) => {
    const m = new THREE.Mesh(geo, M(col));
    m.position.set(x, y, z);
    m.rotation.set(tilt, yaw, 0, 'YXZ');
    m.castShadow = shadow; m.receiveShadow = true;
    g.add(m);
    return m;
  };
  const box = (w, h, d, col, p, yaw, tilt) => add(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), col, p, yaw, tilt);
  const cyl = (r0, r1, h, col, p, seg = 8) => add(new THREE.CylinderGeometry(r0, r1, h, seg).translate(0, h / 2, 0), col, p);
  return { g, add, box, cyl };
}

/* ---------- the pieces seen in the photos ---------- */

/** A sloped roof (tin or khaprail) out from the wall on posts. */
function verandah(K, f, { depth = 2.6, hi = 2.7, lo = 2.1, col = 0x8d8f90, post = 0x6b4a2e, brickPosts = false, len = f.L }) {
  const tilt = Math.atan2(hi - lo, depth), slope = Math.hypot(depth + 0.3, hi - lo);
  K.box(len + 0.4, 0.06, slope, col, f.at(0, depth / 2, (hi + lo) / 2 - 0.03), f.yaw, tilt);
  const n = Math.max(2, Math.round(len / 2.6) + 1);
  for (let i = 0; i < n; i++) {
    const u = -len / 2 + 0.2 + ((len - 0.4) * i) / (n - 1);
    if (brickPosts) K.box(0.38, lo, 0.38, BRICK, f.at(u, depth - 0.1), f.yaw);
    else K.cyl(0.06, 0.07, lo, post, f.at(u, depth - 0.1), 6);
  }
}

/** Wooden / bamboo fence along the lane: posts with two rails. */
function fence(K, f, w, len, col = 0x8a6a45) {
  const n = Math.max(2, Math.round(len / 1.8) + 1);
  for (let i = 0; i < n; i++) K.cyl(0.05, 0.06, 1.15 + (i % 3) * 0.08, col, f.at(-len / 2 + (len * i) / (n - 1), w), 5);
  for (const y of [0.45, 0.95]) K.box(len, 0.06, 0.06, col, f.at(0, w, y), f.yaw);
}

function bigTree(K, [x, z], { r = 7, h = 5, chabutra = 0 } = {}) {
  K.cyl(0.55, 0.85, h, 0x4f3a28, [x, 0, z], 8);
  K.add(new THREE.CylinderGeometry(0.25, 0.4, 3, 6).translate(0, 1.5, 0).rotateZ(0.8), 0x4f3a28, [x, h - 1, z]);
  K.add(new THREE.CylinderGeometry(0.25, 0.4, 3, 6).translate(0, 1.5, 0).rotateZ(-0.7), 0x4f3a28, [x, h - 1.2, z], 1.2);
  const leaf = new THREE.MeshLambertMaterial({ color: 0x46702c, flatShading: true });
  for (const [dx, dy, dz, s] of [[0, 1.6, 0, 1], [0.6, 0.9, 0.3, 0.75], [-0.6, 1, -0.2, 0.8], [0.1, 1, 0.65, 0.7], [-0.2, 1.1, -0.65, 0.7], [0.1, 2.3, 0.1, 0.6]]) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r * 0.55 * s, 1), leaf);
    m.position.set(x + dx * r, h + dy * r * 0.35, z + dz * r);
    m.scale.y = 0.7;
    m.castShadow = true;
    K.g.add(m);
  }
  if (chabutra) {
    K.box(chabutra, 0.5, chabutra, 0xe4e1d8, [x, 0, z]);
    K.box(chabutra + 0.3, 0.08, chabutra + 0.3, 0xd2cfc6, [x, 0.5, z]);
  }
}

function cow(K, [x, z], yaw, col = 0x3e2b20) {
  const p = (u, y, w) => [x + Math.cos(yaw) * u + Math.sin(yaw) * w, y, z - Math.sin(yaw) * u + Math.cos(yaw) * w];
  K.box(0.55, 0.6, 1.4, col, p(0, 0.65, 0), yaw);
  K.box(0.32, 0.36, 0.5, col, p(0, 1.05, -0.85), yaw, -0.4);
  for (const [u, w] of [[-0.18, -0.5], [0.18, -0.5], [-0.18, 0.5], [0.18, 0.5]]) K.box(0.12, 0.66, 0.12, col, p(u, 0, w), yaw);
  K.box(0.05, 0.12, 0.05, 0xd8cfbf, p(-0.1, 1.38, -0.95), yaw);
  K.box(0.05, 0.12, 0.05, 0xd8cfbf, p(0.1, 1.38, -0.95), yaw);
}

function brickPile(K, [x, z], yaw) {
  for (let r = 0; r < 4; r++) for (let i = 0; i < 4 - r; i++) K.box(1.0, 0.24, 0.5, r % 2 ? 0xa34a30 : 0xb8573a, [x + Math.cos(yaw) * (i - (3 - r) / 2) * 0.55, r * 0.24, z - Math.sin(yaw) * (i - (3 - r) / 2) * 0.55], yaw + (r % 2) * 0.05);
}

function banana(K, [x, z], s = 1) {
  K.cyl(0.12 * s, 0.18 * s, 2.2 * s, 0x7d8a3a, [x, 0, z], 6);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const leaf = new THREE.BoxGeometry(0.45 * s, 0.02, 1.7 * s).translate(0, 0, -0.85 * s);
    K.add(leaf, i % 2 ? 0x5d9a3a : 0x6fae44, [x, 2.1 * s, z], a, 0.5);
  }
}

function pot(K, [x, y, z], plant = 0x4f8a35) {
  K.cyl(0.2, 0.14, 0.35, 0xb5633d, [x, y, z], 8);
  K.add(new THREE.IcosahedronGeometry(0.28, 0), plant, [x, y + 0.55, z]);
}

function cycle(K, f, u, w) {
  const at = (du) => f.at(u + du, w, 0);
  for (const du of [-0.5, 0.5]) { const [x, , z] = at(du); K.add(new THREE.TorusGeometry(0.33, 0.025, 4, 14), 0x1c1c1c, [x, 0.36, z], f.yaw + Math.PI / 2); }
  const [x, , z] = at(0);
  K.box(1.0, 0.04, 0.04, 0xb0204a, [x, 0.6, z], f.yaw);
  K.box(0.22, 0.05, 0.1, 0x111111, f.at(u - 0.25, w, 0.82), f.yaw);
  K.box(0.5, 0.03, 0.03, 0x999999, f.at(u + 0.45, w, 0.95), f.yaw + Math.PI / 2);
}

function handPump(K, [x, z], yaw) {
  K.box(1.4, 0.15, 1.4, 0xb7b2a8, [x, 0, z], yaw);
  K.cyl(0.07, 0.09, 0.95, 0x3d4a3d, [x, 0.15, z], 8);
  K.cyl(0.11, 0.11, 0.3, 0x3d4a3d, [x, 0.95, z], 8);
  K.box(0.9, 0.05, 0.06, 0x3d4a3d, [x, 1.25, z], yaw, 0.25);
  K.box(0.35, 0.06, 0.08, 0x3d4a3d, [x + Math.sin(yaw) * 0.2, 0.9, z + Math.cos(yaw) * 0.2], yaw + Math.PI / 2);
}

/** Painted horizontal bands round a pakka house: at every floor slab and the parapet top. */
function bands(K, h, col) {
  const p = h.p, n = p.length, floors = h.floors || 1, fh = h.h / floors;
  for (let i = 0; i < n; i++) {
    const a = p[i], b = p[(i + 1) % n], ex = b[0] - a[0], ez = b[1] - a[1], L = Math.hypot(ex, ez);
    if (L < 1) continue;
    let nx = ez / L, nz = -ex / L;
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    if ((mx - h.x) * nx + (mz - h.z) * nz < 0) { nx = -nx; nz = -nz; }
    const yaw = Math.atan2(nx, nz);
    for (let fl = 1; fl <= floors; fl++) K.box(L + 0.25, 0.28, 0.25, col, [mx + nx * 0.08, fl * fh - 0.2, mz + nz * 0.08], yaw);
    K.box(L + 0.1, 0.12, 0.3, col, [mx, h.h + 0.75, mz], yaw);
  }
}

/** Decorative iron railing (ISI-style curls read as a row of bars and loops). */
function railing(K, f, len, w, y, col = 0x22252a) {
  K.box(len, 0.06, 0.06, col, f.at(0, w, y + 0.95), f.yaw);
  K.box(len, 0.05, 0.05, col, f.at(0, w, y + 0.1), f.yaw);
  const n = Math.round(len / 0.32);
  for (let i = 0; i <= n; i++) {
    const u = -len / 2 + (len * i) / n;
    K.box(0.03, 0.85, 0.03, col, f.at(u, w, y + 0.1), f.yaw);
    if (i % 2 === 0 && i < n) { const [x, , z] = f.at(u + len / n / 2, w, 0); K.add(new THREE.TorusGeometry(0.11, 0.015, 4, 10), col, [x, y + 0.55, z], f.yaw); }
  }
}

function flag(K, [x, y, z], col = 0xff8c1a) {
  K.cyl(0.03, 0.03, 3.2, 0xdedede, [x, y, z], 5);
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1.1, -0.35, 0, 0, -0.75, 0], 3));
  tri.computeVertexNormals();
  const m = new THREE.Mesh(tri, new THREE.MeshLambertMaterial({ color: col, side: THREE.DoubleSide }));
  m.position.set(x, y + 3.15, z);
  K.g.add(m);
}

/** A brick boundary wall in front of a house with an iron gate in the middle. */
function boundary(K, f, w, { gate = 0x7d1f1f, wallCol = BRICK, h = 1.7, len = f.L + 1 } = {}) {
  const gw = 2.6, side = (len - gw) / 2;
  for (const s of [-1, 1]) K.box(side, h, 0.24, wallCol, f.at(s * (gw / 2 + side / 2), w), f.yaw);
  for (const s of [-1, 1]) K.box(0.45, h + 0.35, 0.45, 0xb9b3a6, f.at(s * (gw / 2 + 0.22), w), f.yaw);
  K.box(gw, h - 0.05, 0.08, gate, f.at(0, w, 0.05), f.yaw);
  for (let i = 0; i < 9; i++) K.box(0.03, 0.3, 0.1, 0x3a1010, f.at(-gw / 2 + 0.15 + i * 0.29, w, h - 0.05), f.yaw);
}

/** The brick-paved (kharanja) lane surface laid over the OSM lane. */
function pavedStrip(scene, ren, pts, width) {
  const tex = tiling(ren, 256, '#a0553b', 2000, (g, rnd, s) => {
    const bw = s / 4, bh = s / 8;
    g.strokeStyle = 'rgba(70,40,25,0.75)'; g.lineWidth = 3;
    for (let r = 0; r < 8; r++) {
      g.beginPath(); g.moveTo(0, r * bh); g.lineTo(s, r * bh); g.stroke();
      for (let c = 0; c <= 4; c++) { const x = c * bw + (r % 2 ? bw / 2 : 0); g.beginPath(); g.moveTo(x, r * bh); g.lineTo(x, r * bh + bh); g.stroke(); }
    }
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${150 + rnd() * 60},${90 + rnd() * 40},60,0.35)`; g.fillRect(rnd() * s, rnd() * s, bw - 4, bh - 4); }
    for (let i = 0; i < 12; i++) { g.fillStyle = 'rgba(170,140,100,0.35)'; g.beginPath(); g.ellipse(rnd() * s, rnd() * s, 20 + rnd() * 30, 10 + rnd() * 20, rnd() * 3, 0, 7); g.fill(); }
  });
  const pos = [], uv = [], idx = [];
  let run = 0;
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = (-dz / l) * width / 2, nz = (dx / l) * width / 2;
    if (i) run += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
    pos.push(p[0] + nx, 0.1, p[1] + nz, p[0] - nx, 0.1, p[1] - nz);
    uv.push(0, run / 2, width / 2, run / 2);
    if (i) { const j = (i - 1) * 2; idx.push(j, j + 2, j + 1, j + 1, j + 2, j + 3); }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }));
  m.receiveShadow = true;
  scene.add(m);
}

/**
 * Photo 6: single-storey house by road 18. The lane wall is white plaster (an iron grill gate and
 * two doors, a low chajja, round vents, a blue pipe), the side wall is bare brick with grey RCC columns.
 */
function laneShop(K, h, f, side) {
  const L = f.L, H = h.h, white = 0xf1efe8, dark = 0x2b2622;
  K.box(L + 0.1, H, 0.12, white, f.at(0, 0.06), f.yaw); // plaster over the lane wall
  K.box(L + 0.3, 0.15, 0.7, white, f.at(0, 0.3, H - 0.15), f.yaw); // roof slab edge
  K.box(L, 0.1, 0.75, 0xe6e2d8, f.at(0, 0.45, 2.45), f.yaw); // chajja over the openings
  K.box(L * 0.55, 0.09, 0.09, 0x2c5fa8, f.at(-L * 0.2, 0.7, H + 0.02), f.yaw); // blue pipe
  K.box(L + 0.6, 0.28, 1.6, 0xbdb7ae, f.at(0, 0.85), f.yaw); // front plinth
  // grill gate at the end nearest the chauraha, then two doors
  const g0 = -L / 2 + 1.5;
  K.box(2.0, 2.3, 0.05, dark, f.at(g0, 0.14, 0.28), f.yaw);
  for (let i = 0; i <= 8; i++) K.box(0.04, 2.2, 0.05, 0x4a4f55, f.at(g0 - 0.95 + i * 0.237, 0.19, 0.3), f.yaw);
  for (const y of [0.9, 1.6]) K.box(2.0, 0.05, 0.05, 0x4a4f55, f.at(g0, 0.19, 0.28 + y), f.yaw);
  const [ax, , az] = f.at(g0, 0.2);
  K.add(new THREE.TorusGeometry(0.75, 0.03, 4, 14, Math.PI), 0x4a4f55, [ax, 1.6, az], f.yaw, 0, false);
  for (const [u, w] of [[g0 + 2.6, 1.3], [g0 + 4.6, 1.1]]) {
    K.box(w + 0.2, 2.3, 0.05, 0x8a7a6a, f.at(u, 0.14, 0.28), f.yaw); // frame
    K.box(w, 2.15, 0.06, 0x6b3a2a, f.at(u, 0.16, 0.28), f.yaw); // door
  }
  for (const u of [g0 + 0.6, g0 + 3.6]) {
    const [vx, , vz] = f.at(u, 0.13);
    K.add(new THREE.CircleGeometry(0.13, 10), 0x1c1c1c, [vx, 2.95, vz], f.yaw, 0, false); // round vents
  }
  // stair room (mumty) at the far end of the roof, a loose tin sheet at the back
  K.box(1.7, 1.7, 1.7, white, f.at(L / 2 - 1.3, -2.4, H), f.yaw);
  K.box(3.6, 0.04, 2.6, 0x8d8f90, f.at(-L / 4, -L * 0.55, H + 0.12), f.yaw, 0.08);
  // bare brick side wall: grey concrete columns and a beam
  if (side) {
    for (const u of [-side.L / 2 + 0.15, 0, side.L / 2 - 0.15]) K.box(0.3, H, 0.06, 0xa9a49b, side.at(u, 0.03), side.yaw);
    K.box(side.L, 0.3, 0.06, 0xa9a49b, side.at(0, 0.03, H - 0.3), side.yaw);
    K.box(side.L, 0.35, 0.06, 0xa9a49b, side.at(0, 0.03, 0), side.yaw);
  }
}

/** Corrugated tin roof over a whole footprint, low at the front wall f, high at the back. */
function tinRoof(K, h, f, { lo = h.h + 0.1, hi = h.h + 0.8, col = 0x9aa3a8 } = {}) {
  let w0 = Infinity, w1 = -Infinity;
  for (const [x, z] of h.p) { const w = (x - f.mx) * f.nx + (z - f.mz) * f.nz; w0 = Math.min(w0, w); w1 = Math.max(w1, w); }
  const depth = w1 - w0 + 0.9, tilt = -Math.atan2(hi - lo, depth), slope = Math.hypot(depth, hi - lo);
  K.box(f.L + 0.8, 0.05, slope, col, f.at(0, (w0 + w1) / 2 + 0.45, (hi + lo) / 2), f.yaw, tilt);
  for (let i = 0; i < Math.round(f.L / 0.9); i++) K.box(0.05, 0.05, slope, 0x7f878c, f.at(-f.L / 2 + 0.45 + i * 0.9, (w0 + w1) / 2 + 0.45, (hi + lo) / 2 + 0.05), f.yaw, tilt);
  for (const u of [-f.L * 0.2, f.L * 0.15]) K.add(new THREE.CylinderGeometry(0.07, 0.09, slope, 5).rotateX(Math.PI / 2), 0x5a4030, f.at(u, (w0 + w1) / 2 + 0.45, (hi + lo) / 2 + 0.12), f.yaw, tilt);
}

function papaya(K, [x, z], h = 5.5) {
  K.cyl(0.1, 0.16, h, 0x8a8a70, [x, 0, z], 6);
  for (let i = 0; i < 7; i++) K.add(new THREE.BoxGeometry(0.9, 0.03, 0.5).translate(0.45, 0, 0), i % 2 ? 0x4f8f34 : 0x5fa23c, [x, h, z], (i / 7) * Math.PI * 2, 0.3);
  K.add(new THREE.IcosahedronGeometry(0.25, 0), 0x7f9a35, [x, h - 0.35, z]);
}

function brushwood(K, [x, z]) {
  for (let i = 0; i < 9; i++) K.add(new THREE.CylinderGeometry(0.03, 0.05, 2.4, 4).rotateZ(1.1 + (i % 3) * 0.2), 0x5b4633, [x + (i % 3) * 0.4, 0.4 + (i % 2) * 0.3, z + i * 0.25], i * 0.7, 0, false);
}

/** Photo 8: the pink house's lane side. Boundary wall with a faded painted advert, a decorated gate, a shutter. */
function pinkLaneSide(K, h, f) {
  const pink = 0xeeb0a2, maroon = 0x8e2b2b, W = 2.0; // the boundary wall stands W m out from the house wall
  // front room with a brown rolling shutter (south of the gate), one floor, maroon edge
  K.box(4.4, 3.2, W, pink, f.at(-4.3, W / 2), f.yaw);
  K.box(4.6, 0.25, W + 0.2, maroon, f.at(-4.3, W / 2, 3.2), f.yaw);
  K.box(1.9, 2.4, 0.06, 0x7a5236, f.at(-4.6, W + 0.02), f.yaw);
  for (let i = 0; i < 11; i++) K.box(1.9, 0.03, 0.1, 0x5d3d27, f.at(-4.6, W + 0.03, 0.2 + i * 0.2), f.yaw);
  // upper-floor window with a maroon frame and a brown grill
  K.box(1.2, 1.3, 0.1, maroon, f.at(-1.6, 0.05, 4.0), f.yaw);
  K.box(0.9, 1.0, 0.12, 0x5a3424, f.at(-1.6, 0.06, 4.15), f.yaw);
  // gate: pink posts, brown iron door, a painted arch on top (blue panel, yellow rim, grey elephants, a kalash)
  const g = -1.3;
  for (const s of [-1, 1]) K.box(0.5, 2.6, 0.5, pink, f.at(g + s * 0.9, W), f.yaw);
  K.box(1.3, 2.25, 0.08, 0x7a4a2a, f.at(g, W), f.yaw);
  for (let i = 0; i < 6; i++) K.box(0.03, 0.5, 0.1, 0x4a2a18, f.at(g - 0.5 + i * 0.2, W, 1.7), f.yaw);
  const [ax, , az] = f.at(g, W + 0.05);
  K.add(new THREE.CircleGeometry(0.85, 14, 0, Math.PI), 0x8fc0dc, [ax, 2.6, az], f.yaw, 0, false);
  K.add(new THREE.TorusGeometry(0.85, 0.09, 5, 14, Math.PI), 0xf0c419, [ax, 2.6, az], f.yaw, 0, false);
  for (const s of [-1, 1]) K.box(0.35, 0.3, 0.55, 0xf4f1ea, f.at(g + s * 0.3, W + 0.1, 2.65), f.yaw); // painted cows
  for (const s of [-1, 1]) K.box(0.5, 0.45, 0.35, 0x8d9499, f.at(g + s * 0.7, W, 3.35), f.yaw); // elephants
  K.cyl(0.18, 0.12, 0.35, 0xe0a020, f.at(g, W, 3.45), 8);
  // boundary wall north of the gate, peeling in patches
  const a = -0.35, b = 7.5, len = b - a, mid = (a + b) / 2;
  K.box(len, 2.2, 0.25, pink, f.at(mid, W), f.yaw);
  K.box(0.4, 2.35, 0.4, pink, f.at(b, W), f.yaw);
  for (const [u, y, pw, ph] of [[0.6, 0.6, 0.8, 0.7], [5.6, 0.9, 1.1, 0.6], [6.6, 0.3, 0.7, 0.9], [2.0, 1.75, 0.5, 0.3]]) K.box(pw, ph, 0.04, 0x9c8f86, f.at(u, W + 0.13, y), f.yaw);
  // faded painted advert: a blue panel, white flaking, pink and white lines of text (not readable)
  const au = 3.0;
  K.box(3.6, 1.55, 0.04, 0x3b4a6a, f.at(au, W + 0.13, 0.35), f.yaw);
  K.box(3.45, 1.42, 0.04, 0x6f9fd8, f.at(au, W + 0.15, 0.41), f.yaw);
  for (const [du, y, lw] of [[0.5, 1.45, 1.4], [0.4, 1.2, 1.9], [0.9, 0.95, 0.5]]) K.box(lw, 0.15, 0.04, 0xc23f6a, f.at(au + du, W + 0.17, y), f.yaw);
  K.box(0.7, 0.3, 0.04, 0xf4f4f4, f.at(au + 1.2, W + 0.17, 0.5), f.yaw);
  for (const [du, y, pw, ph] of [[-1.1, 0.6, 0.9, 0.7], [-0.6, 1.2, 0.5, 0.4], [0.2, 0.55, 0.6, 0.35]]) K.box(pw, ph, 0.04, 0xf1ede6, f.at(au + du, W + 0.18, y), f.yaw);
  bigTree(K, f.at(2.5, W - 1.0).filter((_, i) => i !== 1), { r: 2.6, h: 2.4 });
  // the roof: a pink stair room with a green band, a saffron flag on the broken brick parapet
  K.box(2.4, 2.3, 2.2, pink, f.at(-1.5, -2.5, h.h), f.yaw);
  K.box(2.6, 0.2, 2.4, 0x3f9a4f, f.at(-1.5, -2.5, h.h + 2.3), f.yaw);
  K.box(0.7, 0.9, 0.06, 0xf4f1ea, f.at(-1.5, -1.38, h.h + 1.0), f.yaw);
  flag(K, f.at(4.5, -1.5, h.h + 0.7));
  for (let i = 0; i < 5; i++) K.box(0.5, 0.6 + (i % 3) * 0.35, 0.3, BRICK, f.at(3.6 + i * 0.5, -0.9, h.h + 0.75), f.yaw);
}

/* ---------- putting it together ---------- */

function buildGopalpur(scene, world, H, ways, lane) {
  const K = kit(scene);
  const F = (k) => H[k] && face(H[k], ways);

  // photo 1: white low house with a tin verandah on wooden poles and a fence along the lane
  let f = F('whiteVerandah');
  if (f) { verandah(K, f, { depth: 2.8, hi: 2.75, lo: 2.0, col: 0x7d7f80 }); fence(K, f, 3.6, f.L + 2); }
  // photo 7 (same spot, looking ENE): the blue room faces the open ground, with a step where people sit
  const cam1 = [796, 672];
  f = H.blueRoom && face(H.blueRoom, ways, cam1);
  if (f) {
    K.box(1.0, 2.0, 0.08, 0xb3262a, f.at(0, 0.04), f.yaw);
    K.box(2.2, 0.12, 0.6, 0xd8d4ca, f.at(0, 0.3, 2.3), f.yaw);
    K.box(f.L + 0.2, 0.3, 0.1, 0xf1efe8, f.at(0, 0.05, H.blueRoom.h - 0.3), f.yaw); // white top band
    K.box(f.L + 0.6, 0.4, 0.9, 0xb9b3a6, f.at(0, 0.45), f.yaw); // step to sit on
  }
  bigTree(K, [812, 661], { r: 8, h: 6.5 });
  // a long low grey-blue plastered wall from the blue room towards the mint house
  { const a = [810.5, 655.5], b = [812, 667], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    K.box(L, 1.55, 0.25, 0x93a3a8, [(a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2], Math.atan2(b[1] - a[1], -(b[0] - a[0])) + Math.PI);
    K.box(L, 0.08, 0.32, 0xb7c2c4, [(a[0] + b[0]) / 2, 1.55, (a[1] + b[1]) / 2], Math.atan2(b[1] - a[1], -(b[0] - a[0])) + Math.PI); }
  // the single-storey mint-white house behind the wall: a red window, two red doors, a dark chajja line
  f = H.mintHouse && face(H.mintHouse, ways, cam1);
  if (f) {
    K.box(1.0, 0.9, 0.08, 0xa3242a, f.at(-f.L * 0.3, 0.05, 1.2), f.yaw);
    for (const u of [f.L * 0.05, f.L * 0.3]) K.box(1.1, 2.1, 0.08, 0xa3242a, f.at(u, 0.05), f.yaw);
    K.box(f.L + 0.3, 0.14, 0.55, 0x6f6f68, f.at(0, 0.25, 2.5), f.yaw);
  }
  // the brick house at the far end of the mint house, with a red door
  f = H.brickEnd && face(H.brickEnd, ways, cam1);
  if (f) K.box(1.1, 2.1, 0.08, 0xa3242a, f.at(0, 0.05), f.yaw);
  // the bare brick house close on the right of the camera: faded blue paint low down and a painted wall advert
  for (const k of ['brickMural', 'brickMural2']) {
    f = H[k] && face(H[k], ways, [H[k].x + 2, H[k].z - 20]);
    if (!f) continue;
    K.box(f.L + 0.05, 1.9, 0.05, 0x5b79b5, f.at(0, 0.03), f.yaw);
    if (k === 'brickMural2') continue;
    const u0 = f.L / 2 - 1.6; // the west end, nearest the open ground
    K.box(2.4, 1.5, 0.06, 0xe9e5dc, f.at(u0, 0.05, 1.1), f.yaw);
    for (let i = 0; i < 4; i++) K.box(1.5 + (i % 2) * 0.5, 0.12, 0.07, 0x2a2a30, f.at(u0, 0.06, 2.3 - i * 0.32), f.yaw);
  }

  // photo 2: pink house, maroon trim, balcony with an iron railing, saffron flag, shutter, decorated gate arch
  f = F('pink');
  if (f) {
    const h = H.pink;
    bands(K, h, 0x8e2b2b);
    K.box(f.L * 0.7, 0.18, 1.2, 0xe8a49b, f.at(-f.L * 0.1, 0.6, 3.1), f.yaw); // balcony slab
    railing(K, f, f.L * 0.7, 1.15, 3.28);
    railing(K, f, f.L, 0.15, h.h + 0.75);
    K.box(2.4, 2.5, 0.08, 0x7a5236, f.at(f.L * 0.18, 0.05), f.yaw); // rolling shutter
    for (let i = 0; i < 12; i++) K.box(2.4, 0.03, 0.1, 0x5d3d27, f.at(f.L * 0.18, 0.06, 0.2 + i * 0.2), f.yaw);
    const [gx, , gz] = f.at(-f.L / 2 - 1.6, 1.2);
    K.box(0.4, 2.3, 0.4, 0xf2b4ab, f.at(-f.L / 2 - 0.4, 1.2), f.yaw);
    K.box(0.4, 2.3, 0.4, 0xf2b4ab, f.at(-f.L / 2 - 2.8, 1.2), f.yaw);
    K.add(new THREE.TorusGeometry(1.2, 0.12, 6, 16, Math.PI), 0xf0c419, [gx, 2.2, gz], f.yaw);
    flag(K, f.at(-f.L * 0.3, -2, h.h));
  }

  // photos 8 and 9: the pink house seen from the lane to its east, and the corner north of it
  const cam8 = [803, 606];
  if (H.pink) pinkLaneSide(K, H.pink, face(H.pink, ways, cam8));
  f = H.tinShed && face(H.tinShed, ways, cam8);
  if (f) {
    tinRoof(K, H.tinShed, f);
    K.box(f.L + 0.05, 0.9, 0.05, 0xeeece6, f.at(0, 0.03), f.yaw); // whitewashed plinth
    K.box(f.L * 0.7, 0.02, 0.02, 0x333333, f.at(0, 1.6, 2.0), f.yaw); // clothes line
    for (const [u, c] of [[-1.5, 0x3d3f44], [-0.6, 0xe0501a], [0.4, 0x6d6f72]]) K.box(0.55, 0.7, 0.03, c, f.at(u, 1.6, 1.3), f.yaw);
    for (const u of [-f.L * 0.35, f.L * 0.35]) K.cyl(0.05, 0.06, 2.1, 0x6b4a2e, f.at(u, 1.6), 5);
    // low mud wall along the lane, a plastered pillar, a concrete pole, a heap of dry branches
    K.box(f.L, 1.0, 0.3, 0x9a7a5a, f.at(0, 3.6), f.yaw);
    const [px, , pz] = f.at(f.L / 2 + 0.6, 3.6);
    K.box(1.2, 2.6, 0.9, 0xb9958a, [px, 0, pz], f.yaw);
    K.box(0.22, 8.5, 0.22, 0xa8a49c, f.at(f.L / 2 + 1.4, 3.9), f.yaw);
    const [bx, , bz] = f.at(f.L / 2 + 2.8, 2.6);
    brushwood(K, [bx, bz]);
  }
  if (H.thatchHut) for (const [dx, c] of [[-1, 0xd8262a], [1.2, 0xff8c1a]]) flag(K, [H.thatchHut.x + dx, 2.3, H.thatchHut.z], c);
  papaya(K, [804, 596.5]);

  // photo 3: white verandah houses behind brick walls with red iron gates, a cream house with a maroon plinth
  for (const k of ['whiteGateA', 'whiteGateB']) {
    f = F(k);
    if (!f) continue;
    // the wall stands at the lane's edge (the ENE lane passes right in front of whiteGateA)
    let gap = Infinity;
    for (let i = 1; i < lane.p.length; i++) gap = Math.min(gap, segDist(f.mx, f.mz, lane.p[i - 1], lane.p[i]) - 2.2);
    const w = Math.max(1.4, Math.min(4.4, gap));
    verandah(K, f, { depth: Math.min(2.2, w - 0.6), hi: 3.2, lo: 3.0, col: 0xeeece6, post: 0xf3f1ea });
    boundary(K, f, w);
  }
  f = F('cream');
  if (f) { bands(K, H.cream, 0x7a2a22); K.box(f.L, 0.7, 0.1, 0x6e2a22, f.at(0, 0.05), f.yaw); }
  pavedStrip(scene, world.ren, [[795, 620], [797, 607], [818, 590], [801, 569], [779, 558]], 4.2);
  pavedStrip(scene, world.ren, lane.p, 3.8); // the lane east to road 16 (Street View, 2027-01-01)

  // photo 4: lavender house with a pillared verandah, raised chabutra, pots and a cycle; hand pump; old tiled verandahs
  f = F('lavender');
  if (f) {
    K.box(f.L, 0.5, 3.0, 0xbdb7ae, f.at(0, 1.5), f.yaw);
    K.box(f.L + 0.3, 0.2, 3.1, 0xe2cbe8, f.at(0, 1.5, 3.1), f.yaw);
    for (const u of [-f.L / 2 + 0.3, -f.L / 6, f.L / 6, f.L / 2 - 0.3]) K.box(0.35, 2.6, 0.35, 0xf2eef4, f.at(u, 2.8, 0.5), f.yaw);
    for (let i = 0; i < 6; i++) pot(K, f.at(-f.L / 2 + 0.6 + i * ((f.L - 1.2) / 5), 2.75, 0.5), i % 2 ? 0x4f8a35 : 0x6a9a3a);
    cycle(K, f, f.L / 4, 1.8);
    const [x, , z] = f.at(-f.L / 2 - 4, 7);
    handPump(K, [x, z], f.yaw);
  }
  for (const k of ['oldTiledA', 'oldTiledB']) { f = F(k); if (f) verandah(K, f, { depth: 2.4, hi: 2.6, lo: 2.0, col: 0x8b4a32, brickPosts: true }); }

  // photo 5: big tree with a white chabutra, a cow, a pile of bricks, banana plants, the orange building with arches
  bigTree(K, [899, 595], { r: 6.5, h: 4.2, chabutra: 5 });
  cow(K, [905, 600], 0.9);
  brickPile(K, [902, 604], 0.5);
  for (const [x, z, s] of [[921, 611, 1], [924, 607, 0.85], [918, 615, 1.1]]) banana(K, [x, z], s);
  f = F('orange');
  if (f) {
    for (let i = 0; i < 4; i++) {
      const u = -f.L / 2 + f.L * (i + 0.5) / 4;
      K.box(1.4, 1.9, 0.1, 0x3a2418, f.at(u, 0.05), f.yaw);
      const [x, , z] = f.at(u, 0.06);
      K.add(new THREE.CircleGeometry(0.7, 12, 0, Math.PI), 0x3a2418, [x, 1.95, z], f.yaw, 0, false); // round arch top
    }
    bands(K, H.orange, 0xc0392b);
  }

  // photo 6: the house by road 18 (white lane wall, brick side), a white 2-storey house with a red band behind it
  f = F('laneShop');
  if (f) laneShop(K, H.laneShop, f, face(H.laneShop, ways, [772, 800]));
  if (H.whiteTwo) bands(K, H.whiteTwo, 0xc9605a);
}
