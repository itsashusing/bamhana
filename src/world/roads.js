import * as THREE from 'three';
import { ROAD_STYLE } from '../config.js';
import { RoadIndex } from './spatial.js';
import { roadTextures } from './textures.js';

/** Which painted surface each ribbon gets, and how many metres one texture tile covers along it. */
const SURFACE = { h_primary: ['asphalt', 10], h_secondary: ['asphalt', 8], h_unclassified: ['worn', 6], h_residential: ['concrete', 4.5], h_service: ['dirt', 4], water: ['water', 14], ballast: ['ballast', 7] };

/** Flat strips along the real OSM lines: roads, canal with green banks, railway with two rails. */
export function buildRoads(scene, ways, ren) {
  const tex = roadTextures(ren);
  const acc = {};
  function ribbon(name, col, pts, w, y) {
    const a = acc[name] || (acc[name] = { col, pos: [], idx: [], uv: [] });
    const rep = SURFACE[name] ? SURFACE[name][1] : w;
    let run = 0;
    const base = a.pos.length / 3;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[Math.max(i - 1, 0)], q = pts[Math.min(i + 1, pts.length - 1)];
      const dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1;
      const nx = (-dz / l) * w / 2, nz = (dx / l) * w / 2;
      if (i) run += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      a.pos.push(pts[i][0] + nx, y, pts[i][1] + nz, pts[i][0] - nx, y, pts[i][1] - nz);
      a.uv.push(0, run / rep, 1, run / rep);
      if (i) { const j = base + (i - 1) * 2; a.idx.push(j, j + 2, j + 1, j + 1, j + 2, j + 3); } // wound to face up
    }
  }
  const offset = (pts, d) => pts.map((p, i) => {
    const a = pts[Math.max(i - 1, 0)], b = pts[Math.min(i + 1, pts.length - 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    return [p[0] - (dz / l) * d, p[1] + (dx / l) * d];
  });

  const index = new RoadIndex();
  for (const w of ways) {
    const s = ROAD_STYLE[w.k];
    if (!s) continue;
    if (w.k === 'water') { ribbon('bank', 0x6c8746, w.p, 26, 0.03); ribbon('water', s.c, w.p, s.w, s.y); }
    else if (w.k === 'rail') {
      ribbon('ballast', s.c, w.p, s.w, s.y);
      ribbon('rail', 0x3a3a3a, offset(w.p, 0.8), 0.3, 0.1);
      ribbon('rail', 0x3a3a3a, offset(w.p, -0.8), 0.3, 0.1);
    } else {
      ribbon(w.k, s.c, w.p, s.w, s.y);
      if (w.k === 'h_primary' || w.k === 'h_secondary') {
        ribbon('edge', 0xdcd6c4, offset(w.p, s.w / 2 - 0.5), 0.25, s.y + 0.004);
        ribbon('edge', 0xdcd6c4, offset(w.p, -s.w / 2 + 0.5), 0.25, s.y + 0.004);
      }
    }
    const hw = w.k === 'water' ? 13 : s.w / 2;
    for (let i = 1; i < w.p.length; i++) index.add(w.p[i - 1], w.p[i], hw, w.k.startsWith('h_'), w.k);
  }

  for (const k in acc) {
    const a = acc[k], geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(a.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(a.pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(a.uv, 2));
    geo.setIndex(a.idx);
    const map = SURFACE[k] && tex[SURFACE[k][0]];
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: map ? 0xffffff : a.col, map: map || null, side: THREE.DoubleSide }));
    m.receiveShadow = true;
    scene.add(m);
  }
  return index;
}

/** Points every ~20 m along village lanes (for placing trees, cows). */
export function lanePoints(ways) {
  const pts = [];
  for (const w of ways) if (w.lane) for (let i = 1; i < w.p.length; i++) {
    const a = w.p[i - 1], b = w.p[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 20);
    for (let t = 0; t <= n; t++) pts.push([a[0] + ((b[0] - a[0]) * t) / n, a[1] + ((b[1] - a[1]) * t) / n]);
  }
  return pts;
}
