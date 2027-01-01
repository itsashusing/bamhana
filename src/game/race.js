import * as THREE from 'three';
import { RACE, BIKE } from '../config.js';
import { Bike } from '../player/bike.js';
import { NO_INPUT } from '../player/input.js';

/**
 * Mission "Race to the railway line": from the road in front of the Badadeo Baba mandir,
 * along the village road through Gopal Pur, to where that road crosses the railway.
 * The route follows the real roads (shortest way over them), with gates to pass in order.
 */

// ---------- route over the road network ----------
export function roadRoute(ways, from, to) {
  const pos = [], adj = [], ids = new Map();
  const cell = (x, z) => `${Math.floor(x / 4)},${Math.floor(z / 4)}`;
  const grid = new Map();
  function node(p) {
    // points closer than 3 m are one node (roads that meet)
    const cx = Math.floor(p[0] / 4), cz = Math.floor(p[1] / 4);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      for (const n of grid.get(`${cx + i},${cz + j}`) || []) if (Math.hypot(pos[n][0] - p[0], pos[n][1] - p[1]) < 3) return n;
    }
    const n = pos.length;
    pos.push(p); adj.push([]);
    const k = cell(p[0], p[1]);
    (grid.get(k) || grid.set(k, []).get(k)).push(n);
    return n;
  }
  for (const w of ways) {
    if (!w.k.startsWith('h_')) continue;
    let prev = -1;
    for (const p of w.p) {
      const n = node(p);
      if (prev >= 0 && prev !== n) {
        const d = Math.hypot(pos[n][0] - pos[prev][0], pos[n][1] - pos[prev][1]);
        adj[n].push([prev, d]); adj[prev].push([n, d]);
      }
      prev = n;
    }
  }
  ids.clear();
  const nearest = (x, z) => { let b = 0, bd = Infinity; pos.forEach((p, i) => { const d = Math.hypot(p[0] - x, p[1] - z); if (d < bd) { bd = d; b = i; } }); return b; };
  const s = nearest(from.x, from.z), t = nearest(to.x, to.z);
  const dist = new Float64Array(pos.length).fill(Infinity), back = new Int32Array(pos.length).fill(-1), done = new Uint8Array(pos.length);
  dist[s] = 0;
  const open = [s];
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (dist[open[i]] < dist[open[bi]]) bi = i;
    const u = open.splice(bi, 1)[0];
    if (done[u]) continue;
    done[u] = 1;
    if (u === t) break;
    for (const [v, d] of adj[u]) if (!done[v] && dist[u] + d < dist[v]) { dist[v] = dist[u] + d; back[v] = u; open.push(v); }
  }
  const out = [];
  for (let u = t; u >= 0; u = back[u]) out.push(pos[u]);
  return out.reverse();
}

/** Points every `step` metres along a polyline, each with its direction. */
function resample(pts, step) {
  const out = [];
  let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (!l) continue;
    const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
    for (let s = carry; s < l; s += step) out.push({ x: a[0] + ux * s, z: a[1] + uz * s, ux, uz });
    carry = (carry - l) % step;
    if (carry < 0) carry += step;
  }
  const a = pts[pts.length - 2], b = pts[pts.length - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  out.push({ x: b[0], z: b[1], ux: (b[0] - a[0]) / l, uz: (b[1] - a[1]) / l });
  return out;
}

// ---------- riders you race against ----------
export const RIVALS = [
  { name: 'Monku Raj', skill: 0.95, lane: -1.2, paint: 0x8e1d1d, stripe: 0xf0c419, look: { skin: 0x8a5a3b, hair: 0x15100c, kurta: 0x2b6cb0, pants: 0x2f3540, gamchha: null, shoe: 0x222222, eyes: 0x111111 } },
  { name: 'Bablu', skill: 0.9, lane: 1.2, paint: 0x1f3f8a, stripe: 0xffffff, look: { skin: 0xa8734d, hair: 0x15100c, kurta: 0xe07b1f, pants: 0x4a4d55, gamchha: 0xffffff, shoe: 0x3b2618, eyes: 0x111111 } },
  { name: 'Pintu Bhaiya', skill: 0.85, lane: -0.6, paint: 0x2d2f33, stripe: 0x2fa35a, look: { skin: 0x9a6542, hair: 0x15100c, kurta: 0x2f8a57, pants: 0xd8d2c0, gamchha: 0xc4302b, shoe: 0x6b4a2e, eyes: 0x111111 } },
];

