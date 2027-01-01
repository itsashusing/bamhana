// Roads, canal and railway from OpenStreetMap → public/data/ways.json
//   npm run data:osm                    (downloads from the Overpass API)
//   npm run data:osm -- --from file.json (converts an Overpass JSON you already have)
import fs from 'node:fs';
import { toLocal } from '../src/util/geo.js';
import { ORIGIN, PLAY } from '../src/config.js';

const OUT = new URL('../public/data/ways.json', import.meta.url);
const KIND = {
  highway: {
    primary: 'h_primary', primary_link: 'h_primary', trunk: 'h_primary',
    secondary: 'h_secondary', secondary_link: 'h_secondary', tertiary: 'h_secondary',
    unclassified: 'h_unclassified', track: 'h_unclassified',
    residential: 'h_residential', living_street: 'h_residential',
    service: 'h_service', path: 'h_service', footway: 'h_service',
  },
  waterway: { canal: 'water', river: 'water', drain: 'water', stream: 'water' },
  railway: { rail: 'rail' },
};

function bbox() {
  // play area plus a little, in degrees
  const dLat = ((PLAY + 200) / 6371000) * (180 / Math.PI);
  const dLon = dLat / Math.cos((ORIGIN.lat * Math.PI) / 180);
  return [ORIGIN.lat - dLat, ORIGIN.lon - dLon, ORIGIN.lat + dLat, ORIGIN.lon + dLon].map((v) => v.toFixed(5)).join(',');
}

async function download() {
  const b = bbox();
  const q = `[out:json][timeout:60];(way["highway"](${b});way["waterway"](${b});way["railway"="rail"](${b}););out geom;`;
  const r = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'village-map-builder/0.1' },
    body: 'data=' + encodeURIComponent(q),
  });
  if (!r.ok) throw new Error('Overpass ' + r.status);
  return r.json();
}

const fromArg = process.argv.indexOf('--from');
const osm = fromArg > 0 ? JSON.parse(fs.readFileSync(process.argv[fromArg + 1], 'utf8')) : await download();

const ways = [];
for (const e of osm.elements || []) {
  if (e.type !== 'way' || !e.geometry) continue;
  const t = e.tags || {};
  const k = (t.highway && KIND.highway[t.highway]) || (t.waterway && KIND.waterway[t.waterway]) || (t.railway && KIND.railway[t.railway]);
  if (!k) continue;
  const p = e.geometry.map((g) => toLocal(g.lat, g.lon).map((v) => Math.round(v * 10) / 10));
  ways.push(t.name ? { k, name: t.name, p } : { k, p });
}
fs.writeFileSync(OUT, JSON.stringify(ways));
const count = ways.reduce((c, w) => ((c[w.k] = (c[w.k] || 0) + 1), c), {});
console.log('ways', ways.length, count);
