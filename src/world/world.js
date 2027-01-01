import { SEED } from '../config.js';
import { makeRand } from '../util/rand.js';
import { clipWays, makeHouses, resolvePlaces, clearRoads } from './data.js';
import { buildGround } from './ground.js';
import { buildRoads, lanePoints } from './roads.js';
import { buildHouses } from './houses.js';
import { buildTrees, buildPoles, buildStrawHeaps, buildCows } from './props.js';
import { buildPlaceMarkers } from './places.js';
import { buildCountryside } from './countryside.js';
import { prepareLandmarks, buildLandmarks } from './landmarks.js';
import { PointIndex } from './spatial.js';

/**
 * Builds the whole village into the scene and returns what gameplay needs:
 * roads / houses indexes for collisions, the places to find and a start spot.
 */
export function buildWorld(scene, ren, data) {
  const rnd = makeRand(SEED);
  const ways = clipWays(data.ways);
  const houseList = makeHouses(data.buildings, rnd);
  clearRoads(houseList, ways);

  const places = resolvePlaces(data.places, ways);
  const kits = prepareLandmarks(places, houseList, ways, rnd);

  // lanes a kit adds (kit: true) stay out of lanePts, which seeds the random trees: adding one must not reshuffle the village
  const w = { ways, ren, lanePts: lanePoints(ways.filter((way) => !way.kit)) };
  const ground = buildGround(scene, ren, houseList, rnd);
  w.roads = buildRoads(scene, ways, ren);
  w.houses = buildHouses(scene, houseList, ren);
  w.noTrees = kits.flatMap((k) => k.noTrees || []);
  w.obstacles = new PointIndex(); // trunks, poles, cows, heaps: things the bike can crash into
  buildTrees(scene, w, rnd);
  buildPoles(scene, w);
  buildStrawHeaps(scene, w, rnd);
  buildCows(scene, w, rnd);
  buildLandmarks(scene, w, kits);
  buildCountryside(scene, w, makeRand(31), ground, places.filter((p) => p.type && p.type !== 'place').map((p) => ({ x: p.x, z: p.z, r: 70 })));

  w.places = places;
  buildPlaceMarkers(scene, w.places);
  w.start = startSpot(w, places);
  return w;
}

/**
 * Start at the place marked "start": true (on its village road, facing in).
 * Without one: the road closest to the busiest 150 m block of houses.
 */
const VILLAGE = [750, 500]; // the densest part of the village

function startSpot(w, places) {
  const s0 = places.find((p) => p.start);
  if (s0 && s0.type !== 'chauraha') {
    // on the village road beside the place, facing along it towards the village
    let bd = Infinity, best = null;
    for (const way of w.ways) if (way.k.startsWith('h_') && way.k !== 'h_primary' && !way.kit) for (let i = 1; i < way.p.length; i++) {
      const a = way.p[i - 1], b = way.p[i];
      const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((s0.x - a[0]) * dx + (s0.z - a[1]) * dz) / l2));
      const x = a[0] + dx * t, z = a[1] + dz * t, d = Math.hypot(x - s0.x, z - s0.z);
      if (d < bd) { bd = d; best = { x, z, dx, dz }; }
    }
    if (best) {
      const l = Math.hypot(best.dx, best.dz) || 1;
      let ux = best.dx / l, uz = best.dz / l;
      if (ux * (VILLAGE[0] - best.x) + uz * (VILLAGE[1] - best.z) < 0) { ux = -ux; uz = -uz; }
      // a little before the spot, keeping left
      return { x: best.x - ux * 12 + uz * 2, z: best.z - uz * 12 - ux * 2, h: Math.atan2(-ux, -uz) };
    }
  }
  if (s0) {
    // on the main road, ~40 m before the chauraha, riding towards it
    let best = null, bd = Infinity;
    for (const way of w.ways) if (way.k === 'h_primary') for (let i = 1; i < way.p.length; i++) {
      const d = Math.hypot(way.p[i][0] - s0.x, way.p[i][1] - s0.z);
      if (d < bd) { bd = d; best = [way.p[i - 1], way.p[i]]; }
    }
    if (best) {
      const dx = best[1][0] - best[0][0], dz = best[1][1] - best[0][1], l = Math.hypot(dx, dz) || 1;
      const ux = dx / l, uz = dz / l;
      return { x: s0.x - ux * 40 + uz * 2.5, z: s0.z - uz * 40 - ux * 2.5, h: Math.atan2(-ux, -uz) };
    }
  }
  const dens = {};
  let cx = 0, cz = 0, best = 0;
  for (const h of w.houses.list) {
    const k = Math.round(h.x / 150) + ',' + Math.round(h.z / 150);
    dens[k] = (dens[k] || 0) + 1;
    if (dens[k] > best) { best = dens[k]; cx = Math.round(h.x / 150) * 150; cz = Math.round(h.z / 150) * 150; }
  }
  const s = { x: 0, z: 0, h: 0 };
  let bd = Infinity;
  for (const way of w.ways) if (way.k.startsWith('h_')) for (let i = 1; i < way.p.length; i++) {
    const a = way.p[i], d = Math.hypot(a[0] - cx, a[1] - cz);
    if (d < bd) {
      bd = d;
      const b = way.p[i - 1];
      Object.assign(s, { x: a[0], z: a[1], h: Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])) });
    }
  }
  return s;
}
