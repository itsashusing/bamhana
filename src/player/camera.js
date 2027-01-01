import * as THREE from 'three';

const want = new THREE.Vector3();
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/**
 * Look around with the mouse (or a finger on a touch screen): drag on the game to turn the camera round
 * the player, up/down to look from higher or lower, the wheel to come closer or go further.
 * Once you ride or walk on without touching the mouse, it swings back behind you.
 */
export const orbit = { yaw: 0, pitch: 0, zoom: 1, idle: 99, drag: false, houses: null };

export function attachOrbit(el) {
  let id = null, lx = 0, ly = 0;
  el.addEventListener('pointerdown', (e) => {
    if (id !== null || (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2)) return;
    id = e.pointerId; lx = e.clientX; ly = e.clientY;
    el.setPointerCapture(id);
    orbit.drag = true;
  });
  el.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    orbit.yaw = wrap(orbit.yaw - (e.clientX - lx) * 0.006);
    orbit.pitch = clamp(orbit.pitch + (e.clientY - ly) * 0.004, -0.2, 0.95);
    lx = e.clientX; ly = e.clientY;
    orbit.idle = 0;
  });
  const end = (e) => { if (e.pointerId === id) { id = null; orbit.drag = false; } };
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, end);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('wheel', (e) => {
    e.preventDefault();
    orbit.zoom = clamp(orbit.zoom * Math.exp(e.deltaY * 0.001), 0.55, 1.8);
    orbit.idle = 0;
  }, { passive: false });
}

let camH = null;

/** Third-person camera behind the player (turned by the mouse, see orbit), smoothed. snap = jump straight there. */
export function followCamera(cam, body, view, dt, snap = false) {
  if (snap || camH === null) camH = body.h;
  else camH += wrap(body.h - camH) * (1 - Math.exp(-dt * 5));
  // swing back behind the player when moving and the mouse has been left alone for a bit
  orbit.idle += dt;
  if (!orbit.drag && orbit.idle > 1.5 && Math.abs(body.v || 0) > 1) {
    const k = Math.exp(-dt * 1.8);
    orbit.yaw *= k; orbit.pitch *= k;
  }
  const H = camH + orbit.yaw, s = Math.sin(H), c = Math.cos(H);
  let d = view.dist * orbit.zoom;
  // don't let a wall behind the player come between: pull the camera in
  if (orbit.houses) {
    for (let t = 0.25; t <= 1.001; t += 0.125) {
      if (orbit.houses.hit(body.x + s * d * t, body.z + c * d * t, 0.25)) { d *= Math.max(0.2, t - 0.15); break; }
    }
  }
  const hor = d * Math.cos(orbit.pitch);
  want.set(body.x + s * hor, Math.max(0.6, view.height * Math.min(1, orbit.zoom) + d * Math.sin(orbit.pitch)), body.z + c * hor);
  if (snap) cam.position.copy(want);
  else cam.position.lerp(want, 1 - Math.exp(-dt * (orbit.drag ? 20 : 7)));
  cam.lookAt(body.x - s * view.ahead, view.lookY, body.z - c * view.ahead);
}
