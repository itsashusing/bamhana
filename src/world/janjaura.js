import * as THREE from 'three';
import { lambert } from './instancing.js';
import { makeBoard } from './signs.js';
import { clearRoads, houseRecord } from './data.js';

/*
 * Prachin Janjaura Mata mandir, north of the village (user's pin and photo, 2027-01-01).
 * From the photo: a yellow-orange hall with arches and a red scalloped edge, a grey tiled pointed
 * shikhara with a red flag, steel railings, steps between maroon walls, banana plants at the gate,
 * marigold garlands. It faces north, towards the road (user, 2027-01-01). Guesses: the sizes, and where
 * the playground is (the user said it is by one; put east of it, across the lane).
 *
 * OSM has no road to it: the kit adds a lane from road 15 (the Gopal Pur road) round its east side to its steps.
 */

const YELLOW = 0xf2ad3a, MAROON = 0x7a1f2a, RED = 0xd42a2a, STEEL = 0xc9ccd0, GOLD = 0xd4a017, DARK = 0x3a2a24;

let greyTile = null;
function greyTileTexture() {
  if (greyTile) return greyTile;
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const c = cv.getContext('2d');
  c.fillStyle = '#6f7277'; c.fillRect(0, 0, 128, 128);
  for (let r = 0; r < 8; r++) for (let k = 0; k < 8; k++) {
    c.fillStyle = (r * 3 + k) % 4 === 0 ? '#9a9da2' : (r + k) % 3 === 0 ? '#8a8d92' : '#a7aaae';
    c.fillRect(k * 16 + (r % 2) * 8 + 1, r * 16 + 1, 14, 14);
  }
  greyTile = new THREE.CanvasTexture(cv);
  greyTile.colorSpace = THREE.SRGBColorSpace;
  greyTile.wrapS = greyTile.wrapT = THREE.RepeatWrapping;
  greyTile.repeat.set(3, 3);
  return greyTile;
}

// footprint of a w × d box centred at cx,cz, turned by a (radians, same as Object3D.rotation.y)
const rect = (cx, cz, w, d, a) => {
  const c = Math.cos(a), s = Math.sin(a);
  return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([x, z]) => [cx + x * c + z * s, cz - x * s + z * c]);
};

export function prepareJanjaura(p, houses, ways) {
  // the pin sits on a small footprint; the mandir and its hall take it and the one in front of it
  const C = [p.x - 1, p.z + 4];
  const front = [0, -1]; // north, towards the road (user)
  const yaw = Math.atan2(-front[0], -front[1]); // local -z faces the lane
  for (let i = houses.length - 1; i >= 0; i--) if (Math.hypot(houses[i].x - C[0], houses[i].z - C[1]) < 10) houses.splice(i, 1);

  // the lane from road 15 (between its points (802.5,421.5) and (829.6,432.9)) round the east side to the steps on the north
  const lane = { k: 'h_service', kit: true, p: [[816, 427.5], [826, 412], [831.5, 396], [832, 378], [829, 368], [812, 366]] };
  ways.push(lane);
  clearRoads(houses, [lane]);

  const poly = rect(C[0], C[1], 9, 13, yaw);
  houses.push(houseRecord(poly, { h: 4.5, col: YELLOW, floors: 1, hidden: true })); // drawn by the kit, keeps its collision

  return {
    noTrees: [{ x: C[0], z: C[1], r: 16 }, { x: C[0] + 30, z: C[1] - 8, r: 17 }, ...lane.p.map(([x, z]) => ({ x, z, r: 4 }))],
    build: (scene) => buildJanjaura(scene, C, yaw),
  };
}

