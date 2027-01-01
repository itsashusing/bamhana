import * as THREE from 'three';
import { ROAD_STYLE } from '../config.js';
import { lambert } from './instancing.js';
import { makeBoard, makeMural } from './signs.js';
import { prepareGopalpur } from './gopalpur.js';
import { prepareJanjaura } from './janjaura.js';

/*
 * Hand-made places, built from the user's own photos (as reference only).
 * A place in places.json with a "type" gets one of these kits at its spot.
 *
 * Two steps, because collisions need the final house list:
 *   prepareLandmarks()  - changes / adds house footprints (pure data)
 *   buildLandmarks()    - adds the extra meshes (boards, gates, temple, vehicles)
 */

const rect = (cx, cz, w, d, a) => {
  // footprint of a w × d box centred at cx,cz, turned by a (radians, same as Object3D.rotation.y)
  const c = Math.cos(a), s = Math.sin(a);
  return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([x, z]) => [cx + x * c + z * s, cz - x * s + z * c]);
};
const addHouse = (houses, cx, cz, w, d, a, extra) => {
  const p = rect(cx, cz, w, d, a);
  houses.push({ x: cx, z: cz, r: Math.hypot(w, d) / 2, p, area: w * d, ccw: true, hut: false, tank: false, ...extra });
};
const clearArea = (houses, x, z, r) => {
  for (let i = houses.length - 1; i >= 0; i--) if (Math.hypot(houses[i].x - x, houses[i].z - z) < r) houses.splice(i, 1);
};