/** Where along the route (index into pts, every 4 m) a body is: searched near its last index. */
export function trackIndex(pts, last, x, z) {
  let best = last, bd = Infinity;
  for (let i = Math.max(0, last - 3); i < Math.min(pts.length, last + 25); i++) {
    const d = (pts[i].x - x) ** 2 + (pts[i].z - z) ** 2;
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}

/** Keys an AI rider presses: look ahead on the route, slow for bends, keep its own line. */
export function rivalInput(bike, pts, ai, gapM) {
  const v = Math.max(0, bike.v);
  const look = Math.min(pts.length - 1, ai.idx + 2 + Math.floor(v / 6));
  const taper = Math.max(0.35, 1 - ai.idx / 50);
  const p = pts[look];
  const tx = p.x + p.uz * ai.lane * taper, tz = p.z - p.ux * ai.lane * taper;
  const want = Math.atan2(-(tx - bike.x), -(tz - bike.z));
  let d = want - bike.h;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  // sharpest bend in the next ~44 m
  let bend = 0;
  const a0 = Math.atan2(pts[ai.idx].ux, pts[ai.idx].uz);
  for (let i = ai.idx + 1; i < Math.min(pts.length, ai.idx + 12); i++) {
    let t = Math.atan2(pts[i].ux, pts[i].uz) - a0;
    t = Math.abs(Math.atan2(Math.sin(t), Math.cos(t)));
    if (t > bend) bend = t;
  }
  let top = BIKE.roadBoost * ai.skill;
  if (gapM > 60) top *= 0.88; // far ahead of the player: ease off a little
  if (gapM < -80) top *= 1.06; // far behind: push
  const target = Math.max(6, Math.min(top, top - bend * 28));
  return { up: v < target - 0.3, down: v > target + 2, steer: Math.max(-1, Math.min(1, d * 3.2)), boost: true };
}

function nameTag(ren, text, color) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(20,14,8,.7)';
  g.beginPath(); g.roundRect(8, 8, 240, 48, 24); g.fill();
  g.fillStyle = color;
  g.font = '800 32px "Baloo 2", system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 128, 34, 220);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.scale.set(1.8, 0.45, 1);
  s.position.y = 2.35;
  s.renderOrder = 5;
  return s;
}

// ---------- gates ----------
function bannerTexture(ren, title, sub, color) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = color; g.fillRect(0, 0, 1024, 160);
  g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 128, 1024, 32);
  g.fillStyle = '#fff';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '800 76px "Baloo 2", system-ui, sans-serif';
  g.fillText(title, 512, sub ? 62 : 72);
  if (sub) { g.font = '600 30px "Baloo 2", system-ui, sans-serif'; g.fillText(sub, 512, 142); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = ren.capabilities.getMaxAnisotropy();
  return t;
}

function makeGate(ren, width, title, sub, color) {
  const g = new THREE.Group();
  const pole = new THREE.MeshLambertMaterial({ color: 0xf4efe6 });
  const stripe = new THREE.MeshLambertMaterial({ color });
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 6.4, 12), pole);
    p.position.set((s * width) / 2, 3.2, 0);
    p.castShadow = true;
    g.add(p);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.5, 12), stripe);
    band.position.set((s * width) / 2, 1.2, 0);
    g.add(band);
  }
  const tex = bannerTexture(ren, title, sub, '#' + new THREE.Color(color).getHexString());
  const banner = new THREE.Mesh(new THREE.BoxGeometry(width + 0.6, 1.3, 0.18), [stripe, stripe, stripe, stripe, new THREE.MeshLambertMaterial({ map: tex }), new THREE.MeshLambertMaterial({ map: tex })]);
  banner.position.y = 6.2;
  banner.castShadow = true;
  g.add(banner);
  // glowing line on the road between the poles
  const line = new THREE.Mesh(new THREE.PlaneGeometry(width, 0.7), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.75, depthWrite: false }));
  line.rotation.x = -Math.PI / 2;
  line.position.y = 0.14;
  g.add(line);
  return g;
}

