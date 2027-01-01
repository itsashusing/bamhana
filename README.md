# Mera Bamhana — Jay Badadeo Baba

A low-poly 3D open-world game of Bamhana village (Unnao, UP). It runs in the browser (Three.js + Vite).

## Run

```
npm install
npm run dev       # http://localhost:5173
npm run build     # dist/ folder, upload it to itch.io / GitHub Pages
```

Keys: W/S/A/D or the arrow keys to ride, Shift for speed, E to get off or on the bike, M for the big map. Phones get on-screen buttons.

## Map data

| File | What | Where it comes from |
|---|---|---|
| `public/data/ways.json` | roads, canal, railway | OpenStreetMap: `npm run data:osm` |
| `public/data/buildings.json` | house footprints | Microsoft Global ML Building Footprints: `npm run data:buildings` |
| `public/data/places.json` | places to discover and landmarks | written by hand |

Coordinates are metres around the Google Maps pin (26.7252337, 80.3742163): x is east, z is south. A place in `places.json` can be given as `lat`/`lon`, as `x`/`z`, or as `near: "rail"`.

A `type` on a place builds a landmark kit there (`src/world/landmarks.js`):

- `chauraha`: shops, kiosks, the welcome board, tempos (where the village road leaves SH38)
- `mandir_maidan`: the Badadeo Baba mandir, bargad, gate, Arogya Mandir, school wall, long building

The mandir is at its real Google Maps coordinates (26.7128496, 80.3779581).

Attribution, required: roads © OpenStreetMap contributors (ODbL), buildings © Microsoft (ODbL).

## Code

```
src/config.js          numbers, colours, speeds
src/world/             data loading, ground, roads, houses, props, landmarks, signs
src/player/            bike, walker, input, camera
src/ui/                HUD, minimap
src/save.js            progress in localStorage
tools/                 scripts that rebuild public/data
```

Debug: add `#{"intro":false,"fresh":true,"x":650,"z":1035,"h":0,"mode":"foot","eve":true}` to the URL to jump somewhere.