/** Direction into the village road that starts nearest to x,z (and the main road's direction there). */
function roadsAt(ways, x, z) {
  let best = null, bd = Infinity;
  for (const w of ways) {
    if (!w.k.startsWith('h_') || w.k === 'h_primary') continue;
    for (const [i, j] of [[0, 1], [w.p.length - 1, w.p.length - 2]]) {
      const d = Math.hypot(w.p[i][0] - x, w.p[i][1] - z);
      if (d < bd) { bd = d; best = { a: w.p[i], b: w.p[j], k: w.k }; }
    }
  }
  let main = null; bd = Infinity;
  for (const w of ways) if (w.k === 'h_primary') for (let i = 1; i < w.p.length; i++) {
    const d = Math.hypot(w.p[i][0] - x, w.p[i][1] - z);
    if (d < bd) { bd = d; main = { a: w.p[i - 1], b: w.p[i] }; }
  }
  const unit = (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
  return { village: best && unit(best.a, best.b), villageKind: best?.k, main: main && unit(main.a, main.b) };
}

// heading for Object3D.rotation.y so that local -z points along (dx,dz)
const yawFor = (dx, dz) => Math.atan2(-dx, -dz);

export function prepareLandmarks(places, houses, ways, rnd) {
  const kits = [];
  for (const p of places) {
    if (p.type === 'chauraha') kits.push(prepareChauraha(p, houses, ways, rnd));
    else if (p.type === 'mandir_maidan') kits.push(prepareMaidan(p, houses, ways, rnd));
    else if (p.type === 'gopalpur') kits.push(prepareGopalpur(p, houses, ways));
    else if (p.type === 'janjaura') kits.push(prepareJanjaura(p, houses, ways));
  }
  return kits;
}

export function buildLandmarks(scene, world, kits) {
  for (const k of kits) k.build(scene, world);
}

/* ---------------- Chauraha: where the village road leaves the Unnao–Hardoi road (SH38) ---------------- */

function prepareChauraha(p, houses, ways, rnd) {
  const { village, main } = roadsAt(ways, p.x, p.z);
  const d = village || [0, -1], m = main || [1, 0];
  const left = [d[1], -d[0]]; // left of someone walking into the village
  const near = houses.filter((h) => Math.hypot(h.x - p.x, h.z - p.z) < 130).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
  const shops = [];
  near.forEach((h, i) => {
    Object.assign(h, { hut: false, gable: false, roof: undefined, parapet: undefined });
    if (i === 0) Object.assign(h, { col: 0xbfe6a8, h: 9.4, tank: true, floors: 3, name: 'green' }); // the tall pale green corner house
    else if (i === 1) Object.assign(h, { col: 0xf1efe8, h: 6.3, tank: true, floors: 2, bank: true });
    else Object.assign(h, { col: rnd.pick([0xf1efe8, 0xb5553a, 0xe9dcc0, 0xa9d86c, 0xb4664b]), h: rnd() < 0.5 ? 6.3 : 3.3 });
    h.floors = h.floors || Math.round(h.h / 3.1);
    shops.push(h);
  });

  // the user's Street View photos from the chauraha (2027-01-01): across road 18 from the green house
  // stands a long bare brick building (not in the footprint data) with a painted advert on its road wall
  const at = (t, l) => [p.x + d[0] * t + left[0] * l, p.z + d[1] * t + left[1] * l];
  const roadYaw = Math.atan2(-d[1], d[0]);
  const brickBlock = { col: 0xa94f36, h: 6.4, floors: 2, name: 'brickBlock' };
  addHouse(houses, ...at(24, -10), 20, 9, roadYaw, brickBlock);
  const bb = houses[houses.length - 1]; // dressed in chaurahaDetails: its road wall is an advert, not shutters

  // small shops and tin kiosks along both roads (the footprint data misses most of them)
  const lanes = [
    { dir: m, hw: ROAD_STYLE.h_primary.w / 2, from: -90, to: 90 },
    { dir: d, hw: ROAD_STYLE.h_unclassified.w / 2, from: 10, to: 55 }, // stops before the mandir maidan
  ];
  const tryKiosk = (x, z, yaw) => {
    if (houses.some((h) => Math.hypot(h.x - x, h.z - z) < h.r + 2.6)) return;
    addHouse(houses, x, z, 3.4, 3, yaw, {
      col: rnd.pick([0xd8cfc0, 0xb5553a, 0xe9dcc0, 0x9a5a3a, 0x3b6fb6, 0xcfc6a8]), h: 2.9, roof: 0x8d8f86, floors: 1, kiosk: true,
    });
    shops.push(houses[houses.length - 1]);
  };
  for (const L of lanes) for (let t = L.from; t <= L.to; t += 6.5) for (const side of [1, -1]) {
    if (Math.abs(t) < 9 && L.dir === m) continue; // keep the mouth of the village road open
    if (rnd() < 0.3) continue;
    const n = [-L.dir[1] * side, L.dir[0] * side];
    const off = L.hw + 4;
    const x = p.x + L.dir[0] * t + n[0] * off, z = p.z + L.dir[1] * t + n[1] * off;
    tryKiosk(x, z, yawFor(-n[0], -n[1]));
  }

  return {
    build(scene, world) {
      // shop fronts: shutters, tin awnings and floor slabs on the side that faces a road
      dressShops(scene, world, shops);

      // the panchayat welcome board: high on two poles at the corner by the green house, facing SH38
      const [bx, bz] = at(10, 6);
      const board = new THREE.Group();
      const sign = makeBoard({
        w: 8.5, h: 1.8, bg: '#d9483b', border: '#ffe08a',
        lines: [
          { text: 'ग्राम पंचायत बम्हना में आपका हार्दिक स्वागत है', size: 0.48, color: '#fff' },
          { text: 'Mera Bamhana', size: 0.3, color: '#ffe08a' },
        ],
      });
      sign.position.y = 5.2;
      board.add(sign);
      for (const sx of [-3.8, 3.8]) {
        const pole = new THREE.Mesh(new THREE.BoxGeometry(0.22, 6.4, 0.22).translate(0, 3.2, 0), lambert(0x8a8a86));
        pole.position.x = sx;
        pole.castShadow = true;
        board.add(pole);
      }
      board.position.set(bx, 0, bz);
      const [vx, vz] = at(-4, -8); // where the photo was taken from, on SH38
      board.rotation.y = yawFor(bx - vx, bz - vz);
      scene.add(board);
      chaurahaDetails(scene, world, { at, d, left, roadYaw, bb, green: shops.find((h) => h.name === 'green') });

      // a couple of tempos and a car by the roadside, and a bangle cart
      const along = (dir, t, off) => {
        const n = [-dir[1], dir[0]];
        return [p.x + dir[0] * t + n[0] * off, p.z + dir[1] * t + n[1] * off];
      };
      const [t1x, t1z] = along(m, 16, ROAD_STYLE.h_primary.w / 2 + 1.2);
      scene.add(tempo(t1x, t1z, yawFor(m[0], m[1])));
      const [t2x, t2z] = along(m, -24, -(ROAD_STYLE.h_primary.w / 2 + 1.2));
      scene.add(tempo(t2x, t2z, yawFor(-m[0], -m[1])));
      const [cx, cz] = along(d, 26, -(ROAD_STYLE.h_unclassified.w / 2 + 1.4));
      scene.add(car(cx, cz, yawFor(d[0], d[1])));
      const [kx, kz] = along(d, 6, ROAD_STYLE.h_unclassified.w / 2 + 1.6);
      scene.add(cart(kx, kz, yawFor(d[0], d[1])));
    },
  };
}

/** The rest of the chauraha as the user's three photos show it. Brand names, people's names and phone numbers are left out. */
function chaurahaDetails(scene, world, { at, d, left, roadYaw, bb, green }) {
  const g = new THREE.Group();
  scene.add(g);
  const B = (w, h, dp, col, [x, z], y = 0, yaw = roadYaw, tilt = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, dp).translate(0, h / 2, 0), lambert(col));
    m.position.set(x, y, z); m.rotation.set(tilt, yaw, 0, 'YXZ'); m.castShadow = true; m.receiveShadow = true; g.add(m); return m;
  };
  const board = (lines, w, h, bg, border, [x, z], y, yaw) => { const s = makeBoard({ w, h, bg, border, lines }); s.position.set(x, y, z); s.rotation.y = yaw; g.add(s); return s; };
  // makeBoard / PlaneGeometry fronts are local +z; yawFor(dx, dz) turns +z to point along -(dx, dz)
  const faceRoad = yawFor(-left[0], -left[1]); // on the right of road 18, facing across it
  const faceIn = yawFor(-d[0], -d[1]); // facing someone coming down road 18 towards SH38
  const faceOut = yawFor(d[0], d[1]); // facing someone coming off SH38

  // the long brick building: white first-floor slab towards SH38, a faded painted advert on the road wall
  const wallX = (t, off) => at(t, -10 + 4.5 + off); // its road-side wall
  const ad = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.9), makeMural(9, 1.9, 7, ''));
  const [ax, az] = wallX(27, 0.08);
  ad.position.set(ax, 1.6, az); ad.rotation.y = faceRoad; g.add(ad);
  B(20.4, 0.25, 1.4, 0xeeeae2, wallX(24, 0.7), 3.1);
  for (const t of [15.2, 18.2]) B(2.6, 2.5, 0.12, 0x7d838a, wallX(t, 0.06)); // two shutters at the SH38 end
  B(8, 2.9, 8, 0xa94f36, at(18, -10), 6.4); // third-storey room at the chauraha end

  // a stack of shop boards on an electric pole at the corner of road 18 (names left out)
  const [px, pz] = at(30, -3.6);
  B(0.3, 9, 0.3, 0xa8a49c, [px, pz]);
  board([{ text: 'बुक डिपो', size: 0.8, color: '#fff' }], 1.5, 0.55, '#c92a2a', '#fff', at(30.3, -3.6), 3.0, faceIn);
  board([{ text: 'जनरल स्टोर', size: 0.8, color: '#fff' }], 1.5, 0.5, '#1c4fa0', '#fff', at(30.3, -3.6), 2.45, faceIn);
  board([{ text: 'मोबाइल रिचार्ज', size: 0.8, color: '#fff' }], 1.5, 0.5, '#1c7ed6', '#fff', at(30.3, -3.6), 1.9, faceIn);

  // the green house: pillared ground-floor verandah along road 18, red standee banners, a shop counter
  if (green) {
    for (let t = 6; t <= 22; t += 3.2) B(0.45, 3.1, 0.45, 0xbfe6a8, at(t, 3.6));
    B(17, 0.25, 2.6, 0xb3d99d, at(14, 4.5), 3.1);
    for (const t of [20, 23]) board([{ text: 'रिचार्ज', size: 0.35, color: '#fff' }, { text: '₹ 24 घंटे', size: 0.25, color: '#ffe08a' }], 0.9, 2.2, '#d6202a', null, at(t, 3.2), 0.1, faceIn);
    B(2.4, 0.8, 0.9, 0x8a6a45, at(17, 3.4));
  }

  // on the right of road 18 near SH38: the satsang bhavan board, a tilted octagonal sign, a pickup, a red trolley
  board([{ text: 'सत्य नाम', size: 0.2, color: '#c92a2a' }, { text: 'सतसंग भवन', size: 0.34, color: '#c92a2a' }, { text: 'सालेहनगर (बम्हना)', size: 0.24, color: '#3a3a3a' }], 2.6, 1.7, '#f1ece0', '#3a5fa0', at(15, -7.5), 0.9, faceOut + 0.4);
  for (const s of [-1.1, 1.1]) B(0.12, 2.6, 0.12, 0x6b6b66, at(15 + s * 0.6, -7.5), 0, faceRoad);
  const [ox, oz] = at(20, -4.2);
  B(0.08, 2.4, 0.08, 0x777777, [ox, oz], 0, roadYaw, 0.35);
  const oct = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.04, 8).rotateX(Math.PI / 2), lambert(0xd8d4cc));
  oct.position.set(ox, 2.3, oz + 0.35); oct.rotation.y = faceRoad; g.add(oct);
  const pickup = vehicle([[1.9, 0.8, 4.6, 0, 0.75, 0, 0xeeeeea], [1.8, 0.7, 1.9, 0, 1.5, -0.9, 0xeeeeea], [1.82, 0.4, 1.6, 0, 1.55, -0.9, 0x8aa6c0],
    [2.0, 1.2, 2.5, 0, 1.75, 1.0, 0x2a6fd0], [2, 0.6, 0.7, 0, 0.3, -1.5, 0x1a1a1a], [2, 0.6, 0.7, 0, 0.3, 1.5, 0x1a1a1a]], ...at(19, -6.2), roadYaw + Math.PI / 2);
  g.add(pickup);
  const trolley = vehicle([[2.0, 1.0, 3.4, 0, 1.2, 0, 0xb03a2e], [2.1, 0.6, 0.6, 0, 0.3, 0.6, 0x1a1a1a]], ...at(31, -4.3), roadYaw + Math.PI / 2);
  g.add(trolley);

  // a mobile tower behind the welcome board, and a vendor's table of clothes on the SH38 verge
  const [tx, tz] = at(4, 33);
  for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 30, 4).translate(0, 15, 0), lambert(0x9a9a9a));
    leg.position.set(tx + dx * 1.2, 0, tz + dz * 1.2); leg.rotation.set(-dz * 0.035, 0, dx * 0.035); g.add(leg);
  }
  for (let y = 3; y < 30; y += 3) B(2.2 - y * 0.06, 0.08, 2.2 - y * 0.06, 0x9a9a9a, [tx, tz], y, 0);
  B(0.5, 1.2, 0.2, 0xdedede, [tx + 0.9, tz], 26, 0);
  B(2.2, 0.8, 1.0, 0x8a6a45, at(1, 11));
  B(2.3, 0.12, 1.1, 0xd6336c, at(1, 11), 0.8);
  B(1.2, 0.3, 0.7, 0x2f9e44, at(0.6, 11), 0.92);
}

