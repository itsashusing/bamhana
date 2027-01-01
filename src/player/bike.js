import * as THREE from 'three';
import { BIKE, PLAY } from '../config.js';
import { makePerson } from './person.js';

const mats = new Map();
const mat = (c, basic) => {
  const k = c + (basic ? 'b' : '');
  return mats.get(k) || mats.set(k, basic ? new THREE.MeshBasicMaterial({ color: c }) : new THREE.MeshLambertMaterial({ color: c })).get(k);
};
const PAINT = 0x14161a, STRIPE = 0xc0262d, CHROME = 0xc9ccd1, RUBBER = 0x151515, METAL = 0x6c6f74;

/** A plain 100 cc commuter motorcycle with a rider on it. Heading h: forward is (-sin h, -cos h). */
export class Bike {
  constructor(scene, { look, paint = PAINT, stripe = STRIPE } = {}) {
    this.x = 0; this.z = 0; this.h = 0; this.v = 0;
    this.leanA = 0; this.steerA = 0; this.t = 0;
    this.impact = 0; // speed of the last hit on a wall or a tree this frame (0 = none)
    this.down = false; this.fallSide = 1; this.fallA = 0; // lying on its side after a crash
    this.onRoad = true;

    this.group = new THREE.Group();
    this.lean = new THREE.Group();
    this.group.add(this.lean);
    const part = (parent, geo, c, x = 0, y = 0, z = 0, basic = false) => {
      const m = new THREE.Mesh(geo, mat(c, basic));
      m.position.set(x, y, z);
      m.castShadow = !basic;
      parent.add(m);
      return m;
    };
    const R = 0.32;
    const wheel = (parent, z) => {
      const w = new THREE.Group();
      w.position.set(0, R, z);
      parent.add(w);
      part(w, new THREE.TorusGeometry(R - 0.055, 0.058, 8, 20).rotateY(Math.PI / 2), RUBBER);
      part(w, new THREE.CylinderGeometry(R - 0.1, R - 0.1, 0.03, 16).rotateZ(Math.PI / 2), 0x2a2c30);
      part(w, new THREE.CylinderGeometry(0.07, 0.07, 0.12, 10).rotateZ(Math.PI / 2), CHROME);
      for (let i = 0; i < 6; i++) part(w, new THREE.BoxGeometry(0.012, (R - 0.08) * 2, 0.012).rotateX((i * Math.PI) / 6), CHROME); // spokes
      return w;
    };
    const tube = (parent, a, b, r, c) => { // a cylinder between two points
      const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B);
      const m = part(parent, new THREE.CylinderGeometry(r, r, L, 8), c);
      m.position.copy(A).add(B).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize());
      return m;
    };
    const L = this.lean;

    // rear wheel, swing arm, shocks, mudguard, tail
    this.wheels = [wheel(L, 0.66)];
    tube(L, [0.09, R, 0.66], [0.09, 0.42, 0.05], 0.025, paint);
    tube(L, [-0.09, R, 0.66], [-0.09, 0.42, 0.05], 0.025, paint);
    tube(L, [0.13, R + 0.02, 0.6], [0.13, 0.86, 0.42], 0.03, CHROME);
    tube(L, [-0.13, R + 0.02, 0.6], [-0.13, 0.86, 0.42], 0.03, CHROME);
    part(L, new THREE.BoxGeometry(0.2, 0.04, 0.55).rotateX(-0.35), paint, 0, 0.72, 0.78);
    part(L, new THREE.BoxGeometry(0.26, 0.1, 0.42), paint, 0, 0.84, 0.55); // tail
    part(L, new THREE.BoxGeometry(0.14, 0.06, 0.04), 0xd0181f, 0, 0.86, 0.78, true); // tail light
    part(L, new THREE.BoxGeometry(0.16, 0.08, 0.02), 0xf0e6a0, 0, 0.72, 0.93, true); // number plate
    tube(L, [0.15, 0.93, 0.35], [0.15, 0.93, 0.78], 0.015, CHROME); // carrier
    tube(L, [-0.15, 0.93, 0.35], [-0.15, 0.93, 0.78], 0.015, CHROME);

    // frame, engine, exhaust
    tube(L, [0, 1.0, -0.5], [0, 0.55, 0.0], 0.045, paint);
    tube(L, [0, 0.95, -0.45], [0, 0.88, 0.35], 0.035, paint);
    part(L, new THREE.BoxGeometry(0.26, 0.28, 0.42), METAL, 0, 0.42, -0.02); // engine
    for (let i = 0; i < 4; i++) part(L, new THREE.BoxGeometry(0.3, 0.02, 0.2), 0x8a8d92, 0, 0.5 + i * 0.04, -0.2); // cylinder fins
    part(L, new THREE.BoxGeometry(0.06, 0.16, 0.5), paint, -0.12, 0.42, 0.32); // chain guard
    tube(L, [0.14, 0.35, -0.15], [0.17, 0.33, 0.25], 0.035, CHROME);
    tube(L, [0.17, 0.33, 0.25], [0.19, 0.42, 0.85], 0.055, CHROME); // silencer
    part(L, new THREE.CylinderGeometry(0.035, 0.035, 0.02, 8).rotateX(Math.PI / 2), 0x222222, 0.19, 0.43, 0.87);
    for (const s of [-1, 1]) part(L, new THREE.BoxGeometry(0.14, 0.025, 0.04), RUBBER, s * 0.2, 0.36, 0.08); // foot pegs

    // tank, side panels, seat
    part(L, new THREE.CapsuleGeometry(0.15, 0.28, 4, 10).rotateX(Math.PI / 2 - 0.12).scale(1.15, 0.75, 1), paint, 0, 0.98, -0.25);
    for (const s of [-1, 1]) part(L, new THREE.BoxGeometry(0.01, 0.06, 0.34).rotateX(-0.12), stripe, s * 0.172, 0.98, -0.25);
    part(L, new THREE.BoxGeometry(0.24, 0.2, 0.28), paint, 0, 0.72, 0.18);
    for (const s of [-1, 1]) part(L, new THREE.BoxGeometry(0.01, 0.04, 0.2), stripe, s * 0.122, 0.74, 0.18);
    part(L, new THREE.CapsuleGeometry(0.1, 0.5, 3, 8).rotateX(Math.PI / 2).scale(1.4, 0.55, 1), 0x1d1b1a, 0, 0.93, 0.2); // seat

    // steering: fork, front wheel, mudguard, headlight, handlebar, mirrors (turns with the bars)
    this.steer = new THREE.Group();
    this.steer.position.set(0, 0, -0.5);
    L.add(this.steer);
    const fw = wheel(this.steer, -0.2);
    this.wheels.push(fw);
    for (const s of [-1, 1]) tube(this.steer, [s * 0.08, R, -0.2], [s * 0.08, 1.02, 0.02], 0.025, CHROME);
    part(this.steer, new THREE.TorusGeometry(R + 0.02, 0.04, 4, 12, Math.PI * 0.7).rotateY(Math.PI / 2).rotateX(0.55).scale(1, 1, 1), paint, 0, R, -0.2); // mudguard
    part(this.steer, new THREE.CylinderGeometry(0.1, 0.085, 0.1, 14).rotateX(Math.PI / 2), paint, 0, 0.98, -0.12);
    part(this.steer, new THREE.CircleGeometry(0.08, 14).rotateY(Math.PI), 0xfff6cc, 0, 0.98, -0.175, true);
    part(this.steer, new THREE.BoxGeometry(0.2, 0.08, 0.12).rotateX(-0.4), paint, 0, 1.07, -0.07); // visor
    tube(this.steer, [-0.34, 1.1, 0.06], [0.34, 1.1, 0.06], 0.016, CHROME);
    for (const s of [-1, 1]) {
      part(this.steer, new THREE.CylinderGeometry(0.022, 0.022, 0.11, 8).rotateZ(Math.PI / 2), RUBBER, s * 0.32, 1.1, 0.06);
      tube(this.steer, [s * 0.22, 1.1, 0.06], [s * 0.26, 1.32, 0.1], 0.008, CHROME);
      part(this.steer, new THREE.CylinderGeometry(0.05, 0.05, 0.015, 10).rotateX(Math.PI / 2), 0x222222, s * 0.26, 1.34, 0.1);
      part(this.steer, new THREE.BoxGeometry(0.04, 0.03, 0.04), 0xf2a100, s * 0.12, 0.96, -0.14, true); // indicators
    }

    this.person = makePerson(look);
    this.rider = this.person.group;
    this.rider.position.set(0, 0.02, 0.2);
    L.add(this.rider);
    this.person.ride();
    scene.add(this.group);
  }

  setRider(on) { this.rider.visible = on; }

  /** active = someone is riding. A parked bike just rolls to a stop. */
  update(dt, inp, world, active) {
    this.onRoad = world.roads.onRoad(this.x, this.z);
    const max = this.onRoad ? (inp.boost ? BIKE.roadBoost : BIKE.road) : BIKE.offRoad;
    let v = this.v;
    if (!active) v *= Math.exp(-3 * dt);
    else if (inp.up) v += (v < 0 ? 14 : inp.boost ? 9 : 6.5) * dt;
    else if (inp.down) v -= (v > 0 ? 14 : 4) * dt;
    v -= v * (this.onRoad ? 0.15 : 0.7) * dt;
    if (v > max) v -= (v - max) * 2.5 * dt;
    if (v < BIKE.reverse) v = BIKE.reverse;
    if (Math.abs(v) < 0.05 && !inp.up && !inp.down) v = 0;

    this.h += (inp.steer * dt * 1.9 * Math.min(1, Math.abs(v) / 4) * Math.sign(v || 1)) / (1 + Math.abs(v) / 18);
    const nx = this.x - Math.sin(this.h) * v * dt, nz = this.z - Math.cos(this.h) * v * dt;
    this.impact = 0;
    const blocked = (x, z) => world.houses.hit(x, z, BIKE.radius) || world.obstacles.hit(x, z, BIKE.radius * 0.8) || Math.abs(x) > PLAY || Math.abs(z) > PLAY;
    if (!blocked(nx, nz)) { this.x = nx; this.z = nz; }
    // a glancing hit slides along the wall and only slows you (user: "gir bahut jaldi jata hai")
    else if (!blocked(nx, this.z)) { this.x = nx; v *= Math.exp(-2.5 * dt); }
    else if (!blocked(this.x, nz)) { this.z = nz; v *= Math.exp(-2.5 * dt); }
    else { this.impact = Math.abs(v); v *= -0.25; }
    this.v = v;
    this.t += dt;

    this.leanA += (inp.steer * Math.min(1, Math.abs(v) / 10) * 0.35 - this.leanA) * Math.min(1, dt * 6);
    this.steerA += (inp.steer * 0.45 / (1 + Math.abs(v) / 6) - this.steerA) * Math.min(1, dt * 8);
    // a little bounce on kachcha ground
    const bump = this.onRoad ? 0 : Math.sin(this.t * 17) * 0.012 * Math.min(1, Math.abs(v) / 4);
    this.group.position.set(this.x, bump, this.z);
    this.group.rotation.y = this.h;
    this.fallA += ((this.down ? 1.38 * this.fallSide : 0) - this.fallA) * Math.min(1, dt * (this.down ? 7 : 3.5));
    this.lean.rotation.z = this.leanA + this.fallA;
    this.steer.rotation.y = this.steerA;
    if (!this.down) for (const wh of this.wheels) wh.rotation.x -= (v * dt) / 0.32;
    if (this.rider.visible) this.person.ride(inp.steer, this.t);
  }
}
