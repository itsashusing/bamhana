import * as THREE from 'three';

const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0), C = new THREE.Color();

export const lambert = (c) => new THREE.MeshLambertMaterial({ color: c });

/** An empty instanced mesh with room for n copies. Fill it with place(), then finish(). */
export function instanced(scene, geo, mat, n, castShadow) {
  const m = new THREE.InstancedMesh(geo, mat, Math.max(n, 1));
  m.count = 0;
  m.castShadow = castShadow;
  m.receiveShadow = true;
  scene.add(m);
  return m;
}

export function place(m, x, y, z, rot, sx, sy, sz, col) {
  if (m.count >= m.instanceMatrix.count) return;
  Q.setFromAxisAngle(UP, rot);
  M4.compose(V.set(x, y, z), Q, S.set(sx, sy, sz));
  m.setMatrixAt(m.count, M4);
  if (col !== undefined) m.setColorAt(m.count, C.setHex(col));
  m.count++;
}

export function finish(m) {
  m.instanceMatrix.needsUpdate = true;
  if (m.instanceColor) m.instanceColor.needsUpdate = true;
  m.computeBoundingSphere();
}