function dressShops(scene, world, shops) {
  const shutter = [], awning = [], slab = [];
  for (const h of shops) {
    const p = h.p, n = p.length;
    let bi = 0, bd = Infinity;
    for (let i = 0; i < n; i++) {
      const a = p[i], b = p[(i + 1) % n];
      const dm = world.roads.nearest((a[0] + b[0]) / 2, (a[1] + b[1]) / 2).m;
      if (dm < bd) { bd = dm; bi = i; }
    }
    const a = p[bi], b = p[(bi + 1) % n];
    const ex = b[0] - a[0], ez = b[1] - a[1], L = Math.hypot(ex, ez);
    if (L < 2) continue;
    let nx = ez / L, nz = -ex / L;
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    if ((mx - h.x) * nx + (mz - h.z) * nz < 0) { nx = -nx; nz = -nz; }
    const yaw = Math.atan2(-ez, ex);
    const count = Math.max(1, Math.floor((L - 0.6) / 3));
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count - 0.5;
      shutter.push([mx + (ex * t) + nx * 0.07, mz + (ez * t) + nz * 0.07, yaw, Math.min(2.6, L / count - 0.4)]);
    }
    awning.push([mx + nx * 0.9, mz + nz * 0.9, yaw, L + 0.4, h.kiosk ? 0x8d8f86 : [0x8d8f86, 0x2a6fd0, 0x9a9c94][Math.floor(Math.abs(h.x * 7) % 3)]]);
    for (let f = 1; f < (h.floors || 1); f++) slab.push([mx + nx * 0.45, mz + nz * 0.45, yaw, L + 0.3, f * 3.1, h.col]);
    if (h.bank) {
      const s = makeBoard({ w: Math.min(6, L - 0.5), h: 1, bg: '#1d4fa3', border: '#ffffff', lines: [{ text: 'ग्रामीण बैंक  •  GRAMIN BANK', size: 0.6, color: '#fff' }] });
      s.position.set(mx + nx * 0.15, 4.9, mz + nz * 0.15);
      s.rotation.y = yaw;
      scene.add(s);
    }
  }
  const put = (list, geo, mat, fn) => {
    if (!list.length) return;
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    const o = new THREE.Object3D(), c = new THREE.Color();
    list.forEach((it, i) => { fn(o, it, c); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c); });
    m.castShadow = m.receiveShadow = true;
    m.computeBoundingSphere();
    scene.add(m);
  };
  const box = new THREE.BoxGeometry(1, 1, 1);
  put(shutter, box, lambert(0xffffff), (o, [x, z, yaw, w], c) => {
    o.position.set(x, 1.25, z); o.rotation.set(0, yaw, 0); o.scale.set(w, 2.5, 0.12); c.setHex(Math.abs(x * 13) % 3 < 1.4 ? 0x2f62b5 : 0x7d838a);
  });
  put(awning, box, lambert(0xffffff), (o, [x, z, yaw, w, col], c) => {
    o.position.set(x, 2.85, z); o.rotation.set(0, yaw, 0); o.rotateX(-0.12); o.scale.set(w, 0.08, 1.8); c.setHex(col);
  });
  put(slab, box, lambert(0xffffff), (o, [x, z, yaw, w, y, col], c) => {
    o.position.set(x, y, z); o.rotation.set(0, yaw, 0); o.scale.set(w, 0.22, 0.9); c.setHex(col).multiplyScalar(0.92);
  });
}

/* ---------------- vehicles ---------------- */

