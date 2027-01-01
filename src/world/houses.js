import * as THREE from 'three';
import { HouseIndex } from './spatial.js';
import { instanced, place, finish, lambert } from './instancing.js';
import { TILE, tileUV, houseAtlas } from './textures.js';

const ROOF = 0xb3ab9c;
/** Bare, unplastered brick (house colours that mean "no plaster"). */
const BRICK = new Set([0xb5553a, 0xa94f36, 0xc2603f, 0xb4664b, 0xa0583c]);
const MUD = new Set([0x9b6a4a, 0xa8794f]);
const BAY = 3; // metres of wall per window bay

/** A tiny stable hash of a house, so its look doesn't depend on the order of rnd() calls. */
const hash = (h, k) => { const s = Math.sin(h.x * 12.9898 + h.z * 78.233 + k * 37.719) * 43758.5453; return s - Math.floor(s); };

/**
 * Every footprint pulled up into walls + roof, all in one textured mesh.
 * Walls are cut into ~3 m bays per floor; each bay gets a window, a door or plain wall from the atlas.
 * Pakka houses get a parapet and sometimes a black water tank; small old ones a khaprail gable roof.
 */
export function buildHouses(scene, houses, ren) {
  const index = new HouseIndex();
  const pos = [], nor = [], col = [], uv = [];
  const A = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3();
  function tri(a, b, c, n, cl, ta, tb, tc) {
    A.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    B.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    N.crossVectors(A, B);
    const flip = N.x * n[0] + N.y * n[1] + N.z * n[2] < 0;
    const v = flip ? [a, c, b] : [a, b, c], t = flip ? [ta, tc, tb] : [ta, tb, tc];
    for (let i = 0; i < 3; i++) {
      pos.push(v[i][0], v[i][1], v[i][2]); nor.push(n[0], n[1], n[2]); col.push(cl.r, cl.g, cl.b); uv.push(t[i][0], t[i][1]);
    }
  }
  /** Wall quad a→b from y0 to y1 with tile i stretched over it (v1 = how much of the tile's height). */
  function quad(a, b, y0, y1, n, cl, i, v1 = 1) {
    const p00 = [a[0], y0, a[1]], p10 = [b[0], y0, b[1]], p11 = [b[0], y1, b[1]], p01 = [a[0], y1, a[1]];
    const t00 = tileUV(i, 0, 1 - v1), t10 = tileUV(i, 1, 1 - v1), t11 = tileUV(i, 1, 1), t01 = tileUV(i, 0, 1);
    tri(p00, p10, p11, n, cl, t00, t10, t11);
    tri(p00, p11, p01, n, cl, t00, t11, t01);
  }

  const nTank = houses.filter((h) => h.tank).length;
  const tanks = instanced(scene, new THREE.CylinderGeometry(0.62, 0.62, 1.2, 12).translate(0, 0.6, 0), lambert(0x1c1c1c), nTank, true);
  const lids = instanced(scene, new THREE.CylinderGeometry(0.3, 0.45, 0.18, 10).translate(0, 1.29, 0), lambert(0x2a2a2a), nTank, false);

  for (const h of houses) {
    index.add(h);
    if (h.hidden) continue; // a landmark kit draws this one itself
    const p = h.p, n = p.length, s = h.ccw ? 1 : -1;
    const brick = BRICK.has(h.col) && !h.kiosk, mud = !brick && (h.hut || MUD.has(h.col));
    const shade = 0.86 + hash(h, 1) * 0.14;
    const wall = brick || mud ? new THREE.Color(shade, shade, shade) : new THREE.Color(h.col);
    const plainT = brick ? TILE.BR_PLAIN : mud ? TILE.MUD : TILE.PL_PLAIN;
    const winT = brick ? (hash(h, 2) < 0.5 ? TILE.BR_WIN : TILE.BR_WIN2) : hash(h, 2) < 0.5 ? TILE.PL_WIN : TILE.PL_WIN2;
    const doorT = brick || mud ? TILE.BR_DOOR : TILE.PL_DOOR, upperT = brick ? TILE.BR_WIN2 : TILE.PL_UPPER;
    const floors = Math.max(1, h.floors || Math.round(h.h / 3)), fh = h.h / floors;
    const top = h.hut || h.parapet === false || h.kiosk ? h.h : h.h + 0.75;

    let front = 0, best = 0;
    for (let i = 0; i < n; i++) { const L = Math.hypot(p[(i + 1) % n][0] - p[i][0], p[(i + 1) % n][1] - p[i][1]); if (L > best) { best = L; front = i; } }

    for (let i = 0; i < n; i++) {
      const a = p[i], b = p[(i + 1) % n], ex = b[0] - a[0], ez = b[1] - a[1], l = Math.hypot(ex, ez) || 1;
      const nr = [(s * ez) / l, 0, (-s * ex) / l];
      const bays = Math.max(1, Math.round(l / BAY)), bw = l / bays;
      for (let c = 0; c < bays; c++) {
        const q0 = [a[0] + (ex * c) / bays, a[1] + (ez * c) / bays], q1 = [a[0] + (ex * (c + 1)) / bays, a[1] + (ez * (c + 1)) / bays];
        for (let f = 0; f < floors; f++) {
          const r = hash(h, 10 + i * 31 + c * 7 + f * 3);
          let t = plainT;
          if (h.kiosk || h.plain) t = plainT; // plain: a kit dresses these walls itself
          else if (f === 0 && i === front && c === bays >> 1) t = doorT;
          else if (mud) t = plainT;
          else if (bw > 1.7 && r < (f ? 0.75 : 0.6)) t = f ? upperT : winT;
          quad(q0, q1, f * fh, (f + 1) * fh, nr, wall, t);
        }
        if (top > h.h) quad(q0, q1, h.h, top, nr, wall, brick ? TILE.BR_PARA : TILE.PL_PARA, 0.33);
      }
    }

    if (h.gable && n === 4) gableRoof(h, p, wall, plainT, tri);
    else {
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const q of p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
      const rc = new THREE.Color(h.roof !== undefined ? h.roof : h.hut ? 0xd8c08a : ROOF);
      const T = (q) => tileUV(h.hut ? TILE.THATCH : TILE.ROOF, (q[0] - x0) / (x1 - x0 || 1), (q[1] - z0) / (z1 - z0 || 1));
      for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(p.map((q) => new THREE.Vector2(q[0], q[1])), [])) {
        tri([p[i][0], h.h, p[i][1]], [p[j][0], h.h, p[j][1]], [p[k][0], h.h, p[k][1]], [0, 1, 0], rc, T(p[i]), T(p[j]), T(p[k]));
      }
    }
    if (h.tank) {
      const q = p[0], d = Math.hypot(h.x - q[0], h.z - q[1]) || 1, k = Math.min(0.45, 1.6 / d);
      place(tanks, q[0] + (h.x - q[0]) * k, h.h, q[1] + (h.z - q[1]) * k, 0, 1, 1, 1);
      place(lids, q[0] + (h.x - q[0]) * k, h.h, q[1] + (h.z - q[1]) * k, 0, 1, 1, 1);
    }
  }
  finish(tanks);
  finish(lids);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, map: houseAtlas(ren), side: THREE.DoubleSide }));
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
  return index;
}

