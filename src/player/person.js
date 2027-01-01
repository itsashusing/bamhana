import * as THREE from 'three';
import { FALL } from '../config.js';

const lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => k * k * (3 - 2 * k);

const mats = new Map();
const mat = (c) => mats.get(c) || mats.set(c, new THREE.MeshLambertMaterial({ color: c })).get(c);

/** Default look: a village young man in a kurta-pajama with a red gamchha on his shoulder. */
export const LOOK = { skin: 0x9a6542, hair: 0x15100c, kurta: 0xf3efe2, pants: 0xe6e0cf, gamchha: 0xc4302b, shoe: 0x3b2618, eyes: 0x111111 };

/**
 * A low-poly person with joints: hips → knees, shoulders → elbows, a torso that can lean and a head.
 * Faces -z. Feet are at y = 0. Pose it with walk(phase, amount) or ride(), every frame.
 */
const SKINS = [0x9a6542, 0x8a5a3b, 0xa8734d, 0x7d5034, 0xb07a52];
const KURTAS = [0xf3efe2, 0x8fb3d9, 0xd9c48f, 0xb8d4b0, 0x6f7f9a, 0xe8d8c8, 0xc9774f, 0x5d6b4f, 0xffffff];
const PANTS = [0xe6e0cf, 0x2f3540, 0x4a4d55, 0x6b5a45, 0xd8d2c0];
const SARIS = [0xc4302b, 0xe07b1f, 0x2b6cb0, 0x8e2f7a, 0x2f8a57, 0xd9a21c, 0xb83b6e];
const GAMCHHA = [0xc4302b, 0xe0a21c, 0x2b6cb0, null, null];
/** A random villager: man (kurta, shirt), old man (white, topi), or woman (sari). */
export function randomLook(r) {
  const pick = (a) => a[Math.floor(r() * a.length)];
  const kind = r();
  const skin = pick(SKINS);
  if (kind < 0.3) { const s = pick(SARIS); return { skin, hair: 0x15100c, kurta: s, pants: s, sari: s, gamchha: null, shoe: 0x5a3a22, eyes: 0x111111 }; }
  if (kind < 0.45) return { skin, hair: 0xcfcac2, kurta: 0xf4f1ea, pants: 0xeeeae0, gamchha: r() < 0.5 ? 0xc4302b : null, cap: r() < 0.6 ? 0xf6f4ee : null, shoe: 0x3b2618, eyes: 0x111111 };
  return { skin, hair: 0x15100c, kurta: pick(KURTAS), pants: pick(PANTS), gamchha: pick(GAMCHHA), shoe: pick([0x3b2618, 0x222222, 0x6b4a2e]), eyes: 0x111111 };
}