function vehicle(parts, x, z, yaw) {
  const g = new THREE.Group();
  for (const [w, h, d, px, py, pz, col] of parts) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lambert(col));
    m.position.set(px, py, pz);
    m.castShadow = true;
    g.add(m);
  }
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  return g;
}
const tempo = (x, z, yaw) => vehicle([
  [1.4, 0.8, 2.8, 0, 0.75, 0, 0x2f9e44], [1.42, 0.9, 2.4, 0, 1.6, 0.15, 0xf2c94c], [1.3, 0.1, 0.6, 0, 1.2, -1.25, 0x9bd1ff],
  [0.3, 0.6, 0.6, 0, 0.3, -1.3, 0x1a1a1a], [1.5, 0.6, 0.6, 0, 0.3, 0.9, 0x1a1a1a],
], x, z, yaw);
const car = (x, z, yaw) => vehicle([
  [1.8, 0.7, 4.2, 0, 0.65, 0, 0x2b3550], [1.6, 0.6, 2.2, 0, 1.3, 0.2, 0x2b3550], [1.62, 0.4, 2, 0, 1.3, 0.2, 0x9bb7d4],
  [1.9, 0.6, 0.7, 0, 0.3, -1.3, 0x1a1a1a], [1.9, 0.6, 0.7, 0, 0.3, 1.3, 0x1a1a1a],
], x, z, yaw);
const cart = (x, z, yaw) => vehicle([
  [2.2, 0.1, 1.2, 0, 0.9, 0, 0x4a3b8f], [0.08, 0.9, 0.08, 0.9, 0.45, 0.5, 0x6a4a2e], [0.08, 0.9, 0.08, -0.9, 0.45, -0.5, 0x6a4a2e],
  [0.08, 0.9, 0.08, 0.9, 0.45, -0.5, 0x6a4a2e], [0.08, 0.9, 0.08, -0.9, 0.45, 0.5, 0x6a4a2e],
  [0.3, 0.35, 0.3, -0.6, 1.12, 0, 0xe03131], [0.3, 0.3, 0.3, 0, 1.1, 0.2, 0xf783ac], [0.3, 0.4, 0.3, 0.6, 1.15, -0.1, 0x1c7ed6],
], x, z, yaw);

/* ---------------- shared helpers for the kits ---------------- */

/** Brown and cream brick-tile cladding, as on the mandir gate pillars. */
let brickTile = null;
function brickTileTexture() {
  if (brickTile) return brickTile;
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 256;
  const c = cv.getContext('2d');
  c.fillStyle = '#e9dcc4'; c.fillRect(0, 0, 128, 256);
  for (let r = 0; r < 16; r++) for (let k = 0; k < 4; k++) {
    c.fillStyle = (r + k) % 3 === 0 ? '#e6d6b8' : (r + k) % 3 === 1 ? '#9c5a3c' : '#7e4630';
    c.fillRect(k * 32 + (r % 2) * 16 - 16 + 1, r * 16 + 1, 30, 14);
  }
  brickTile = new THREE.CanvasTexture(cv);
  brickTile.colorSpace = THREE.SRGBColorSpace;
  brickTile.wrapS = brickTile.wrapT = THREE.RepeatWrapping;
  brickTile.repeat.set(1, 2);
  return brickTile;
}

/** Red and white glazed tiles, as on the mandir's front chabutra (user's photo). */
let redTile = null;
function redTileTexture() {
  if (redTile) return redTile;
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 64;
  const c = cv.getContext('2d');
  c.fillStyle = '#f4efe8'; c.fillRect(0, 0, 256, 64);
  for (let k = 0; k < 16; k++) for (let r = 0; r < 4; r++) {
    const x = k * 16, y = r * 16;
    c.fillStyle = (k + r) % 2 ? '#c8322e' : '#f4efe8';
    c.fillRect(x + 1, y + 1, 14, 14);
    c.fillStyle = (k + r) % 2 ? '#f4efe8' : '#d9534a';
    c.beginPath(); c.moveTo(x + 8, y + 3); c.lineTo(x + 13, y + 8); c.lineTo(x + 8, y + 13); c.lineTo(x + 3, y + 8); c.fill();
  }
  redTile = new THREE.CanvasTexture(cv);
  redTile.colorSpace = THREE.SRGBColorSpace;
  redTile.wrapS = redTile.wrapT = THREE.RepeatWrapping;
  redTile.repeat.set(2, 1);
  return redTile;
}

/** Many coloured boxes in one draw call. item: {x, y, z, yaw, sx, sy, sz, col} (y = bottom). */
function boxes(scene, items) {
  if (!items.length) return;
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), lambert(0xffffff), items.length);
  const o = new THREE.Object3D(), c = new THREE.Color();
  items.forEach((it, i) => {
    o.position.set(it.x, it.y, it.z);
    o.rotation.set(0, it.yaw || 0, 0);
    o.scale.set(it.sx, it.sy, it.sz);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    m.setColorAt(i, c.setHex(it.col));
  });
  m.castShadow = m.receiveShadow = true;
  m.computeBoundingSphere();
  scene.add(m);
}

/** Closest point on any road to x,z: {q:[x,z], d: distance, hw: half width}. */
function nearestRoad(ways, x, z) {
  let best = { d: Infinity, q: [x, z - 1], hw: 2 };
  for (const w of ways) {
    if (!w.k.startsWith('h_')) continue;
    for (let i = 1; i < w.p.length; i++) {
      const a = w.p[i - 1], b = w.p[i], dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L));
      const q = [a[0] + t * dx, a[1] + t * dz], d = Math.hypot(q[0] - x, q[1] - z);
      if (d < best.d) best = { d, q, hw: ROAD_STYLE[w.k].w / 2 };
    }
  }
  return best;
}

/**
 * Shrimati Swarnlata Smarak Inter College (the long building behind the maidan, from the user's photo):
 * white plastered ground floor with dark windows, a red band, a strip of white panels framed in red,
 * bare brick above. Returns box items and the wall that faces the maidan (for the name board).
 */
function collegeFacade(h, toward) {
  const out = [], p = h.p, n = p.length, WHITE = 0xf1eee6, RED = 0xb8392e, DARK = 0x2b2b2b;
  let front = null, fs = -Infinity;
  for (let i = 0; i < n; i++) {
    const a = p[i], b = p[(i + 1) % n], ex = b[0] - a[0], ez = b[1] - a[1], L = Math.hypot(ex, ez);
    if (L < 2) continue;
    let nx = ez / L, nz = -ex / L;
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    if ((mx - h.x) * nx + (mz - h.z) * nz < 0) { nx = -nx; nz = -nz; }
    const yaw = Math.atan2(-ez, ex), ux = ex / L, uz = ez / L;
    const put = (t, w, y, sx, sy, sz, col) => out.push({ x: mx + ux * t + nx * w, y, z: mz + uz * t + nz * w, yaw, sx, sy, sz, col });
    put(0, 0.05, 0, L + 0.12, 3.3, 0.1, WHITE);
    const count = Math.floor(L / 3.2);
    for (let k = 0; k < count; k++) put(((k + 0.5) / count - 0.5) * L, 0.11, 0.9, 1.3, 1.5, 0.06, DARK);
    put(0, 0.08, 3.3, L + 0.2, 0.3, 0.16, RED);
    put(0, 0.06, 3.6, L + 0.12, 0.7, 0.1, WHITE);
    for (let t = -L / 2; t <= L / 2 + 0.01; t += 1.6) put(t, 0.1, 3.6, 0.12, 0.7, 0.06, RED);
    put(0, 0.08, 4.3, L + 0.2, 0.12, 0.14, RED);
    const tx = toward[0] - mx, tz = toward[1] - mz, score = ((tx * nx + tz * nz) / (Math.hypot(tx, tz) || 1)) * 10 + L * 0.1;
    if (score > fs) { fs = score; front = { mx, mz, nx, nz, ux, uz, L, yaw }; }
  }
  return { items: out, front };
}

