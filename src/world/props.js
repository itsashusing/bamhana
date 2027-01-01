import * as THREE from 'three';
import { PLAY, ROAD_STYLE, LEAF } from '../config.js';
import { instanced, place, finish, lambert } from './instancing.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeRand } from '../util/rand.js';

/**
 * A leafy crown from several lumpy blobs, flat shaded, darker underneath (fake shade).
 * Unit size: about 2 m wide, centred at the origin.
 */
export function crownGeometry(seed) {
  const r = makeRand(seed), parts = [];
  const blobs = [[0, 0.15, 0, 0.75], [0.55, -0.05, 0.1, 0.55], [-0.5, 0, -0.15, 0.58], [0.1, -0.1, 0.55, 0.5], [-0.05, 0.05, -0.55, 0.52], [0.05, 0.55, 0.05, 0.5]];
  for (const [x, y, z, s] of blobs) {
    const g = new THREE.IcosahedronGeometry(s, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (0.85 + r() * 0.3) + x, p.getY(i) * (0.8 + r() * 0.3) + y, p.getZ(i) * (0.85 + r() * 0.3) + z);
    parts.push(g.toNonIndexed());
  }
  const g = mergeGeometries(parts);
  g.computeVertexNormals();
  const p = g.attributes.position, c = [];
  for (let i = 0; i < p.count; i++) { const k = 0.55 + Math.min(1, Math.max(0, (p.getY(i) + 0.7) / 1.5)) * 0.5 + (r() - 0.5) * 0.08; c.push(k, k, k); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return g;
}

/** Trunk with two branches going up into the crown. Unit height 1. */
export function trunkGeometry() {
  const t = new THREE.CylinderGeometry(0.2, 0.34, 1, 6).translate(0, 0.5, 0);
  const b1 = new THREE.CylinderGeometry(0.08, 0.14, 0.6, 5).translate(0, 0.3, 0).rotateZ(0.7).translate(0.05, 0.75, 0);
  const b2 = new THREE.CylinderGeometry(0.07, 0.12, 0.55, 5).translate(0, 0.27, 0).rotateX(-0.6).translate(0, 0.8, 0.02);
  return mergeGeometries([t.toNonIndexed(), b1.toNonIndexed(), b2.toNonIndexed()]);
}

/** Trees: some around the lanes, the rest in the fields away from the big roads. */
export function buildTrees(scene, w, rnd) {
  // Every try draws the same 9 numbers, used or not, so a kit that moves a house or adds a lane
  // only changes the trees right there: the rest of the village (and the rnd() stream after it) stays put.
  const trees = [];
  for (let n = 0; n < 9000; n++) {
    const r = Array.from({ length: 9 }, () => rnd());
    if (trees.length >= 2600) continue;
    let x, z;
    if (n % 3 === 0 && w.lanePts.length) {
      const p = w.lanePts[Math.floor(r[0] * w.lanePts.length)];
      x = p[0] + (r[1] - 0.5) * 90;
      z = p[1] + (r[2] - 0.5) * 90;
    } else {
      x = (r[1] * 2 - 1) * PLAY;
      z = (r[2] * 2 - 1) * PLAY;
      if (r[0] < 0.6 && w.roads.nearest(x, z).m > 25) continue;
    }
    if (w.roads.nearest(x, z).m < 3 || w.houses.near(x, z, 3)) continue;
    // kits built from photos keep random trees off their ground
    if ((w.noTrees || []).some((c) => Math.hypot(x - c.x, z - c.z) < c.r)) continue;
    trees.push([x, z, 3 + r[3] * 3.5, 2 + r[4] * 2.5, r[5], r[6], r[7], r[8]]);
  }
  const trunks = instanced(scene, trunkGeometry(), lambert(0x5e4630), trees.length, true);
  const leafMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const crowns = [crownGeometry(3), crownGeometry(8)].map((g) => instanced(scene, g, leafMat, trees.length, true));
  for (const t of trees) {
    place(trunks, t[0], 0, t[1], t[4] * 6, 1 + t[2] * 0.1, t[3], 1 + t[2] * 0.1);
    w.obstacles.add(t[0], t[1], 0.32 * (1 + t[2] * 0.1));
    const c = crowns[t[5] < 0.5 ? 0 : 1];
    place(c, t[0], t[3] + t[2] * 0.45, t[1], t[6] * 6, t[2], t[2] * 0.8, t[2], LEAF[Math.floor(t[7] * LEAF.length)]);
  }
  finish(trunks);
  crowns.forEach(finish);
}

/** Electric poles every 45 m beside roads that pass houses, with two wires between them. */
export function buildPoles(scene, w) {
  const pts = [], wires = [];
  for (const way of w.ways) {
    if (!way.k.startsWith('h_')) continue;
    const hw = ROAD_STYLE[way.k].w / 2 + 1.3;
    let run = 0, prev = null;
    for (let i = 1; i < way.p.length; i++) {
      const a = way.p[i - 1], b = way.p[i];
      let dx = b[0] - a[0], dz = b[1] - a[1];
      const L = Math.hypot(dx, dz);
      if (L < 1) continue;
      dx /= L; dz /= L;
      for (let t = (45 - (run % 45)) % 45; t < L; t += 45) {
        const x = a[0] + dx * t - dz * hw, z = a[1] + dz * t + dx * hw;
        if (!w.houses.near(x, z, 70)) { prev = null; continue; }
        const q = [x, z, Math.atan2(-dz, dx)];
        pts.push(q);
        if (prev) wires.push(prev, q);
        prev = q;
      }
      run += L;
    }
  }
  const poles = instanced(scene, new THREE.CylinderGeometry(0.1, 0.16, 8, 5).translate(0, 4, 0), lambert(0x9c9b94), pts.length, true);
  const arms = instanced(scene, new THREE.BoxGeometry(1.4, 0.12, 0.12).translate(0, 7.6, 0), lambert(0x6b6b66), pts.length, false);
  for (const q of pts) { place(poles, q[0], 0, q[1], q[2], 1, 1, 1); place(arms, q[0], 0, q[1], q[2], 1, 1, 1); w.obstacles.add(q[0], q[1], 0.18); }
  finish(poles);
  finish(arms);

  const wp = [];
  for (let i = 0; i < wires.length; i += 2) {
    const a = wires[i], b = wires[i + 1];
    for (const o of [-0.6, 0.6]) {
      wp.push(a[0] + o * Math.cos(a[2]), 7.65, a[1] - o * Math.sin(a[2]), b[0] + o * Math.cos(b[2]), 7.65, b[1] - o * Math.sin(b[2]));
    }
  }
  const wg = new THREE.BufferGeometry();
  wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3));
  scene.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x2a2a2a })));
}

