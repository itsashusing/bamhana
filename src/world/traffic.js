import * as THREE from 'three';
import { ROAD_STYLE, TRAFFIC, FALL } from '../config.js';
import { makePerson, randomLook } from '../player/person.js';
import { makeRand } from '../util/rand.js';

/**
 * Village life on the roads: people walking and people on bicycles.
 * A small pool of them is kept around the player: one that falls far behind is moved to a road
 * ahead, out of sight. They keep to the left side of the road, turn onto the next road at a
 * junction, and stop and step aside when the player comes close.
 */

// ---------- bicycle ----------
const bmat = new Map();
const m = (c) => bmat.get(c) || bmat.set(c, new THREE.MeshLambertMaterial({ color: c })).get(c);
const CYCLE_PAINT = [0x1b1d22, 0x23408e, 0x8e2323, 0x2a5a32, 0x555a60];

function tubeGeo(a, b, r) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const g = new THREE.CylinderGeometry(r, r, A.distanceTo(B), 6);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
  g.translate(...A.add(B).multiplyScalar(0.5).toArray());
  return g;
}

function makeBicycle(paint) {
  const g = new THREE.Group();
  const R = 0.34;
  const wheels = [-0.52, 0.52].map((z) => {
    const w = new THREE.Group();
    w.position.set(0, R, z);
    w.add(new THREE.Mesh(new THREE.TorusGeometry(R - 0.02, 0.022, 6, 22).rotateY(Math.PI / 2), m(0x151515)));
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.01, (R - 0.03) * 2, 0.01), m(0xb9bcc2));
    w.add(sp, sp.clone().rotateX(Math.PI / 3), sp.clone().rotateX(-Math.PI / 3));
    g.add(w);
    return w;
  });
  // the classic Indian roadster: diamond frame, carrier at the back, upright handlebar
  const frame = [
    tubeGeo([0, R, 0.52], [0, 0.52, 0.02], 0.02), tubeGeo([0, 0.52, 0.02], [0, 0.95, 0.12], 0.024),
    tubeGeo([0, 0.95, 0.12], [0, 0.92, -0.38], 0.022), tubeGeo([0, 0.52, 0.02], [0, 0.88, -0.4], 0.024),
    tubeGeo([0, 0.95, 0.12], [0, R, 0.52], 0.018), tubeGeo([0, 0.92, -0.38], [0, R, -0.52], 0.022),
    tubeGeo([0, 0.92, -0.38], [0, 1.08, -0.36], 0.02), tubeGeo([-0.25, 1.1, -0.3], [0.25, 1.1, -0.3], 0.016),
    tubeGeo([0, 0.98, 0.2], [0, 0.98, 0.62], 0.012),
  ];
  for (const f of frame) g.add(new THREE.Mesh(f, m(paint)));
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.26), m(0x2a1d14));
  seat.position.set(0, 1.0, 0.13);
  const rack = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, 0.4), m(0x9aa0a6));
  rack.position.set(0, 0.9, 0.5);
  g.add(seat, rack);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { group: g, wheels };
}

// ---------- road network for walking ----------
function network(ways) {
  const roads = ways.filter((w) => w.k.startsWith('h_')).map((w) => {
    const cum = [0];
    for (let i = 1; i < w.p.length; i++) cum.push(cum[i - 1] + Math.hypot(w.p[i][0] - w.p[i - 1][0], w.p[i][1] - w.p[i - 1][1]));
    return { p: w.p, cum, len: cum[cum.length - 1], width: (ROAD_STYLE[w.k] || { w: 4 }).w, k: w.k, links: [[], []] };
  }).filter((r) => r.len > 10);
  // what each road end touches: an end or a middle point of another road, within 4 m
  roads.forEach((r, ri) => {
    [0, 1].forEach((end) => {
      const e = end ? r.p[r.p.length - 1] : r.p[0];
      roads.forEach((o, oi) => {
        if (oi === ri) return;
        o.p.forEach((q, qi) => { if (Math.hypot(q[0] - e[0], q[1] - e[1]) < 4) r.links[end].push({ road: oi, s: o.cum[qi] }); });
      });
    });
  });
  return roads;
}