/* ---------------- Jay Badadeo Baba: the old Shiv mandir in its maidan, with the Arogya Mandir and the school ---------------- */

function prepareMaidan(p, houses, ways, rnd) {
  const road = nearestRoad(ways, p.x, p.z);
  const f = [(road.q[0] - p.x) / (road.d || 1), (road.q[1] - p.z) / (road.d || 1)]; // towards the road
  const yaw = p.rot ?? yawFor(f[0], f[1]); // local -z = towards the road, local +x = left when you walk in
  const gz = -Math.max(8, road.d - road.hw - 2.5); // gate just off the road edge
  const at = (lx, lz) => [p.x + lx * Math.cos(yaw) + lz * Math.sin(yaw), p.z - lx * Math.sin(yaw) + lz * Math.cos(yaw)];

  // the long two-storey building at the back of the ground (largest footprint nearby)
  let big = null;
  for (const h of houses) if (Math.hypot(h.x - p.x, h.z - p.z) < 90 && (!big || h.area > big.area)) big = h;
  if (big && big.area > 300) Object.assign(big, { col: 0xa94f36, h: 6.6, floors: 2, hut: false, tank: false, gable: false, roof: undefined, parapet: undefined });

  // clear the open ground, then add the shrine plinth, Arogya Mandir and school block
  for (let i = houses.length - 1; i >= 0; i--) {
    const h = houses[i];
    if (h === big) continue;
    const [ax, az] = at(13, gz + 4), [sx, sz] = at(34, gz + 12);
    if (Math.hypot(h.x - p.x, h.z - p.z) < 26 || Math.hypot(h.x - ax, h.z - az) < 9 || Math.hypot(h.x - sx, h.z - sz) < 12) houses.splice(i, 1);
  }
  // the mandir's own front: p.face = compass heading its door looks towards (the user: towards the NE, 2027-01-01).
  // Only the mandir turns; the gate, the school and the Arogya Mandir keep facing the road.
  const roadHeading = Math.atan2(f[0], -f[1]);
  const turn = typeof p.face === 'number' ? roadHeading - (p.face * Math.PI) / 180 : 0;
  addHouse(houses, ...at(0, 0), 14, 8, yaw + turn, { col: 0xf6f1ec, h: 3.6, hidden: true }); // drawn by the kit
  addHouse(houses, ...at(13, gz + 4), 11, 6, yaw, { col: 0xe9c46a, h: 3.2, floors: 1 });
  addHouse(houses, ...at(34, gz + 12), 16, 7, yaw, { col: 0xf2c94c, h: 3.4, floors: 1 });

  return {
    build(scene) {
      const g = new THREE.Group();
      g.position.set(p.x, 0, p.z);
      g.rotation.y = yaw;
      let tgt = g;
      const add = (geo, col, x, y, z, ry = 0) => {
        const m = new THREE.Mesh(geo, lambert(col));
        m.position.set(x, y, z);
        m.rotation.y = ry;
        m.castShadow = m.receiveShadow = true;
        tgt.add(m);
        return m;
      };
      const flat = (geo, col, x, z) => { const m = add(geo, col, x, 0.02, z); m.rotation.x = -Math.PI / 2; m.castShadow = false; return m; };

      // the maidan: dry grass with a worn footpath
      flat(new THREE.CircleGeometry(38, 28), 0xb3ae6b, 4, 6);
      flat(new THREE.PlaneGeometry(2.4, Math.abs(gz) - 3), 0xc8b99c, 0, gz / 2 - 1.5).position.y = 0.03;

      // ---- the mandir (from the user's photos), turned to face p.face ----
      const mg = new THREE.Group();
      mg.rotation.y = turn;
      // the pieces below were laid out mirror-wise: seen from the front the photos have the bargad on the left,
      // the red-roofed shrine on the right and the taller shikhara on the right, so flip the group
      mg.scale.x = -1;
      g.add(mg);
      tgt = mg;
      // (user's photos, 2027-01-01) In this group -x is on your left as you face the door.
      const WHITE = 0xf7efec, PINK = 0xf0a0ad, ROSE = 0xe0607a, RED = 0xd8322a, GOLD = 0xd4a017, ARCH = 0x3b2b2b, BLUE = 0x5aa6e0;
      const SAFFRON = 0xf08a24;
      const halfTorus = (r, t) => new THREE.TorusGeometry(r, t, 5, 14, Math.PI); // upper half, in the xy plane
      // a seated murti: body, head, a little crown
      const murti = (x, y, z, col, s = 1) => {
        add(new THREE.BoxGeometry(0.55 * s, 0.35 * s, 0.45 * s).translate(0, 0.175 * s, 0), col, x, y, z);
        add(new THREE.BoxGeometry(0.34 * s, 0.45 * s, 0.3 * s).translate(0, 0.225 * s, 0), col, x, y + 0.35 * s, z);
        add(new THREE.SphereGeometry(0.15 * s, 7, 5), col, x, y + 0.92 * s, z);
        add(new THREE.ConeGeometry(0.1 * s, 0.2 * s, 6).translate(0, 0.1 * s, 0), GOLD, x, y + 1.02 * s, z);
      };

      // ground floor: a pale pink-white hall, red skirting, then a pink band and a thin blue slab edge
      add(new THREE.BoxGeometry(14, 3.6, 8).translate(0, 1.8, 0), WHITE, 0, 0, 0);
      add(new THREE.BoxGeometry(14.1, 0.5, 8.1).translate(0, 0.25, 0), RED, 0, 0, 0);
      add(new THREE.BoxGeometry(14.1, 0.3, 8.1).translate(0, 0.15, 0), PINK, 0, 3.15, 0);
      add(new THREE.BoxGeometry(14.25, 0.14, 8.25).translate(0, 0.07, 0), BLUE, 0, 3.45, 0);
      // the verandah: five arches with pink scalloped borders, pillars painted pink-red below
      for (const [ax, aw] of [[-5.6, 1.9], [-2.8, 1.9], [0, 2.0], [2.8, 1.9], [5.6, 1.9]]) {
        const r = aw / 2;
        add(new THREE.BoxGeometry(aw, 2.6 - r, 0.1).translate(0, (2.6 - r) / 2, 0), ARCH, ax, 0.5, -4.02);
        add(new THREE.CylinderGeometry(r, r, 0.1, 12, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), ARCH, ax, 3.1 - r, -4.02);
        add(halfTorus(r + 0.08, 0.09), PINK, ax, 3.1 - r, -4.06);
        for (let k = 1; k < 6; k++) {
          const t = (k / 6) * Math.PI;
          add(new THREE.SphereGeometry(0.11, 5, 4), ROSE, ax + Math.cos(t) * (r - 0.02), 3.1 - r + Math.sin(t) * (r - 0.02), -4.06);
        }
      }
      for (const px of [-6.9, -4.2, -1.4, 1.4, 4.2, 6.9]) {
        add(new THREE.BoxGeometry(0.8, 1.5, 0.16).translate(0, 0.75, 0), ROSE, px, 0.5, -4.06);
        add(new THREE.BoxGeometry(0.9, 0.12, 0.2), PINK, px, 2.15, -4.06);
      }
      // the front chabutra clad in red and white tiles, steps in the middle (user's photo 1)
      const tileMat = new THREE.MeshLambertMaterial({ map: redTileTexture() });
      for (const sx of [-1, 1]) {
        const c = add(new THREE.BoxGeometry(5.6, 0.85, 2.4).translate(0, 0.425, 0), 0xffffff, sx * 4.2, 0, -5.2);
        c.material = [tileMat, tileMat, lambert(0xd9d2c6), tileMat, tileMat, tileMat];
      }
      add(new THREE.BoxGeometry(2.8, 0.28, 1.2).translate(0, 0.14, 0), 0xe9e4da, 0, 0, -6);
      add(new THREE.BoxGeometry(2.8, 0.28, 1.2).translate(0, 0.14, 0), 0xe9e4da, 0, 0.28, -5.4);
      add(new THREE.BoxGeometry(2.8, 0.28, 1.2).translate(0, 0.14, 0), 0xe9e4da, 0, 0.56, -4.8);

      // first floor: a pink railing wall along the front, a taller pink base under the mandap with a dark board
      add(new THREE.BoxGeometry(14, 0.9, 0.25).translate(0, 0.45, 0), PINK, 0, 3.6, -3.9);
      add(new THREE.BoxGeometry(6, 1.15, 0.5).translate(0, 0.575, 0), PINK, 0, 3.6, -3.35);
      add(new THREE.BoxGeometry(1.4, 0.6, 0.05), 0x2a2a2e, 0, 4.25, -3.62);
      // small golden murtis on the parapet corners
      for (const mx of [-6.6, -3.6, 3.6, 6.6]) murti(mx, 4.5, -3.9, 0xd9a441, 0.8);
      // the murti mandap: three arches, each under a small pink gable, murtis inside
      add(new THREE.BoxGeometry(5.4, 2.6, 2.6).translate(0, 1.3, 0), WHITE, 0, 4.75, -1.6);
      add(new THREE.BoxGeometry(5.6, 0.25, 2.8).translate(0, 0.125, 0), BLUE, 0, 7.35, -1.6);
      const gable = new THREE.Shape([new THREE.Vector2(-0.85, 0), new THREE.Vector2(0.85, 0), new THREE.Vector2(0, 0.75)]);
      for (const mx of [-1.8, 0, 1.8]) {
        add(new THREE.BoxGeometry(1.3, 1.2, 0.1).translate(0, 0.6, 0), 0xf3e2c9, mx, 4.95, -2.92);
        add(new THREE.CylinderGeometry(0.65, 0.65, 0.1, 10, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), 0xf3e2c9, mx, 6.15, -2.92);
        add(halfTorus(0.72, 0.07), ROSE, mx, 6.15, -2.96);
        add(new THREE.ExtrudeGeometry(gable, { depth: 0.15, bevelEnabled: false }), ROSE, mx, 6.85, -3.02);
        murti(mx, 4.95, -2.75, mx === 0 ? 0x3a6fbf : SAFFRON, 1.1);
      }
      for (const px of [-2.7, -0.9, 0.9, 2.7]) add(new THREE.BoxGeometry(0.22, 2.1, 0.22).translate(0, 1.05, 0), WHITE, px, 4.75, -2.95);

      // two pointed shikharas behind the mandap: a white one on the left, a taller pinkish one on the right
      const shikhara = (x, z, r, h, col) => {
        add(new THREE.BoxGeometry(r * 1.4, 1.5, r * 1.4).translate(0, 0.75, 0), WHITE, x, 3.6, z);
        add(new THREE.BoxGeometry(r * 1.45, 0.3, r * 1.45).translate(0, 0.15, 0), RED, x, 5.1, z);
        add(new THREE.ConeGeometry(r, h, 4).translate(0, h / 2, 0), col, x, 5.4, z, Math.PI / 4);
        const top = 5.4 + h;
        add(new THREE.SphereGeometry(r * 0.13, 8, 6), GOLD, x, top - 0.15, z);
        for (let k = 0; k < 3; k++) add(new THREE.CylinderGeometry(r * (0.1 - k * 0.025), r * (0.1 - k * 0.025), 0.12, 8), GOLD, x, top + 0.15 + k * 0.3, z);
        add(new THREE.ConeGeometry(r * 0.05, 1.2, 6).translate(0, 0.6, 0), GOLD, x, top + 0.9, z);
      };
      shikhara(-3.8, 1.4, 2.3, 6.4, WHITE);
      shikhara(2.4, 1.8, 3.2, 8.6, 0xf3dfe3);

      // the open shrine on the right of the terrace: a red gable roof over a row of saffron murtis
      add(new THREE.BoxGeometry(3.8, 0.7, 2.6).translate(0, 0.35, 0), WHITE, 8.4, 3.6, -1.2);
      add(new THREE.BoxGeometry(3.85, 0.2, 2.65).translate(0, 0.1, 0), ROSE, 8.4, 3.6, -1.2);
      add(new THREE.BoxGeometry(3.8, 1.8, 0.2).translate(0, 0.9, 0), WHITE, 8.4, 4.3, -0.05);
      for (const [px, pz] of [[6.65, -2.35], [10.15, -2.35]]) add(new THREE.BoxGeometry(0.2, 1.8, 0.2).translate(0, 0.9, 0), WHITE, px, 4.3, pz);
      for (const mx of [-1.2, -0.4, 0.4, 1.2]) murti(8.4 + mx, 4.3, -1.6, SAFFRON, 0.9);
      const roof = new THREE.Shape([new THREE.Vector2(-1.7, 0), new THREE.Vector2(1.7, 0), new THREE.Vector2(0, 1.1)]);
      add(new THREE.ExtrudeGeometry(roof, { depth: 4.2, bevelEnabled: false }).translate(0, 0, -2.1).rotateY(Math.PI / 2), RED, 8.4, 6.1, -1.2);

      // red flags: tall bamboo poles with pennants, some long strips hanging down
      for (const [fx, fz, fh, long] of [[-3, -7.2, 7, 0], [1.6, -7, 9.5, 1], [4.5, -7.4, 6.5, 0], [-6.5, -6.6, 5.5, 1], [8, -6.2, 8.5, 0], [6, -3, 10, 1], [-1, -3.2, 8.2, 0]]) {
        add(new THREE.CylinderGeometry(0.04, 0.06, fh).translate(0, fh / 2, 0), 0xb59a6a, fx, 0, fz);
        const fl = add(new THREE.ConeGeometry(0.7, 2.2, 3).rotateZ(-Math.PI / 2), 0xe8322a, fx + 1.05, fh - 0.6, fz);
        fl.scale.z = 0.06;
        if (long) {
          const s = add(new THREE.BoxGeometry(0.45, 3.4, 0.03).translate(0, -1.7, 0), 0xe03a32, fx + 0.25, fh - 0.4, fz);
          s.rotation.z = 0.18;
        }
      }
      // Nandi facing the door
      add(new THREE.BoxGeometry(0.8, 0.8, 1.6).translate(0, 0.4, 0), 0xe9e4da, 0, 0, -9);
      add(new THREE.BoxGeometry(0.5, 0.55, 0.6).translate(0, 0.3, 0), 0xe9e4da, 0, 0.6, -8.1);

      // the huge old bargad on the left: a square yellow chabutra, aerial roots (Street View photos)
      add(new THREE.BoxGeometry(7.5, 0.7, 7.5).translate(0, 0.35, 0), 0xe0b43a, -15, 0, -1);
      add(new THREE.BoxGeometry(7.6, 0.08, 7.6).translate(0, 0.04, 0), 0xd1c7b3, -15, 0.7, -1);
      add(new THREE.CylinderGeometry(1.3, 2, 6, 7).translate(0, 3, 0), 0x5b4330, -15, 0.7, -1);
      for (let k = 0; k < 10; k++) {
        const a = k * 2.4, d = 4 + (k % 3) * 1.6;
        add(new THREE.CylinderGeometry(0.05, 0.05, 5.5, 4).translate(0, -2.75, 0), 0x4a3a2c, -15 + Math.cos(a) * d, 8, -1 + Math.sin(a) * d).castShadow = false;
      }
      add(new THREE.IcosahedronGeometry(9, 1), 0x3a6428, -15, 11, -1).scale.set(1.2, 0.8, 1.15);
      // a round stepped chabutra with a white cover near the bargad, and a red bench (guess: their exact spots)
      for (const [r, y] of [[2.2, 0], [1.8, 0.25], [1.4, 0.5]]) add(new THREE.CylinderGeometry(r, r, 0.25, 16).translate(0, 0.125, 0), 0x9a948a, -7, y, -10);
      add(new THREE.CylinderGeometry(2.4, 2.4, 0.06, 20), 0xf2f0ea, -7, 1.1, -10);
      add(new THREE.BoxGeometry(2, 0.08, 0.5), 0xc8322e, -2.5, 0.45, -12.5);
      add(new THREE.BoxGeometry(2, 0.5, 0.08), 0xc8322e, -2.5, 0.75, -12.25);
      for (const bx of [-0.9, 0.9]) add(new THREE.BoxGeometry(0.08, 0.45, 0.5).translate(0, 0.225, 0), 0x2f2a28, -2.5 + bx, 0, -12.5);
      tgt = g; // the bargad turns with the mandir (it stands on its left); the rest keeps facing the road

      // straw heaps in the ground
      for (const [x, z] of [[-12, 16], [18, 20]]) add(new THREE.SphereGeometry(2.2, 9, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0xc9a24f, x, 0, z).scale.y = 1.2;

      // gate (user's photo, 2027-01-01): pillars clad in brown and cream brick tiles, a white beam,
      // a white triangular pediment with the name in red, small white shikharas on the corners and the top
      const tile = brickTileTexture();
      for (const sx of [-4.2, 4.2]) {
        add(new THREE.BoxGeometry(1.2, 4.4, 1.2).translate(0, 2.2, 0), 0xffffff, sx, 0, gz).material = new THREE.MeshLambertMaterial({ map: tile });
        add(new THREE.BoxGeometry(1.5, 0.3, 1.5).translate(0, 0.15, 0), 0xeeeae0, sx, 4.4, gz);
        add(new THREE.ConeGeometry(0.45, 1.1, 4).translate(0, 0.55, 0), 0xf3efe6, sx, 4.7, gz, Math.PI / 4);
      }
      add(new THREE.BoxGeometry(10.4, 0.45, 1.3).translate(0, 0.225, 0), 0xeeeae0, 0, 4.4, gz);
      const ped = new THREE.Shape([new THREE.Vector2(-4.6, 0), new THREE.Vector2(4.6, 0), new THREE.Vector2(0, 1.9)]);
      add(new THREE.ExtrudeGeometry(ped, { depth: 0.5, bevelEnabled: false }).translate(0, 0, -0.25), 0xf3efe6, 0, 4.85, gz);
      add(new THREE.ConeGeometry(0.35, 1, 4).translate(0, 0.5, 0), 0xf3efe6, 0, 6.7, gz, Math.PI / 4);
      const flagPole = add(new THREE.CylinderGeometry(0.03, 0.03, 1.6).translate(0, 0.8, 0), 0xb59a6a, 0, 7.6, gz);
      flagPole.castShadow = false;
      const sign = makeBoard({
        w: 7.2, h: 1.0, bg: '#fbf7ee', border: '#c92a2a',
        lines: [{ text: 'ॐ जय बड़ादेव बाबा प्राचीन श्री दुर्गा देवी मंदिर ॐ', size: 0.62, color: '#c92a2a' }],
      });
      sign.position.set(0, 5.05, gz - 0.3);
      sign.rotation.y = Math.PI;
      g.add(sign);

      // Ayushman Arogya Mandir board
      const ar = makeBoard({ w: 10, h: 0.9, bg: '#f2d15c', border: null, lines: [{ text: 'आयुष्मान आरोग्य मंदिर', size: 0.7, color: '#8a1c1c' }] });
      ar.position.set(13, 2.6, gz + 0.9);
      ar.rotation.y = Math.PI;
      g.add(ar);

      // school: painted boundary wall along the road with its iron gate and name board
      const wallZ = gz + 0.5;
      for (let i = 0; i < 6; i++) {
        const x = 22 + i * 4 + 2;
        if (i === 3) continue; // gate gap
        const mat = makeMural(4, 2, i, i === 1 ? 'कचरा अलग-अलग करेंगे' : i === 4 ? 'बेटी बचाओ बेटी पढ़ाओ' : '');
        const plain = lambert(0xf2d15c);
        const w = new THREE.Mesh(new THREE.BoxGeometry(4, 2, 0.3).translate(0, 1, 0), [plain, plain, plain, plain, plain, mat]);
        w.position.set(x, 0, wallZ);
        w.rotation.y = Math.PI;
        w.castShadow = true;
        g.add(w);
      }
      // school gate (user's photo): a tall iron bar gate between yellow posts painted with children, the board on a frame above
      for (let i = 0; i <= 14; i++) add(new THREE.BoxGeometry(0.05, 2.5, 0.05).translate(0, 1.25, 0), 0x2f2a28, 34.2 + i * 0.257, 0, wallZ);
      for (const y of [0.3, 1.3, 2.45]) add(new THREE.BoxGeometry(3.6, 0.07, 0.07), 0x2f2a28, 36, y, wallZ);
      for (const sx of [33.7, 38.3]) add(new THREE.BoxGeometry(0.9, 2.9, 0.5).translate(0, 1.45, 0), 0xf2c94c, sx, 0, wallZ);
      for (const sx of [33.5, 38.5]) add(new THREE.BoxGeometry(0.1, 3.9, 0.1).translate(0, 1.95, 0), 0x6b6b66, sx, 0, wallZ - 0.1);
      for (const [tx, tz, r] of [[35, wallZ + 7, 8], [42, wallZ + 10, 9]]) {
        add(new THREE.CylinderGeometry(0.7, 1.1, 7, 7).translate(0, 3.5, 0), 0x5b4330, tx, 0, tz);
        add(new THREE.IcosahedronGeometry(r, 1), 0x4a7a32, tx, 10, tz).scale.set(1, 0.7, 1);
      }
      const sc = makeBoard({ w: 5.2, h: 0.7, bg: '#f08c1a', border: '#c92a2a', lines: [{ text: 'कम्पोजिट विद्यालय बड़ादेव', size: 0.7, color: '#8a1c1c' }] });
      sc.position.set(36, 3.5, wallZ - 0.15);
      sc.rotation.y = Math.PI;
      g.add(sc);
      scene.add(g);

      // Shrimati Swarnlata Smarak Inter College: the long building, a part-built third storey, its round tower
      if (big && big.area > 300) {
        const { items, front } = collegeFacade(big, [p.x, p.z]);
        let far = big.p[0], fd = -1;
        for (const q of big.p) { const d = Math.hypot(q[0] - p.x, q[1] - p.z); if (d > fd) { fd = d; far = q; } }
        const tx = far[0] + (big.x - far[0]) * 0.12, tz = far[1] + (big.z - far[1]) * 0.12;
        if (front) {
          // the third storey stands over the half nearest the tower: bare brick with small dark openings
          const { mx, mz, nx, nz, ux, uz, L, yaw: fy } = front;
          let depth = 0;
          for (const q of big.p) depth = Math.max(depth, -((q[0] - mx) * nx + (q[1] - mz) * nz));
          const len = L * 0.45, d3 = depth * 0.8, t = Math.sign((tx - mx) * ux + (tz - mz) * uz || 1) * L * 0.22;
          items.push({ x: mx + ux * t - nx * depth / 2, y: 6.6, z: mz + uz * t - nz * depth / 2, yaw: fy, sx: len, sy: 2.9, sz: d3, col: 0xa94f36 });
          const cnt = Math.floor(len / 2.6), w = (depth - d3) / 2 - 0.04;
          for (let k = 0; k < cnt; k++) {
            const u = t + ((k + 0.5) / cnt - 0.5) * len;
            items.push({ x: mx + ux * u - nx * w, y: 7.6, z: mz + uz * u - nz * w, yaw: fy, sx: 0.8, sy: 0.6, sz: 0.06, col: 0x2b2b2b });
          }
          // name board on the parapet over the middle of the front
          const sign = makeBoard({ w: 10, h: 1.3, bg: '#f4f1ea', border: '#b8392e', lines: [{ text: 'श्रीमती स्वर्णलता स्मारक इण्टर कॉलेज', size: 0.62, color: '#5a1a14' }] });
          sign.position.set(mx + nx * 0.25, 6.75, mz + nz * 0.25);
          sign.rotation.y = Math.atan2(nx, nz);
          scene.add(sign);
        }
        const tower = new THREE.Group();
        tower.position.set(tx, 0, tz);
        // white up to the roof, a red band, then bare brick with an arched window and a brick rim
        const t1 = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 6.6, 16).translate(0, 3.3, 0), lambert(0xf5f3ee));
        const t2 = new THREE.Mesh(new THREE.CylinderGeometry(3.08, 3.08, 0.5, 16).translate(0, 6.5, 0), lambert(0xb8392e));
        const t3 = new THREE.Mesh(new THREE.CylinderGeometry(2.85, 2.85, 4, 16).translate(0, 8.75, 0), lambert(0xa94f36));
        const t4 = new THREE.Mesh(new THREE.CylinderGeometry(3.05, 3.05, 0.45, 16).translate(0, 10.9, 0), lambert(0x9a4630));
        const t5 = new THREE.Mesh(new THREE.CylinderGeometry(3.02, 3.02, 0.35, 16).translate(0, 3.45, 0), lambert(0xb8392e));
        const dx = p.x - tx, dz = p.z - tz, dl = Math.hypot(dx, dz) || 1;
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.5, 0.3).translate(0, 0.75, 0), lambert(0x2b2b2b));
        win.position.set((dx / dl) * 2.75, 8, (dz / dl) * 2.75);
        win.rotation.y = Math.atan2(dx, dz);
        for (const t of [t1, t2, t3, t4, t5, win]) { t.castShadow = true; tower.add(t); }
        scene.add(tower);
        boxes(scene, items);
      }
    },
  };
}
