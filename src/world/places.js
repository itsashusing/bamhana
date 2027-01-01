import * as THREE from 'three';

export const FIND_RADIUS = 30;

/** A tall see-through yellow pillar over each place you haven't found yet. */
export function buildPlaceMarkers(scene, places) {
  const mat = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false });
  const geo = new THREE.CylinderGeometry(3, 3, 46, 16, 1, true).translate(0, 23, 0);
  for (const p of places) {
    p.marker = new THREE.Mesh(geo, mat);
    p.marker.position.set(p.x, 0, p.z);
    scene.add(p.marker);
  }
}

/** Names of places within reach of x,z that aren't in found yet. */
export function newlyFound(places, found, x, z) {
  return places.filter((p) => !found.includes(p.name) && Math.hypot(p.x - x, p.z - z) < FIND_RADIUS).map((p) => p.name);
}

export function showFound(places, found) {
  for (const p of places) p.marker.visible = !found.includes(p.name);
}