export function makePerson(look = LOOK) {
  const root = new THREE.Group();
  const add = (parent, geo, c, x = 0, y = 0, z = 0, shadow = true) => {
    const m = new THREE.Mesh(geo, mat(c));
    m.position.set(x, y, z);
    m.castShadow = shadow;
    parent.add(m);
    return m;
  };
  const joint = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const cap = (r, len) => new THREE.CapsuleGeometry(r, len, 3, 8);

  const hipY = 0.92;
  const pelvis = joint(root, 0, hipY, 0);
  add(pelvis, new THREE.CylinderGeometry(0.17, 0.16, 0.18, 10).scale(1, 1, 0.7), look.pants, 0, 0.02, 0);

  const legs = [-1, 1].map((side) => {
    const hip = joint(pelvis, side * 0.095, 0, 0);
    add(hip, cap(0.078, 0.3), look.pants, 0, -0.21, 0);
    const knee = joint(hip, 0, -0.43, 0);
    add(knee, cap(0.068, 0.3), look.pants, 0, -0.2, 0);
    const foot = joint(knee, 0, -0.42, 0);
    add(foot, new THREE.BoxGeometry(0.1, 0.06, 0.25), look.shoe, 0, -0.03, -0.06);
    add(foot, new THREE.SphereGeometry(0.045, 6, 4), look.skin, 0, 0.03, -0.02, false); // ankle
    return { hip, knee, foot };
  });

  const torso = joint(pelvis, 0, 0.02, 0);
  // kurta: long shirt, wider at the hem, reaching the thighs
  add(torso, new THREE.CylinderGeometry(0.2, 0.235, 0.5, 12).scale(1, 1, 0.68), look.kurta, 0, 0.32, 0);
  add(torso, new THREE.CylinderGeometry(0.24, 0.26, 0.28, 12, 1, true).scale(1, 1, 0.72), look.kurta, 0, -0.05, 0);
  add(torso, new THREE.SphereGeometry(0.205, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.08, 0.45, 0.7), look.kurta, 0, 0.56, 0); // shoulders
  add(torso, new THREE.BoxGeometry(0.03, 0.2, 0.01), 0xd8d2c2, 0, 0.46, -0.142, false); // placket
  if (look.gamchha) { // gamchha round the neck and over the left shoulder
    add(torso, new THREE.TorusGeometry(0.1, 0.035, 6, 12).rotateX(Math.PI / 2).scale(1, 1, 0.85), look.gamchha, 0, 0.61, 0.0);
    add(torso, new THREE.BoxGeometry(0.09, 0.34, 0.03).rotateZ(0.12), look.gamchha, 0.09, 0.42, -0.135);
    add(torso, new THREE.BoxGeometry(0.1, 0.4, 0.03), look.gamchha, -0.1, 0.4, 0.14);
  }
  if (look.sari) { // long skirt of the sari to the ankles and the pallu over the left shoulder
    add(pelvis, new THREE.CylinderGeometry(0.2, 0.3, 0.86, 14, 1, true).scale(1, 1, 0.8), look.sari, 0, -0.42, 0, true);
    add(torso, new THREE.BoxGeometry(0.16, 0.62, 0.03).rotateZ(-0.35), look.sari, 0.06, 0.32, -0.15);
    add(torso, new THREE.BoxGeometry(0.16, 0.55, 0.03), look.sari, 0.1, 0.32, 0.15);
  }

  const arms = [-1, 1].map((side) => {
    const sh = joint(torso, side * 0.235, 0.54, 0);
    add(sh, cap(0.062, 0.2), look.kurta, 0, -0.14, 0);
    const el = joint(sh, 0, -0.3, 0);
    add(el, cap(0.05, 0.19), look.skin, 0, -0.13, 0);
    add(el, new THREE.SphereGeometry(0.055, 8, 6).scale(0.8, 1.1, 1), look.skin, 0, -0.3, 0);
    add(el, new THREE.CylinderGeometry(0.058, 0.058, 0.04, 8), look.kurta, 0, -0.005, 0, false); // cuff
    return { sh, el };
  });

  const neck = joint(torso, 0, 0.6, 0);
  add(neck, new THREE.CylinderGeometry(0.052, 0.06, 0.12, 8), look.skin, 0, 0.04, 0);
  const head = joint(neck, 0, 0.17, 0);
  add(head, new THREE.SphereGeometry(0.115, 14, 10).scale(0.92, 1.1, 1), look.skin, 0, 0, 0);
  add(head, new THREE.SphereGeometry(0.121, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.42).scale(0.95, 1.05, 1.04), look.hair, 0, 0.012, 0.008); // hair
  add(head, new THREE.SphereGeometry(0.118, 12, 8, 0, Math.PI, 0, Math.PI * 0.75).scale(0.94, 1.08, 1), look.hair, 0, -0.005, 0.02); // back of the head (phi 0..PI is the +z half)
  add(head, new THREE.BoxGeometry(0.03, 0.045, 0.04), look.skin, 0, -0.01, -0.115, false); // nose
  for (const s of [-1, 1]) {
    add(head, new THREE.SphereGeometry(0.014, 6, 4), look.eyes, s * 0.04, 0.025, -0.1, false);
    add(head, new THREE.BoxGeometry(0.04, 0.009, 0.01), look.hair, s * 0.04, 0.05, -0.105, false); // eyebrow
    add(head, new THREE.SphereGeometry(0.025, 6, 4).scale(0.5, 1, 0.8), look.skin, s * 0.108, 0, 0, false); // ear
  }
  if (!look.sari) add(head, new THREE.BoxGeometry(0.075, 0.016, 0.02), look.hair, 0, -0.045, -0.106, false); // moustache
  if (look.sari) add(head, new THREE.SphereGeometry(0.06, 8, 6), look.hair, 0, -0.02, 0.12); // hair bun
  if (look.cap) add(head, new THREE.CylinderGeometry(0.1, 0.11, 0.07, 12).scale(1, 1, 1.1), look.cap, 0, 0.1, 0.01); // topi

  root.traverse((o) => { if (o.isMesh) o.receiveShadow = false; });

  return {
    group: root,
    /** phase: steps; amount 0 (standing) .. 1 (full walk) .. 2 (running). */
    walk(phase, amount, t = 0) {
      const a = Math.min(amount, 1), run = Math.max(0, amount - 1);
      const swing = Math.sin(phase) * (0.55 + run * 0.35) * a;
      pelvis.position.y = hipY - 0.02 * a + Math.abs(Math.cos(phase)) * 0.035 * a;
      legs.forEach((l, i) => {
        const s = i ? -swing : swing, ph = phase + (i ? Math.PI : 0);
        l.hip.rotation.x = s;
        l.knee.rotation.x = -Math.max(0, Math.sin(ph + 1.2)) * (0.7 + run * 0.6) * a - 0.05;
        l.foot.rotation.x = Math.max(0, -s) * 0.3;
      });
      arms.forEach((ar, i) => {
        ar.sh.rotation.x = (i ? swing : -swing) * 0.8;
        ar.sh.rotation.z = (i ? -1 : 1) * 0.06;
        ar.el.rotation.x = 0.15 + a * 0.35 + run * 0.7;
      });
      torso.rotation.set(-0.04 - run * 0.18, swing * 0.12, 0);
      head.rotation.set(0.04 + run * 0.1, -swing * 0.08, 0);
      // breathing when standing still
      torso.scale.set(1, 1 + Math.sin(t * 2.2) * 0.008 * (1 - a), 1);
    },
    /** Riding a bicycle: sitting up, feet going round the pedals. */
    pedal(phase, t = 0) {
      pelvis.position.y = hipY;
      legs.forEach((l, i) => {
        const ph = phase + (i ? Math.PI : 0);
        l.hip.rotation.set(1.0 + Math.sin(ph) * 0.38, 0, (i ? -1 : 1) * 0.06);
        l.knee.rotation.x = -1.25 - Math.cos(ph) * 0.4;
        l.foot.rotation.x = 0.25;
      });
      torso.rotation.set(-0.18, 0, 0);
      arms.forEach((ar, i) => { ar.sh.rotation.set(0.85, 0, (i ? -1 : 1) * 0.1); ar.el.rotation.x = 0.4; });
      head.rotation.set(0.1, 0, 0);
      torso.scale.set(1, 1 + Math.sin(t * 2.2) * 0.006, 1);
    },
    /**
     * After a fall, t seconds since the hit (FALL in config): thrown forward, lying face down, getting up
     * over the knees, then standing and dusting off the kurta and the pajama.
     * Returns how far the whole body tips forward (rx, for the root's rotation.x with order YXZ) and its lift (y).
     */
    fall(t) {
      if (t < FALL.up) {
        let lie, kneel = 0, y = 0;
        if (t < FALL.air) { const k = t / FALL.air; lie = ease(k); y = Math.sin(k * Math.PI) * 0.45; }
        else if (t < FALL.lie) lie = 1;
        else { const k = (t - FALL.lie) / (FALL.up - FALL.lie); lie = 1 - ease(k); kneel = Math.sin(k * Math.PI); }
        pelvis.position.y = hipY - kneel * 0.42;
        legs.forEach((l, i) => {
          l.hip.rotation.set(lerp((i ? 0.12 : -0.1) * lie, 1.5, kneel), 0, (i ? -1 : 1) * 0.16 * lie * (1 - kneel));
          l.knee.rotation.x = lerp(-0.15 - (i ? 0.7 : 0) * lie, -2.0, kneel);
          l.foot.rotation.x = 0.3;
        });
        arms.forEach((ar, i) => {
          ar.sh.rotation.set(lerp(2.5, 0.55, kneel), 0, (i ? -1 : 1) * lerp(0.5, 0.2, kneel));
          ar.el.rotation.x = lerp(0.35, 0.9, kneel);
        });
        torso.rotation.set(-0.5 * kneel, 0, 0);
        torso.scale.set(1, 1, 1);
        head.rotation.set(0.75 * lie * (1 - kneel) - 0.1 * kneel, 0, 0);
        return { rx: (-Math.PI / 2) * 0.94 * lie, y: y + 0.1 * lie };
      }
      // dusting off: first the chest with the right hand, then both thighs, looking down at the clothes
      const k = t - FALL.up, half = (FALL.dust - FALL.up) * 0.5, s = Math.sin(k * 14);
      const thighs = k > half;
      pelvis.position.y = hipY;
      legs.forEach((l, i) => { l.hip.rotation.set(i ? 0.08 : -0.05, 0, 0); l.knee.rotation.x = -0.08; l.foot.rotation.x = 0; });
      torso.rotation.set(-(thighs ? 0.38 : 0.12) * Math.min(1, k * 4), s * 0.04, 0);
      torso.scale.set(1, 1, 1);
      head.rotation.set(-0.4, Math.sin(k * 2.5) * 0.25, 0);
      arms.forEach((ar, i) => {
        if (thighs) {
          const p = i ? s : -s;
          ar.sh.rotation.set(0.35 + p * 0.18, 0, (i ? 1 : -1) * 0.05);
          ar.el.rotation.x = 0.35 + p * 0.15;
        } else if (i) { // right hand pats the chest
          ar.sh.rotation.set(0.55 + s * 0.2, 0, 0.3);
          ar.el.rotation.x = 1.75 + s * 0.2;
        } else { ar.sh.rotation.set(0.1, 0, 0.1); ar.el.rotation.x = 0.25; }
      });
      return { rx: 0, y: 0 };
    },
    /** Bending down to pick up the fallen bike. k 0..1 (1 = hands on the handlebar). */
    lift(k) {
      pelvis.position.y = hipY - 0.15 * k;
      legs.forEach((l) => { l.hip.rotation.set(0.5 * k, 0, 0); l.knee.rotation.x = -0.6 * k; l.foot.rotation.x = 0; });
      torso.rotation.set(-0.7 * k, 0, 0);
      torso.scale.set(1, 1, 1);
      head.rotation.set(0.35 * k, 0, 0);
      arms.forEach((ar, i) => { ar.sh.rotation.set(0.9 * k, 0, (i ? -1 : 1) * 0.15); ar.el.rotation.x = 0.2; });
    },
    /** Sitting on a bike: knees up, hands forward on the handlebar. steer leans the head into the turn. */
    ride(steer = 0, t = 0) {
      pelvis.position.y = hipY;
      legs.forEach((l, i) => {
        l.hip.rotation.set(1.35, 0, (i ? -1 : 1) * 0.12);
        l.knee.rotation.x = -1.55;
        l.foot.rotation.x = 0.2;
      });
      torso.rotation.set(-0.28, 0, 0);
      arms.forEach((ar, i) => {
        ar.sh.rotation.set(1.0, 0, (i ? -1 : 1) * 0.12);
        ar.el.rotation.x = 0.35;
      });
      head.rotation.set(0.22, steer * 0.25, 0);
      torso.scale.set(1, 1 + Math.sin(t * 2.2) * 0.006, 1);
    },
  };
}
