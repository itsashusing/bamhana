// House footprints from Microsoft Global ML Building Footprints (ODbL) → public/data/buildings.json
//   npm run data:buildings                       (finds and downloads the right tile, ~70 MB)
//   npm run data:buildings -- --from tile.csv.gz  (uses a tile you already downloaded)
import fs from 'node:fs';
import zlib from 'node:zlib';
import readline from 'node:readline';
import { Readable } from 'node:stream';
import { toLocal } from '../src/util/geo.js';
import { ORIGIN, PLAY } from '../src/config.js';

const OUT = new URL('../public/data/buildings.json', import.meta.url);
const LINKS = 'https://minedbuildings.z5.web.core.windows.net/global-buildings/dataset-links.csv';

/** Bing-maps quadkey of the tile at this zoom that holds lat/lon (the dataset uses zoom 9). */
function quadkey(lat, lon, zoom = 9) {
  const s = Math.sin((lat * Math.PI) / 180);
  const n = 2 ** zoom;
  const x = Math.floor(((lon + 180) / 360) * n);
  const y = Math.floor((0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n);
  let q = '';
  for (let i = zoom; i > 0; i--) {
    const m = 1 << (i - 1);
    q += ((x & m) ? 1 : 0) + ((y & m) ? 2 : 0);
  }
  return q;
}

async function tileStream() {
  const fromArg = process.argv.indexOf('--from');
  if (fromArg > 0) return fs.createReadStream(process.argv[fromArg + 1]);
  const qk = quadkey(ORIGIN.lat, ORIGIN.lon);
  const csv = await (await fetch(LINKS)).text();
  const urls = csv.split('\n').filter((l) => l.split(',')[1] === qk).map((l) => l.split(',')[2]);
  if (!urls.length) throw new Error('No tile for quadkey ' + qk);
  console.log('tile', qk, urls.length, 'part(s)');
  const parts = await Promise.all(urls.map(async (u) => Buffer.from(await (await fetch(u)).arrayBuffer())));
  return Readable.from(parts);
}

const out = [];
const gunzip = zlib.createGunzip();
const rl = readline.createInterface({ input: (await tileStream()).pipe(gunzip) });
for await (const line of rl) {
  if (!line.includes('"Polygon"')) continue;
  let f;
  try { f = JSON.parse(line); } catch { continue; }
  const ring = f.geometry?.coordinates?.[0];
  if (!ring) continue;
  const p = ring.map(([lon, lat]) => toLocal(lat, lon).map((v) => Math.round(v * 10) / 10));
  if (p.some((q) => Math.abs(q[0]) > PLAY || Math.abs(q[1]) > PLAY)) continue;
  const h = f.properties?.height;
  out.push(h > 0 ? { p, h } : { p });
}
fs.writeFileSync(OUT, JSON.stringify(out));
console.log('buildings', out.length);