function at(road, s) {
  const { p, cum } = road;
  let i = 1;
  while (i < p.length - 1 && cum[i] < s) i++;
  const a = p[i - 1], b = p[i], l = cum[i] - cum[i - 1] || 1, t = Math.min(1, Math.max(0, (s - cum[i - 1]) / l));
  return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, ux: (b[0] - a[0]) / l, uz: (b[1] - a[1]) / l };
}

// ---------- the people ----------
export function createTraffic(scene, world) {
  const rnd = makeRand(77);
  const roads = network(world.ways);

  // spots to put people, more where there are more houses
  const cells = new Map();
  for (const h of world.houses.list) { const k = `${Math.floor(h.x / 60)},${Math.floor(h.z / 60)}`; cells.set(k, (cells.get(k) || 0) + 1); }
  const spots = [];
  roads.forEach((r, ri) => {
    for (let s = 5; s < r.len - 5; s += 15) {
      const q = at(r, s), cx = Math.floor(q.x / 60), cz = Math.floor(q.z / 60);
      let n = 0;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) n += cells.get(`${cx + i},${cz + j}`) || 0;
      spots.push({ road: ri, s, x: q.x, z: q.z, w: 1 + n });
    }
  });

  // a spot near the player, more likely ahead (where they look) and where houses are
  function spawn(a, px, pz, near, far, fh = 0) {
    const fx = -Math.sin(fh), fz = -Math.cos(fh);
    const ok = [], wt = [];
    let tot = 0;
    for (const s of spots) {
      const dx = s.x - px, dz = s.z - pz, d = Math.hypot(dx, dz);
      if (d < near || d > far) continue;
      const w = (s.w * ((dx * fx + dz * fz) / d > 0.3 ? 4 : 1)) / (1 + d / 70);
      ok.push(s); wt.push(w); tot += w;
    }
    if (!ok.length) { a.active = false; a.obj.visible = false; return; }
    let pick = rnd() * tot, sp = ok[0];
    for (let i = 0; i < ok.length; i++) if ((pick -= wt[i]) <= 0) { sp = ok[i]; break; }
    a.road = sp.road; a.s = sp.s; a.dir = rnd() < 0.5 ? 1 : -1;
    const half = roads[a.road].width / 2;
    a.lat = a.cycle ? Math.max(0.5, half - 0.9) : Math.max(0.4, half - 0.35 + rnd() * 0.4);
    if (!a.cycle && rnd() < 0.3) a.lat = -a.lat; // some walk on the other side
    a.speed = a.cycle ? 3.4 + rnd() * 2.2 : 1.1 + rnd() * 0.55;
    a.v = a.speed; a.active = true; a.obj.visible = true; a.wait = 0;
    place(a, 0);
  }

  function place(a, dt) {
    const r = roads[a.road], q = at(r, a.s);
    const fx = q.ux * a.dir, fz = q.uz * a.dir;
    // left of the way you face: (fz, -fx)
    const nx = q.x + fz * a.lat, nz = q.z - fx * a.lat;
    a.x = nx; a.z = nz;
    const h = Math.atan2(-fx, -fz);
    let d = h - a.h;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    a.h += dt ? d * Math.min(1, dt * 5) : d;
    a.obj.position.set(nx, 0, nz);
    a.obj.rotation.y = a.h;
  }

  const agents = [];
  for (let i = 0; i < TRAFFIC.walkers + TRAFFIC.cyclists; i++) {
    const cycle = i >= TRAFFIC.walkers;
    const look = randomLook(rnd);
    const person = makePerson(look);
    let obj = person.group, cyc = null;
    if (cycle) {
      cyc = makeBicycle(CYCLE_PAINT[i % CYCLE_PAINT.length]);
      person.group.position.set(0, 0.02, 0.15);
      person.group.scale.setScalar(0.97);
      cyc.group.add(person.group);
      obj = cyc.group;
    }
    obj.visible = false;
    obj.rotation.order = 'YXZ'; // a fall tips them along their heading
    scene.add(obj);
    agents.push({ cycle, person, cyc, obj, h: 0, phase: rnd() * 6, t: rnd() * 10, active: false, shadow: true, down: null });
  }

  let started = false, shadowIn = 0;
  return {
    agents,
    update(dt, body) {
      const px = body.x, pz = body.z;
      if (!started) { started = true; for (const a of agents) spawn(a, px, pz, 6, 160, body.h); }
      const doShadows = (shadowIn -= dt) <= 0;
      if (doShadows) shadowIn = 0.5;
      for (const a of agents) {
        const d = Math.hypot(a.x - px, a.z - pz);
        if (!a.active || d > TRAFFIC.radius + 60) { a.down = null; a.obj.rotation.x = a.obj.rotation.z = 0; spawn(a, px, pz, 80, TRAFFIC.radius - 40, body.h); continue; }
        if (a.down !== null) { // knocked down: lie there, get up, dust off, then go on
          a.down += dt;
          const t = a.down;
          if (a.cycle) {
            const k = t < 0.4 ? t / 0.4 : t < FALL.lie + 0.6 ? 1 : Math.max(0, 1 - (t - FALL.lie - 0.6) / 0.6);
            a.obj.rotation.z = a.fallSide * 1.35 * k * k * (3 - 2 * k);
            if (t > FALL.lie + 1.4) { a.down = null; a.obj.rotation.z = 0; }
          } else {
            const r = a.person.fall(t);
            a.obj.position.y = r.y;
            a.obj.rotation.x = r.rx;
            if (t > FALL.dust) { a.down = null; a.obj.rotation.x = 0; a.obj.position.y = 0; a.h = a.obj.rotation.y; }
          }
          continue;
        }
        // the player close in front: stop, step to the side, then go on
        const fx = -Math.sin(a.h), fz = -Math.cos(a.h);
        const ahead = (px - a.x) * fx + (pz - a.z) * fz;
        const close = d < (a.cycle ? 7 : 4.5) && ahead > -1.5;
        const target = close ? 0 : a.speed;
        a.v += (target - a.v) * Math.min(1, dt * (close ? 6 : 1.5));
        if (close) a.lat += Math.sign(a.lat || 1) * dt * 0.6 * (Math.abs(a.lat) < roads[a.road].width / 2 + 1.2 ? 1 : 0);

        const r = roads[a.road];
        a.s += a.v * a.dir * dt;
        if (a.s < 0 || a.s > r.len) {
          const end = a.s > r.len ? 1 : 0;
          const links = r.links[end];
          if (links.length && rnd() < 0.85) {
            const l = links[Math.floor(rnd() * links.length)], o = roads[l.road];
            a.road = l.road; a.s = l.s;
            a.dir = l.s < 2 ? 1 : l.s > o.len - 2 ? -1 : rnd() < 0.5 ? 1 : -1;
            a.lat = Math.sign(a.lat) * (a.cycle ? Math.max(0.5, o.width / 2 - 0.9) : Math.max(0.4, o.width / 2 - 0.3));
          } else { a.dir = -a.dir; a.s = Math.max(0, Math.min(r.len, a.s)); }
        }
        place(a, dt);
        a.t += dt;
        if (a.cycle) {
          a.phase += a.v * dt * 1.6;
          a.person.pedal(a.phase, a.t);
          for (const w of a.cyc.wheels) w.rotation.x -= (a.v * dt) / 0.34;
        } else {
          a.phase += (dt * a.v * Math.PI) / 0.7;
          a.person.walk(a.phase, Math.min(1, a.v / 1.2), a.t);
        }
        if (doShadows) {
          const want = d < TRAFFIC.shadowDist;
          if (want !== a.shadow) { a.shadow = want; a.obj.traverse((o) => { if (o.isMesh) o.castShadow = want; }); }
        }
      }
    },
    /** Hit by the bike: fall over away from it (dx, dz: the way the bike pushed them). */
    knock(a, dx, dz) {
      if (a.down !== null) return;
      a.down = 0; a.v = 0;
      if (a.cycle) a.fallSide = (dx * Math.cos(a.h) - dz * Math.sin(a.h)) > 0 ? -1 : 1; // tips away from the bike
      else { a.h = Math.atan2(-dx, -dz); a.obj.rotation.y = a.h; } // falls forward, the way they were pushed
    },
    /** Agents near x,z (for the bike to bump into). */
    near(x, z, r) { return agents.filter((a) => a.active && Math.hypot(a.x - x, a.z - z) < r); },
  };
}
