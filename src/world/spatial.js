import { segDist, inPoly } from '../util/geo.js';

const key = (i, j) => (i + 300) * 1000 + (j + 300);

/** Grid of road / canal / rail segments, to ask "how far is the nearest one". */
export class RoadIndex {
  constructor(cell = 40) {
    this.cell = cell;
    this.grid = new Map();
  }

  add(a, b, hw, road, kind) {
    const s = { ax: a[0], az: a[1], bx: b[0], bz: b[1], hw, road, kind };
    const c = this.cell;
    const x0 = Math.floor((Math.min(a[0], b[0]) - hw) / c), x1 = Math.floor((Math.max(a[0], b[0]) + hw) / c);
    const z0 = Math.floor((Math.min(a[1], b[1]) - hw) / c), z1 = Math.floor((Math.max(a[1], b[1]) + hw) / c);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
      const k = key(i, j);
      if (!this.grid.has(k)) this.grid.set(k, []);
      this.grid.get(k).push(s);
    }
  }

  /** {m: metres outside the nearest strip (negative = on it), s: that segment} */
  nearest(x, z) {
    let m = 1e9, s0 = null;
    const i = Math.floor(x / this.cell), j = Math.floor(z / this.cell);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const L = this.grid.get(key(i + a, j + b));
      if (L) for (const s of L) {
        const d = segDist(s, x, z) - s.hw;
        if (d < m) { m = d; s0 = s; }
      }
    }
    return { m, s: s0 };
  }

  onRoad(x, z) {
    const c = this.nearest(x, z);
    return !!(c.s && c.s.road && c.m < 0.5);
  }
}

/** Grid of houses, for collisions and "is there a house near here". */
export class HouseIndex {
  constructor(cell = 20) {
    this.cell = cell;
    this.grid = new Map();
    this.list = [];
  }

  add(h) {
    this.list.push(h);
    const c = this.cell;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const q of h.p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
    for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++) for (let j = Math.floor(z0 / c); j <= Math.floor(z1 / c); j++) {
      const k = key(i, j);
      if (!this.grid.has(k)) this.grid.set(k, []);
      this.grid.get(k).push(h);
    }
  }

  near(x, z, r) {
    const i = Math.floor(x / this.cell), j = Math.floor(z / this.cell);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const L = this.grid.get(key(i + a, j + b));
      if (L) for (const h of L) if (Math.hypot(h.x - x, h.z - z) < r + h.r) return h;
    }
    return null;
  }

  /** Would a body of this radius standing at x,z be inside a wall? */
  hit(x, z, rad) {
    const L = this.grid.get(key(Math.floor(x / this.cell), Math.floor(z / this.cell)));
    if (!L) return false;
    const probes = [[0, 0], [rad, 0], [-rad, 0], [0, rad], [0, -rad]];
    for (const h of L) for (const [ox, oz] of probes) if (inPoly(h.p, x + ox, z + oz)) return true;
    return false;
  }
}

/** Grid of small round things you can run into: tree trunks, poles, cows, straw heaps. */
export class PointIndex {
  constructor(cell = 10) {
    this.cell = cell;
    this.grid = new Map();
  }

  add(x, z, r) {
    const k = key(Math.floor(x / this.cell), Math.floor(z / this.cell));
    if (!this.grid.has(k)) this.grid.set(k, []);
    this.grid.get(k).push({ x, z, r });
  }

  /** The thing a body of this radius at x,z touches, or null. */
  hit(x, z, rad) {
    const i = Math.floor(x / this.cell), j = Math.floor(z / this.cell);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const L = this.grid.get(key(i + a, j + b));
      if (L) for (const o of L) if (Math.hypot(o.x - x, o.z - z) < o.r + rad) return o;
    }
    return null;
  }
}