/**
 * Sloped khaprail (clay tile) or thatch roof on a 4-corner footprint: ridge along the long side,
 * two slopes hanging a little past the walls, wall-textured triangles at the two short ends.
 */
function gableRoof(h, p, wallCol, wallTile, tri) {
  const rise = h.rise || 1.3, y = h.h, over = 0.35;
  const len = (i) => Math.hypot(p[(i + 1) % 4][0] - p[i][0], p[(i + 1) % 4][1] - p[i][1]);
  const s = len(0) + len(2) < len(1) + len(3) ? 0 : 1; // edges s and s+2 are the short ends
  const P = (i) => [p[i % 4][0], y, p[i % 4][1]];
  const mid = (i) => [(p[i % 4][0] + p[(i + 1) % 4][0]) / 2, y + rise, (p[i % 4][1] + p[(i + 1) % 4][1]) / 2];
  const r0 = mid(s), r1 = mid(s + 2);
  const up = (a, b, c) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1;
    n = n.map((x) => x / l);
    return n[1] < 0 ? n.map((x) => -x) : n;
  };
  // ridge direction, used to stretch the roof past both gable ends
  const rx = r1[0] - r0[0], rz = r1[2] - r0[2], rl = Math.hypot(rx, rz) || 1, ux = rx / rl, uz = rz / rl;
  const R0 = [r0[0] - ux * over, r0[1], r0[2] - uz * over], R1 = [r1[0] + ux * over, r1[1], r1[2] + uz * over];
  /** eave corner: pushed away from the ridge line (and down along the slope) and past the gable end */
  const eave = (q, r, sign) => {
    const dx = q[0] - r[0], dz = q[2] - r[2];
    const along = dx * ux + dz * uz, px = dx - ux * along, pz = dz - uz * along, pl = Math.hypot(px, pz) || 1, k = over / pl;
    return [q[0] + px * k + ux * over * sign, y - rise * k, q[2] + pz * k + uz * over * sign];
  };
  const a = eave(P(s + 1), r0, -1), b = eave(P(s + 2), r1, 1), c = eave(P(s + 3), r1, 1), d = eave(P(s + 4), r0, -1);
  const roofTile = h.hut ? TILE.THATCH : TILE.KHAPRAIL;
  const k = 0.82 + (Math.sin(h.x * 3.1 + h.z) * 0.5 + 0.5) * 0.18;
  const rc = new THREE.Color(k, k, k);
  const T = (u, v) => tileUV(roofTile, u, v);
  const n1 = up(a, b, R1);
  tri(a, b, R1, n1, rc, T(0, 0), T(1, 0), T(1, 1));
  tri(a, R1, R0, n1, rc, T(0, 0), T(1, 1), T(0, 1));
  const n2 = up(c, d, R0);
  tri(c, d, R0, n2, rc, T(0, 0), T(1, 0), T(1, 1));
  tri(c, R0, R1, n2, rc, T(0, 0), T(1, 1), T(0, 1));

  const g = (i, r) => {
    const e0 = P(i), e1 = P(i + 1), ex = e1[0] - e0[0], ez = e1[2] - e0[2], l = Math.hypot(ex, ez) || 1;
    const n = [ez / l, 0, -ex / l], hv = Math.min(1, rise / 3);
    tri(e0, e1, r, n, wallCol, tileUV(wallTile, 0, 0), tileUV(wallTile, 1, 0), tileUV(wallTile, 0.5, hv));
  };
  g(s, r0); g(s + 2, r1);
}
