import { ORIGIN } from '../config.js';

const R = 6371000;
const COS_LAT = Math.cos((ORIGIN.lat * Math.PI) / 180);

/** Latitude/longitude to local metres [x, z] around the village pin. */
export function toLocal(lat, lon) {
  return [((lon - ORIGIN.lon) * Math.PI) / 180 * R * COS_LAT, -((lat - ORIGIN.lat) * Math.PI) / 180 * R];
}

/** Local metres back to [lat, lon]. */
export function toLatLon(x, z) {
  return [ORIGIN.lat - (z / R) * (180 / Math.PI), ORIGIN.lon + (x / (R * COS_LAT)) * (180 / Math.PI)];
}

export function pathLength(p) {
  let l = 0;
  for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
  return l;
}

/** Distance from point to a segment {ax, az, bx, bz}. */
export function segDist(s, x, z) {
  const dx = s.bx - s.ax, dz = s.bz - s.az, L = dx * dx + dz * dz || 1;
  let t = ((x - s.ax) * dx + (z - s.az) * dz) / L;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(x - s.ax - t * dx, z - s.az - t * dz);
}

export function inPoly(p, x, z) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i], b = p[j];
    if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