function place(obj, p) {
  obj.position.set(p.x, 0, p.z);
  obj.rotation.y = Math.atan2(p.ux, p.uz); // local z along the road, banner faces the rider
}

// ---------- the mission ----------
export function createRace(scene, ren, world) {
  // start on the road in front of the Badadeo Baba mandir
  const mandir = world.places.find((p) => p.type === RACE.startAt) || world.start;
  const finishAt = { x: RACE.finish[0], z: RACE.finish[1] };
  const route = roadRoute(world.ways, mandir, finishAt);
  const pts = resample(route, 4);
  let length = 0;
  for (let i = 1; i < route.length; i++) length += Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1]);

  // checkpoints every ~RACE.gap metres, the last one is the finish
  const steps = Math.max(2, Math.round(length / RACE.gap));
  const cps = [];
  for (let i = 1; i <= steps; i++) cps.push(pts[Math.min(pts.length - 1, Math.round((i / steps) * (pts.length - 1)))]);

  const startGate = makeGate(ren, RACE.width, 'START', 'Badadeo Baba mandir', 0xe8711c);
  place(startGate, { ...pts[2] });
  scene.add(startGate);
  const gates = cps.map((p, i) => {
    const last = i === cps.length - 1;
    const g = makeGate(ren, RACE.width, last ? 'FINISH' : `CHECKPOINT ${i + 1}`, last ? 'Railway line' : '', last ? 0x1f8a4c : 0xc0262d);
    place(g, p);
    g.visible = false;
    scene.add(g);
    return g;
  });

  const medals = {
    gold: Math.round(length / RACE.medal.gold),
    silver: Math.round(length / RACE.medal.silver),
    bronze: Math.round(length / RACE.medal.bronze),
  };
  const rivals = RIVALS.map((d, i) => {
    const bike = new Bike(scene, { look: d.look, paint: d.paint, stripe: d.stripe });
    bike.group.add(nameTag(ren, d.name, '#' + new THREE.Color(d.stripe).getHexString()));
    bike.group.visible = false;
    return { ...d, bike, idx: 0, done: null, slot: i };
  });
  // start grid: two beside you, one just ahead (never behind: it would block the camera)
  const GRID = [[-1.7, 0], [1.7, 0], [0, -5]];
  const p0 = pts[0], h0 = Math.atan2(-p0.ux, -p0.uz);
  const gridPose = (side, back) => ({ x: p0.x + p0.uz * side - p0.ux * back, z: p0.z - p0.ux * side - p0.uz * back, h: h0 });

  const r = {
    rivals, pts, playerIdx: 0,
    state: 'idle', // idle | count | run
    length, route, cps, medals, next: 0, time: 0, count: 0,
    best: loadBest(),
    startPose: { x: pts[0].x, z: pts[0].z, h: Math.atan2(-pts[0].ux, -pts[0].uz) },

    /** Put the rider on the start line and count down. */
    begin(player) {
      Object.assign(player.bike, this.startPose, { v: 0 });
      player.setMode('bike');
      this.playerIdx = 0;
      rivals.forEach((a, i) => {
        Object.assign(a.bike, gridPose(...GRID[i]), { v: 0 });
        a.idx = 0; a.done = null;
        a.bike.group.visible = true;
        a.bike.update(0, NO_INPUT, this.world, true);
      });
      this.state = 'count'; this.count = 3; this.next = 0; this.time = 0;
      this.showGates();
    },
    cancel() { this.state = 'idle'; this.showGates(); for (const a of rivals) a.bike.group.visible = false; },
    showGates() {
      startGate.visible = true;
      gates.forEach((g, i) => { g.visible = this.state !== 'idle' && (i === this.next || i === this.next + 1); });
    },
    medalFor(t) { return t <= medals.gold ? 'gold' : t <= medals.silver ? 'silver' : t <= medals.bronze ? 'bronze' : null; },

    /** Returns an event for the game: 'go', 'checkpoint', 'finish' or null. */
    update(dt, body) {
      this.moveRivals(dt, body);
      if (this.state === 'count') {
        const before = Math.ceil(this.count);
        this.count -= dt;
        if (this.count <= 0) { this.state = 'run'; return 'go'; }
        return Math.ceil(this.count) !== before ? 'tick' : null;
      }
      if (this.state !== 'run') return null;
      this.time += dt;
      const c = cps[this.next];
      // passed when within reach of the gate (along the road it is RACE.width wide)
      if (Math.hypot(body.x - c.x, body.z - c.z) < RACE.reach) {
        this.next++;
        if (this.next >= cps.length) {
          this.state = 'idle';
          this.place = 1 + rivals.filter((a) => a.done !== null).length;
          this.results = [{ name: 'You', time: this.time, you: true }, ...rivals.map((a) => ({ name: a.name, time: a.done }))]
            .sort((a, b) => (a.time ?? Infinity) - (b.time ?? Infinity));
          const isBest = !this.best || this.time < this.best;
          if (isBest) { this.best = this.time; saveBest(this.time); }
          this.lastBest = isBest;
          this.showGates();
          return 'finish';
        }
        this.showGates();
        return 'checkpoint';
      }
      return null;
    },
    /** AI riders: drive during the race, roll to a stop after the finish. */
    moveRivals(dt, body) {
      if (!rivals[0].bike.group.visible) return;
      if (this.state === 'run') this.playerIdx = trackIndex(pts, this.playerIdx, body.x, body.z);
      for (const a of rivals) {
        let inp = NO_INPUT;
        if (this.state === 'run' && a.done === null) {
          a.idx = trackIndex(pts, a.idx, a.bike.x, a.bike.z);
          inp = rivalInput(a.bike, pts, a, (a.idx - this.playerIdx) * 4);
          if (a.idx >= pts.length - 2) a.done = this.time;
          // stuck on a wall for 2 s: back onto the road a little ahead
          a.stuck = a.bike.v < 1 && this.time > 3 ? (a.stuck || 0) + dt : 0;
          if (a.stuck > 2) {
            const p = pts[Math.min(pts.length - 1, a.idx + 2)];
            Object.assign(a.bike, { x: p.x, z: p.z, h: Math.atan2(-p.ux, -p.uz), v: 4 });
            a.stuck = 0;
          }
        } else if (a.done !== null || this.state === 'idle') inp = { ...NO_INPUT, down: a.bike.v > 0.5 };
        // keep bikes from riding through each other
        for (const o of [...rivals.map((x) => x.bike), body]) {
          if (o === a.bike) continue;
          const dx = a.bike.x - o.x, dz = a.bike.z - o.z, dd = Math.hypot(dx, dz);
          if (dd > 0.01 && dd < 1.3) { a.bike.x += (dx / dd) * (1.3 - dd) * 0.5; a.bike.z += (dz / dd) * (1.3 - dd) * 0.5; }
        }
        a.bike.update(dt, inp, this.world, true);
      }
    },
    /** 1 = leading. Finished riders first, then by how far along the route. */
    position() {
      const me = this.state === 'run' ? this.playerIdx : 0;
      return 1 + rivals.filter((a) => a.done !== null || a.idx > me).length;
    },
    hideRivals() { for (const a of rivals) a.bike.group.visible = false; },
    /** What's left to ride, in metres (to the next gate, then gate to gate). */
    left(body) {
      if (this.state !== 'run') return length;
      let d = Math.hypot(body.x - cps[this.next].x, body.z - cps[this.next].z);
      for (let i = this.next + 1; i < cps.length; i++) d += Math.hypot(cps[i].x - cps[i - 1].x, cps[i].z - cps[i - 1].z);
      return d;
    },
    get target() { return this.state === 'run' || this.state === 'count' ? cps[this.next] : null; },
  };
  r.world = world;
  return r;
}

const BEST_KEY = 'babhana.race.railway.best';
function loadBest() { try { const v = +localStorage.getItem(BEST_KEY); return v > 0 ? v : null; } catch { return null; } }
function saveBest(t) { try { localStorage.setItem(BEST_KEY, String(t)); } catch { /* ignore */ } }

export function fmtTime(t) {
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