/** Bhusa (straw) heaps next to some houses. */
export function buildStrawHeaps(scene, w, rnd) {
  const heaps = instanced(scene, new THREE.SphereGeometry(1, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), lambert(0xd6b65a), w.houses.list.length, true);
  for (const h of w.houses.list) {
    if (rnd() > 0.16) continue;
    const an = rnd() * 6.28, d = h.r + 3 + rnd() * 3, x = h.x + Math.cos(an) * d, z = h.z + Math.sin(an) * d;
    if (w.roads.nearest(x, z).m < 3 || w.houses.near(x, z, 2.5)) continue;
    const s = 1.6 + rnd() * 1.2;
    place(heaps, x, 0, z, 0, s, s * 1.3, s);
    w.obstacles.add(x, z, s * 0.85);
  }
  finish(heaps);
}

/** Cows standing near the lanes (they don't move yet). */
export function buildCows(scene, w, rnd, max = 60) {
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const body = instanced(scene, box, lambert(0xffffff), max, true);
  const head = instanced(scene, box, lambert(0xffffff), max, true);
  for (let n = 0; n < 400 && body.count < max && w.lanePts.length; n++) {
    const p = rnd.pick(w.lanePts);
    const x = p[0] + (rnd() - 0.5) * 24, z = p[1] + (rnd() - 0.5) * 24;
    if (w.roads.nearest(x, z).m < 1.5 || w.houses.near(x, z, 2)) continue;
    const r = rnd() * 6, col = rnd() < 0.6 ? 0x2b2b2b : 0xe9e4da, c = Math.cos(r), s = Math.sin(r);
    place(body, x, 0.75, z, r, 0.8, 0.9, 1.8, col);
    place(head, x - s * 1.1, 1.1, z - c * 1.1, r, 0.5, 0.5, 0.7, col);
    for (const o of [-0.5, 0.5, -1.1]) w.obstacles.add(x + s * o, z + c * o, o === -1.1 ? 0.3 : 0.5); // body (two circles) and head
  }
  finish(body);
  finish(head);
}