function buildJanjaura(scene, C, yaw) {
  const g = new THREE.Group();
  g.position.set(C[0], 0, C[1]);
  g.rotation.y = yaw;
  const add = (geo, col, x, y, z, ry = 0) => {
    const m = new THREE.Mesh(geo, typeof col === 'number' ? lambert(col) : col);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    return m;
  };
  const box = (w, h, d, col, x, y, z, ry) => add(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), col, x, y, z, ry);
  const halfDisc = (r, t) => new THREE.CylinderGeometry(r, r, t, 12, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).rotateY(Math.PI / 2);

  // plinth with a maroon band
  const P = 1.2;
  box(9, P, 13, 0xd8d2c8, 0, 0, 0);
  box(9.05, 0.35, 13.05, MAROON, 0, 0.5, 0);

  // steps down to the lane between two maroon walls, steel railings on both sides
  for (let i = 0; i < 5; i++) box(3, P - i * 0.24, 0.5, 0xcfc9be, 0, 0, -6.75 - i * 0.5);
  for (const sx of [-1.75, 1.75]) {
    box(0.45, P + 0.4, 2.6, MAROON, sx, 0, -7.75);
    for (const [z, y] of [[-6.6, P + 1.3], [-9.1, 1.3]]) box(0.06, y - (z < -8 ? 0.2 : P), 0.06, STEEL, sx * 0.75, z < -8 ? 0.2 : P, z);
    const rail = add(new THREE.CylinderGeometry(0.035, 0.035, 2.75, 6).rotateX(Math.PI / 2), STEEL, sx * 0.75, (P + 1.3 + 1.3) / 2 + 0.05, -7.85);
    rail.rotation.x = -Math.atan2(P, 2.5);
  }
  // steel railing round the plinth edge, open at the steps
  for (const [x0, z0, x1, z1] of [[-4.4, -6.4, -1.9, -6.4], [1.9, -6.4, 4.4, -6.4], [-4.4, -6.4, -4.4, 6.4], [4.4, -6.4, 4.4, 6.4], [-4.4, 6.4, 4.4, 6.4]]) {
    const L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(x1 - x0, z1 - z0);
    for (const y of [0.45, 0.9]) add(new THREE.BoxGeometry(0.05, 0.05, L).translate(0, 0, 0), STEEL, (x0 + x1) / 2, P + y, (z0 + z1) / 2, a);
    for (let t = 0; t <= L; t += 1.2) box(0.05, 0.92, 0.05, STEEL, x0 + ((x1 - x0) * t) / L, P, z0 + ((z1 - z0) * t) / L);
  }

  // the yellow-orange hall: arches on the front and sides, red scalloped edge under the roof
  const HZ = -2.6, HD = 6.8, HW = 8, HH = 3.6;
  box(HW, HH, HD, YELLOW, 0, P, HZ);
  box(HW + 0.3, 0.2, HD + 0.3, 0xe9e2d4, 0, P + HH, HZ);
  box(HW + 0.1, 0.55, HD + 0.1, YELLOW, 0, P + HH + 0.2, HZ);
  const arch = (x, z, ry, w = 1.6) => {
    const r = w / 2, o = new THREE.Group();
    o.position.set(x, P, z); o.rotation.y = ry; g.add(o);
    const part = (geo, col, px, py, pz) => { const m = new THREE.Mesh(geo, lambert(col)); m.position.set(px, py, pz); o.add(m); return m; };
    part(new THREE.BoxGeometry(w, 2.4 - r, 0.08).translate(0, (2.4 - r) / 2, 0), DARK, 0, 0, 0);
    part(halfDisc(r, 0.08), DARK, 0, 2.4 - r, 0);
    part(new THREE.TorusGeometry(r + 0.07, 0.07, 5, 14, Math.PI), RED, 0, 2.4 - r, -0.03);
    for (let k = 1; k < 6; k++) { const t = (k / 6) * Math.PI; part(new THREE.SphereGeometry(0.09, 5, 4), RED, Math.cos(t) * r, 2.4 - r + Math.sin(t) * r, -0.04); }
  };
  for (const x of [-2.6, 0, 2.6]) arch(x, HZ - HD / 2 - 0.02, 0, x ? 1.6 : 1.9);
  for (const z of [HZ - 1.6, HZ + 1.6]) { arch(-HW / 2 - 0.02, z, Math.PI / 2); arch(HW / 2 + 0.02, z, -Math.PI / 2); }
  // scallops: a row of red half discs hanging from the roof edge all round
  const scallop = halfDisc(0.28, 0.06).rotateZ(Math.PI);
  const redMat = lambert(RED);
  const sides = [[0, HZ - HD / 2 - 0.08, 0, HW], [0, HZ + HD / 2 + 0.08, Math.PI, HW], [-HW / 2 - 0.08, HZ, -Math.PI / 2, HD], [HW / 2 + 0.08, HZ, Math.PI / 2, HD]];
  const nS = sides.reduce((s, q) => s + Math.floor(q[3] / 0.6), 0);
  const sc = new THREE.InstancedMesh(scallop, redMat, nS);
  let si = 0;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), V = new THREE.Vector3();
  for (const [cx, cz, ry, L] of sides) {
    const n = Math.floor(L / 0.6), dx = Math.cos(ry), dz = -Math.sin(ry);
    Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry);
    for (let k = 0; k < n; k++) {
      const u = -L / 2 + 0.3 + k * 0.6;
      M.compose(V.set(cx + dx * u, P + HH, cz + dz * u), Q, S);
      sc.setMatrixAt(si++, M);
    }
  }
  g.add(sc);
  // name board over the middle arch
  const sign = makeBoard({ w: 5.6, h: 0.75, bg: '#8a1c1c', border: '#f2c94c', lines: [{ text: 'प्राचीन जंजौरा माता मंदिर', size: 0.62, color: '#fff3c4' }] });
  sign.position.set(0, P + HH - 0.35, HZ - HD / 2 - 0.12);
  sign.rotation.y = Math.PI;
  g.add(sign);
  // a brass bell in the middle arch
  add(new THREE.CylinderGeometry(0.05, 0.22, 0.35, 8), GOLD, 0, P + 2.1, HZ - HD / 2 + 0.3);

  // marigold garlands: drooping strings of orange flowers along the front
  const mg = [];
  for (const [x0, x1] of [[-3.9, -1.3], [-1.3, 1.3], [1.3, 3.9]]) for (let k = 0; k <= 14; k++) {
    const t = k / 14, x = x0 + (x1 - x0) * t, y = P + HH - 0.75 - Math.sin(t * Math.PI) * 0.45;
    mg.push([x, y, HZ - HD / 2 - 0.15]);
  }
  for (const sx of [-1.75, 1.75]) for (let k = 0; k <= 8; k++) mg.push([sx, P + 0.35 - k * 0.05 + Math.sin((k / 8) * Math.PI) * -0.2, -6.5 - k * 0.32]);
  const flower = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.11, 0), lambert(0xf28c1a), mg.length);
  mg.forEach(([x, y, z], i) => { M.makeTranslation(x, y, z); flower.setMatrixAt(i, M); flower.setColorAt(i, new THREE.Color(i % 3 ? 0xf28c1a : 0xf5c518)); });
  g.add(flower);

  // the garbhagriha behind the hall and its grey tiled pointed shikhara with a kalash and a red flag
  const GZ = 3.2;
  box(5.2, 4.2, 5.2, YELLOW, 0, P, GZ);
  box(5.5, 0.3, 5.5, RED, 0, P + 4.2, GZ);
  const tileMat = new THREE.MeshLambertMaterial({ map: greyTileTexture() });
  add(new THREE.ConeGeometry(3.5, 4, 4, 1, true).translate(0, 2, 0), tileMat, 0, P + 4.5, GZ, Math.PI / 4).scale.set(1, 1, 1);
  add(new THREE.ConeGeometry(2.3, 6.5, 4).translate(0, 3.25, 0), tileMat, 0, P + 6.2, GZ, Math.PI / 4);
  const top = P + 12.7;
  add(new THREE.SphereGeometry(0.35, 8, 6), GOLD, 0, top - 0.1, GZ);
  add(new THREE.ConeGeometry(0.12, 0.9, 6).translate(0, 0.45, 0), GOLD, 0, top + 0.15, GZ);
  box(0.05, 3, 0.05, 0xb59a6a, 0.35, top - 0.6, GZ);
  const flag = add(new THREE.ConeGeometry(0.6, 1.9, 3).rotateZ(-Math.PI / 2), 0xe8322a, 1.3, top + 1.9, GZ);
  flag.scale.z = 0.06;

  // banana plants on both sides of the gate
  const leafMat = lambert(0x5f9e34);
  for (const sx of [-3, 3]) for (const dz of [0, 1.1]) {
    const x = sx + (dz ? sx * 0.15 : 0), z = -9.6 + dz;
    add(new THREE.CylinderGeometry(0.12, 0.18, 2.2, 6).translate(0, 1.1, 0), 0x7d8f45, x, 0, z);
    for (let k = 0; k < 6; k++) {
      const a = k * 1.05 + dz;
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.02, 1.9).translate(0, 0, 0.95), leafMat);
      leaf.position.set(x, 2.15, z);
      leaf.rotation.set(0.55, a, 0, 'YXZ');
      leaf.castShadow = true;
      g.add(leaf);
    }
  }

  // the playground east of it, across the lane (the user: it is by a playground; where exactly is a guess)
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(24, 22), lambert(0xc9b48e));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(30, 0.03, -8);
  ground.receiveShadow = true;
  g.add(ground);

  scene.add(g);
}
