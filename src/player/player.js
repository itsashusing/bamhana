import { WALK, CRASH, FALL } from '../config.js';
import { Bike } from './bike.js';
import { Walker } from './walker.js';
import { NO_INPUT } from './input.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Who you control: on the bike, on foot with the bike parked, or 'crash': thrown off, lying, getting up,
 * dusting off the clothes, walking back to the fallen bike, lifting it and getting on (no control till then).
 */
export class Player {
  constructor(scene, world) {
    this.world = world;
    this.bike = new Bike(scene);
    this.walker = new Walker(scene);
    this.mode = 'bike';
    this.cr = null; // the crash in progress
    this.noCrash = false; // set during a race: hits only bounce you back, you never fall off
  }

  /** The body the camera follows and places are found by. */
  get body() { return this.mode === 'bike' ? this.bike : this.walker; }

  setMode(mode) {
    this.mode = mode;
    this.bike.setRider(mode === 'bike');
    this.walker.group.visible = mode !== 'bike';
    if (mode !== 'crash') {
      this.cr = null;
      this.bike.down = false;
      this.walker.group.rotation.x = 0;
      this.walker.group.position.y = 0;
    }
  }

  distanceToBike() { return Math.hypot(this.walker.x - this.bike.x, this.walker.z - this.bike.z); }

  /** E key. Returns what happened: 'off', 'on', 'too-fast', 'far', 'blocked' (null while falling). */
  toggle() {
    const b = this.bike, w = this.walker;
    if (this.mode === 'crash') return null;
    if (this.mode === 'bike') {
      if (Math.abs(b.v) > 3) return 'too-fast';
      for (const side of [1, -1]) {
        const x = b.x + Math.cos(b.h) * 1.1 * side, z = b.z - Math.sin(b.h) * 1.1 * side;
        if (this.world.houses.hit(x, z, WALK.radius)) continue;
        Object.assign(w, { x, z, h: b.h, v: 0 });
        b.v = 0;
        this.setMode('foot');
        return 'off';
      }
      return 'blocked';
    }
    if (this.distanceToBike() > WALK.reach) return 'far';
    this.setMode('bike');
    return 'on';
  }

  /** Fall off the bike. speed: how fast it hit (m/s, signed: negative = riding backwards). */
  crash(speed) {
    if (this.mode !== 'bike') return;
    const b = this.bike, w = this.walker, dir = speed < 0 ? -1 : 1;
    Object.assign(w, { x: b.x - Math.sin(b.h) * 0.3 * dir, z: b.z - Math.cos(b.h) * 0.3 * dir, h: dir > 0 ? b.h : b.h + Math.PI, v: 0 });
    if (this.world.houses.hit(w.x, w.z, WALK.radius)) { w.x = b.x; w.z = b.z; } // right against a wall: fall where the bike is
    b.down = true;
    b.fallSide = b.leanA >= 0 ? 1 : -1;
    b.v *= 0.35; // the bike slides on a little
    this.cr = { t: 0, throwV: Math.min(7, 1.5 + Math.abs(speed) * 0.3), lift: -1, walk: 0 };
    this.mode = 'crash';
    this.bike.setRider(false);
    w.group.visible = true;
  }

  /** Falling is off during a race and for CRASH.grace seconds after you get back on. */
  canFall() { return !this.noCrash && !(this.grace > 0); }

  /** Returns 'crash' on the frame you fall off, 'up' when you are back on the bike. */
  update(dt, inp) {
    const world = this.world;
    if (this.mode === 'bike') {
      this.bike.update(dt, inp, world, true);
      this.grace = Math.max(0, (this.grace || 0) - dt);
      if (this.bike.impact > CRASH.wall && this.canFall()) { this.crash(this.bike.impact * Math.sign(this.bike.v || 1) * -1); return 'crash'; }
      return null;
    }
    this.bike.update(dt, NO_INPUT, world, false);
    if (this.mode === 'foot') { this.walker.update(dt, inp, world); return null; }
    return this.updateCrash(dt);
  }

  updateCrash(dt) {
    const b = this.bike, w = this.walker, c = this.cr, world = this.world;
    c.t += dt;
    const g = w.group;
    if (c.t < FALL.dust) {
      // thrown forward, stopped by walls
      if (c.throwV > 0.05) {
        const nx = w.x - Math.sin(w.h) * c.throwV * dt, nz = w.z - Math.cos(w.h) * c.throwV * dt;
        if (world.houses.hit(nx, nz, WALK.radius) || world.obstacles.hit(nx, nz, WALK.radius)) c.throwV = 0;
        else { w.x = nx; w.z = nz; }
        c.throwV *= Math.exp(-(c.t < FALL.air ? 1.5 : 6) * dt);
      }
      const r = w.person.fall(c.t);
      g.position.set(w.x, r.y, w.z);
      g.rotation.set(r.rx, w.h, 0);
      return null;
    }
    g.rotation.x = 0; g.position.y = 0;
    // stand on the upper side of the fallen bike, by the seat
    const side = b.fallSide, tx = b.x + Math.cos(b.h) * 0.85 * side, tz = b.z - Math.sin(b.h) * 0.85 * side;
    if (c.lift < 0) {
      const dx = tx - w.x, dz = tz - w.z, d = Math.hypot(dx, dz);
      c.walk += dt;
      if (d < 0.3 || c.walk > 8) c.lift = 0;
      else {
        w.h += wrap(Math.atan2(-dx, -dz) - w.h) * Math.min(1, dt * 8);
        const step = Math.min(d, WALK.walk * dt);
        const nx = w.x - Math.sin(w.h) * step, nz = w.z - Math.cos(w.h) * step;
        if (world.houses.hit(nx, nz, WALK.radius * 0.5)) { w.x = tx; w.z = tz; } // a wall in the way: just be there
        else { w.x = nx; w.z = nz; }
        w.phase += (step * Math.PI) / 0.75;
        w.person.walk(w.phase, 1, c.t);
      }
    } else {
      // face the bike, bend down, pull it up, get on
      c.lift += dt;
      w.h += wrap(b.h + (Math.PI / 2) * side - w.h) * Math.min(1, dt * 8);
      const k = c.lift < 0.35 ? c.lift / 0.35 : c.lift < 0.9 ? 1 : Math.max(0, 1 - (c.lift - 0.9) / 0.3);
      w.person.lift(k);
      if (c.lift > 0.35) b.down = false;
      if (c.lift > 1.2) {
        b.v = 0;
        this.setMode('bike');
        this.grace = CRASH.grace;
        return 'up';
      }
    }
    g.position.set(w.x, 0, w.z);
    g.rotation.set(0, w.h, 0);
    return null;
  }

  /** Camera distance/height for the current mode. */
  get view() {
    const s = Math.abs(this.body.v);
    if (this.mode === 'crash') return { dist: 6, height: 3, ahead: 0, lookY: 0.9 };
    return this.mode === 'bike'
      ? { dist: 8 + s * 0.16, height: 3.6 + s * 0.05, ahead: 4, lookY: 1.4 }
      : { dist: 4.6, height: 2.3, ahead: 2, lookY: 1.3 };
  }
}
