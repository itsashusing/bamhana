import { PLAY, PAKKA, ROAD_STYLE } from '../config.js';
import { pathLength, toLocal } from '../util/geo.js';

async function getJson(name, fallback) {
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}data/${name}`);
    if (!r.ok) throw new Error(`${name}: ${r.status}`);
    return await r.json();
  } catch (e) {
    if (fallback !== undefined) { console.warn(e); return fallback; }
    throw e;
  }
}

/** Map files made by the tools/ scripts. Roads are required, the rest can be missing. */
export async function loadData() {
  const [ways, buildings, places] = await Promise.all([
    getJson('ways.json'),
    getJson('buildings.json', []),
    getJson('places.json', []),
  ]);
  return { ways, buildings, places };
}

/** Cut each way to the play area. Small village roads are marked as lanes (trees, cows and poles go near them). */
export function clipWays(raw) {
  const inside = (p) => Math.abs(p[0]) < PLAY && Math.abs(p[1]) < PLAY;
  const out = [];
  for (const w of raw) {
    const lane = w.k === 'h_residential' || w.k === 'h_service' || (w.k === 'h_unclassified' && pathLength(w.p) < 700);
    let run = [];
    const flush = () => { if (run.length > 1) out.push({ k: w.k, p: run, lane }); run = []; };
    for (const p of w.p) { if (inside(p)) run.push(p); else flush(); }
    flush();
  }
  return out;
}

/** Footprints from satellite → houses. Height, colour and kachcha/pakka are guesses for now. */
/** A house record for a polygon a kit makes (open ring, no repeated first point): centroid, radius, area, winding. */
export function houseRecord(p, extra) {
  let ar = 0, cx = 0, cz = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i], c = p[(i + 1) % p.length];
    ar += a[0] * c[1] - c[0] * a[1];
    cx += a[0]; cz += a[1];
  }
  cx /= p.length; cz /= p.length;
  const r = Math.max(...p.map((q) => Math.hypot(q[0] - cx, q[1] - cz)));
  return { ...extra, p, x: cx, z: cz, r, area: Math.abs(ar / 2), ccw: ar > 0 };
}

/**
 * Cut big footprints that a lane runs through (the ML data sometimes merges a whole row of houses
 * over a lane) into the parts on either side of the strip a→b, hw from its middle.
 */
export function splitAlong(houses, a, b, hw, minArea = 300) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-d[1], d[0]];
  const s = (q) => (q[0] - a[0]) * n[0] + (q[1] - a[1]) * n[1], t = (q) => (q[0] - a[0]) * d[0] + (q[1] - a[1]) * d[1];
  // Sutherland–Hodgman against the half plane sign·s(q) >= hw
  const clip = (p, sign) => {
    const out = [];
    for (let i = 0; i < p.length; i++) {
      const P = p[i], Q = p[(i + 1) % p.length], sp = sign * s(P) - hw, sq = sign * s(Q) - hw;
      if (sp >= 0) out.push(P);
      if ((sp >= 0) !== (sq >= 0)) { const k = sp / (sp - sq); out.push([P[0] + (Q[0] - P[0]) * k, P[1] + (Q[1] - P[1]) * k]); }
    }
    return out;
  };
  for (let i = houses.length - 1; i >= 0; i--) {
    const h = houses[i];
    if (h.area < minArea || h.hidden) continue;
    const ss = h.p.map(s), ts = h.p.map(t);
    if (Math.min(...ss) > hw || Math.max(...ss) < -hw || Math.max(...ts) < 0 || Math.min(...ts) > L) continue;
    const { p, x, z, r, area, ccw, ...look } = h;
    const parts = [clip(p, 1), clip(p, -1)].filter((q) => q.length >= 3).map((q) => houseRecord(q, look)).filter((q) => q.area > 8);
    houses.splice(i, 1, ...parts);
  }
}

export function makeHouses(buildings, rnd) {
  const out = [];
  for (const b of buildings) {
    let p = b.p;
    const f = p[0], l = p[p.length - 1];
    if (f[0] === l[0] && f[1] === l[1]) p = p.slice(0, -1);
    if (p.length < 3) continue;
    let ar = 0, cx = 0, cz = 0;
    for (let i = 0; i < p.length; i++) {
      const a = p[i], c = p[(i + 1) % p.length];
      ar += a[0] * c[1] - c[0] * a[1];
      cx += a[0]; cz += a[1];
    }
    cx /= p.length; cz /= p.length;
    const area = Math.abs(ar / 2);
    const r = Math.max(...p.map((q) => Math.hypot(q[0] - cx, q[1] - cz)));
    const hut = area < 30 && rnd() < 0.45;
    const h = b.h > 0 ? b.h : hut ? 2.7 + rnd() * 0.4 : area > 80 && rnd() < 0.4 ? 6.2 : 3.2 + rnd() * 0.3;
    // kachcha / small old houses: bare brick or mud walls with a sloped khaprail roof
    const gable = p.length === 4 && (hut || (area < 70 && rnd() < 0.3));
    out.push({
      x: cx, z: cz, r, p, area, ccw: ar > 0, hut, h: gable ? 2.6 + rnd() * 0.3 : h, gable,
      roof: gable ? rnd.pick([0x7a5646, 0x6b5245, 0x84604c]) : undefined,
      parapet: gable ? false : undefined,
      col: gable ? rnd.pick([0xa0583c, 0x9b6a4a, 0xa94f36]) : hut ? 0xa8794f : rnd.pick(PAKKA),
      tank: !hut && !gable && area > 35 && rnd() < 0.45,
    });
  }
  return out;
}

/**
 * OSM roads and Microsoft footprints are a few metres apart in places, so a house can sit on a
 * village road and block it. Push such a house sideways off the road (at most MAX m, BIG_MAX for a
 * big one); drop it if it needs more. Very big footprints (over HUGE m², the mandir maidan's
 * buildings) stay where they are: landmark kits use them.
 * Only village roads (unclassified / residential / service); the main roads are clear already.
 */
export function clearRoads(houses, ways, { MAX = 5, BIG_MAX = 8, HUGE = 500, margin = 0.6 } = {}) {
  const segs = [];
  for (const w of ways) {
    if (w.k !== 'h_unclassified' && w.k !== 'h_residential' && w.k !== 'h_service') continue;
    const hw = ROAD_STYLE[w.k].w / 2 + margin;
    for (let i = 1; i < w.p.length; i++) segs.push({ a: w.p[i - 1], b: w.p[i], hw });
  }
  const drop = new Set();
  let moved = 0;
  for (const h of houses) {
    if (h.area > HUGE) continue;
    const max = h.area > 150 ? BIG_MAX : MAX;
    for (let pass = 0; pass < 3; pass++) {
      let hit = false;
      for (const { a, b, hw } of segs) {
        const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
        if (L < 0.1 || Math.hypot(h.x - (a[0] + b[0]) / 2, h.z - (a[1] + b[1]) / 2) > L / 2 + h.r + hw) continue;
        const ux = dx / L, uz = dz / L, nx = -uz, nz = ux;
        // sample the outline every metre; only points beside this segment count
        let minD = Infinity, any = false;
        const side = Math.sign((h.x - a[0]) * nx + (h.z - a[1]) * nz) || 1;
        const n = h.p.length;
        for (let i = 0; i < n; i++) {
          const p = h.p[i], q = h.p[(i + 1) % n], el = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.max(1, Math.ceil(el));
          for (let j = 0; j < k; j++) {
            const x = p[0] + ((q[0] - p[0]) * j) / k, z = p[1] + ((q[1] - p[1]) * j) / k;
            const t = (x - a[0]) * ux + (z - a[1]) * uz;
            if (t < 0 || t > L) continue;
            const d = ((x - a[0]) * nx + (z - a[1]) * nz) * side;
            if (d < hw) { any = true; minD = Math.min(minD, d); }
          }
        }
        if (!any) continue;
        const push = hw - minD;
        if (push > max) { drop.add(h); break; }
        const px = nx * side * push, pz = nz * side * push;
        h.p = h.p.map(([x, z]) => [x + px, z + pz]);
        h.x += px; h.z += pz; hit = true; moved++;
      }
      if (!hit || drop.has(h)) break;
    }
  }
  for (let i = houses.length - 1; i >= 0; i--) if (drop.has(houses[i])) houses.splice(i, 1);
  return { moved, dropped: drop.size };
}

/**
 * places.json entries: {name, lat, lon} or {name, x, z} or {name, near: "h_primary"|"rail"|...}
 * ("near" = the point of that road kind closest to the pin).
 */
export function resolvePlaces(list, ways) {
  const out = [];
  for (const p of list) {
    let x = p.x, z = p.z;
    if (typeof p.lat === 'number' && typeof p.lon === 'number') [x, z] = toLocal(p.lat, p.lon);
    else if (p.near) {
      let bd = Infinity;
      for (const w of ways) if (w.k === p.near) for (const q of w.p) {
        const d = Math.hypot(q[0], q[1]);
        if (d < bd) { bd = d; x = q[0]; z = q[1]; }
      }
    }
    if (typeof x === 'number' && typeof z === 'number') out.push({ ...p, name: p.name, type: p.type || 'place', x, z });
  }
  return out;
}
