# CLAUDE.md

**Bamhana** (बम्हना, "Jay Badadeo Baba"; renamed from "Bamhana Gaon" to "Mera Bamhana", then to "Bamhana" on 2027-01-01, user): a low-poly 3D open-world browser game of the user's real village, Bamhana / Babhana (Unnao, UP 209871). You ride a bike or walk on real roads past real houses and landmarks. Think GTA-style open world (the user's reference was the browser game Bhaukal City). Take its genre and visual level only: never copy its name, characters, missions or look.

Add a rule here whenever one comes up.

## Working with the user

- Reply in **Hinglish** (Roman Hindi + English terms).
- The user sends Google Street View screenshots and Google Maps links as **reference**. Model the places yourself in low poly. Never put Google imagery or Google map data in the game, and never trace or copy it (Google ToS). Coordinates the user sends (a pin's lat/lon) are fine to use.
- **Never put the user's own home in the game** (it is on their map as a pin). It's their private location.
- "Real feel" is the goal: real roads, real house footprints, real landmarks in their real spots. Where something is a guess (heights, colours, trees, fields), say so in the game text and to the user.
- When the user gives several things at once, build what you can, show it (screenshot + updated link), then ask only for what is missing: usually a place's Google Maps link.
- Don't `git commit` / `git push` unless asked in that request.
- **Git and hosting** (2027-01-01): repo https://github.com/itsashusing/bamhana, remote `git@ashutosh:itsashusing/bamhana.git` (the `ashutosh` SSH alias = the itsashusing account; the machine has 3 GitHub accounts and the HTTPS login is a different one, so push over SSH). The user hosts the game on **GitHub Pages**: `.github/workflows/pages.yml` builds and deploys on every push to main (Settings → Pages → Source: GitHub Actions). URL: https://itsashusing.github.io/bamhana/
- Not the coachclass project. None of coachclass's rules apply here.

- **Player-facing text is professional** (user, 2026-12-31): the landing screen (`#intro` in index.html) is short, clean English with the Devanagari title. No notes on how the map was made, no guesses or "andaze se" text. Credit: "Developed by Ashutosh Singh" plus a LinkedIn button that shows once `DEVELOPER.linkedin` in src/config.js has the link. The OSM and Microsoft ODbL credit must stay, small.

## Run, build, test

```
npm run dev        # Vite dev server
npm run build      # dist/ (base './', works from any sub-path: itch.io, GitHub Pages)
npm run data:osm        # roads → public/data/ways.json (Overpass; or -- --from file.json)
npm run data:buildings  # footprints → public/data/buildings.json (or -- --from tile.csv.gz)
```

- No test framework. Check a change by **headless Chrome screenshots** and look at them:
  ```
  "/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --use-angle=swiftshader --enable-unsafe-swiftshader \
    --window-size=1280,720 --timeout=25000 --screenshot=OUT.png 'http://localhost:PORT/#{"intro":false,"fresh":true,"shot":1,"x":412,"z":1414,"h":0.83,"mode":"foot"}'
  ```
  The URL hash JSON: `intro:false` skips the intro, `fresh` ignores the save, `shot` keeps the frame readable (preserveDrawingBuffer), `x/z/h` places you, `mode` is `bike`|`foot`, `eve` turns on evening. Pick x/z on a road, or the camera can end up inside a house.
- Screenshots and scratch files go in the session scratchpad, never in this folder.

## Showing it to the user (claude.ai artifact)

- The last artifact, "Bamhana Gaon" (slug `9ca717cf-...`), and the one before it were removed on 2026-12-31 ("not found"). **The user said no new link (2026-12-31): don't make an artifact.** The user runs the game locally (`npm run dev`) and shares screenshots. Make one only if the user asks for a link again.
- `publish_files` can't read this folder: run `npm run build`, copy `dist/` into the scratchpad, publish from there. Use `mode: "replace"` when the hashed asset names change. Get `base_version` from `get_artifact` first.
- Tell the user the artifact was "created" or "updated", never "published".

## Map and coordinates

- Local metres around the original Google pin **26.7252337, 80.3742163**: **x = east, z = south** (north is −z). `src/util/geo.js` `toLocal(lat, lon)` / `toLatLon(x, z)`.
- Play area ±2300 m (`PLAY` in `src/config.js`). The user wants it to cover **from the main road to Devgaon**. Devgaon's direction isn't known yet: ask before changing it.
- Data: roads/canal/rail from **OpenStreetMap** (no names or buildings there), ~2,600 house footprints from **Microsoft Global ML Building Footprints** (no heights). Both are ODbL: the attribution in `index.html` must stay.
- OSM is offset a few metres in places (a footprint can sit on a road). Don't "fix" the data by hand: adjust in the landmark kit.
- `clearRoads()` (data.js, run right after `makeHouses`) pushes any footprint off the village roads (up to 5 m, 8 m for one over 150 m²) and drops it if it needs more; footprints over 500 m² stay put (kits use them). The user wants every real village road drivable (2027-01-01: the Gopal Pur → Janjaura mata mandir road was blocked by houses).

### Real places (what the user confirmed)

- **SH38 = the Unnao–Hardoi main road** (`h_primary`, black line, runs NW–SE south of the village).
- **The game starts at the Jay Badadeo Baba mandir** (user, 2027-01-01): `"start": true` is on that place; `startSpot()` (world.js) puts you on road 18 beside it, facing the village, just before the race START gate. (Before that it started on SH38 before the chauraha: that code still runs if the chauraha is marked start.)
- **Favicon**: `public/favicon.svg` (white shikhara, red flag, saffron), `public/apple-touch-icon.png` is the same at 180 px.
- **Chauraha**: where the village road leaves SH38, at (336.7, 1477.3). The village road is **"road 18", the RIGHT one** going north-east into the village. The left one (road 14, going north) is NOT the way to the village: the user corrected this.
- The village proper starts where road 18 reaches the house cluster, around (690, 700). The densest part is around (750, 500).
- **Jay Badadeo Baba mandir** (ancient Shiv mandir, the game's theme): **26.7128496, 80.3779581** → (372, 1377), beside road 18 about 120 m from the chauraha. Its maidan also has the Ayushman Arogya Mandir, the Composite Vidyalaya with painted walls, and **Shrimati Swarnlata Smarak Inter College** (user, 2027-01-01): the long building with a round tower (the 957 m² footprint at (349, 1329)): white ground floor, red band, bare brick above, a part-built third storey, the tower white below and brick on top.
- **The mandir faces north** (user, 2027-01-01; first read as NE from a photo, then corrected): `face: 0` (compass degrees) in places.json turns only the mandir and its bargad; the gate, school and Arogya Mandir still face road 18. The gate: brick-tile pillars, a white triangular pediment reading "ॐ जय बड़ादेव बाबा प्राचीन श्री दुर्गा देवी मंदिर ॐ". Camera spots of the chauraha and maidan photos: (348,1475) chauraha, (366,1451) road 18 looking back, (392,1420) school gate, (413,1398) mandir gate.
- **Chauraha** (photos 2027-01-01): the welcome board stands high on two poles at the corner by the pale green 3-storey house (pillared ground floor), facing SH38; a mobile tower behind it. Across road 18 a long bare brick building (not in the footprint data, added by the kit) with a painted advert on its road wall, shop boards on an electric pole, a white pickup, a red trolley, a "सतसंग भवन सालेहनगर (बम्हना)" board.
- **In-game text from real signs leaves out brand names, people's names and phone numbers** (the welcome board's "courtesy of the pradhan" line, wall adverts, shop names).
- **Prachin Janjaura Mata mandir**: pin **26.7218343, 80.3824878** → (821.5, 378), north of the village. Built by `src/world/janjaura.js` (place type `janjaura`) from the user's photo: a yellow-orange hall with arches and a red scalloped edge, a grey tiled pointed shikhara with a red flag, steel railings, steps between maroon walls, banana plants at the gate, marigold garlands. **It faces north, towards the road** (user, 2027-01-01). OSM has no road there: the kit adds a lane from road 15 round its east side to the steps on the north. Guesses: the sizes, and the playground (the user: it is by one) placed east of it across the lane.
- **The ENE lane at the photo 3 spot** (user, 2027-01-01, Street View at (826,593) heading 74): a brick-paved lane runs from the road 17 corner (818,590) east to road 16 (905,580). OSM lacks it and the ML data merged the houses over it into one 922 m² footprint: the Gopal Pur kit adds the lane and cuts that footprint with `splitAlong()`. At that spot the other lane (road 17) turns north-west.
- Waiting for a location from the user: **Mahadev Tal** (pond, small open mandir with orange pillars, "Shrimati Swarnlata Smarak Kanya Mahavidyalaya" on one side, a doctor's clinic), **Devgaon**, where exactly the playground by Janjaura mandir is, and where the road north of it goes.
- **Gopal Pur** (2026-12-31): Google names the first house cluster where road 18 ends, around (800–910, 590–680). The user sent 5 Street View photos of its lanes; spots and contents are in `docs/gopalpur-photos.md`, built by `src/world/gopalpur.js` (place type `gopalpur`).
- **The user wants important places "bilkul waisa" as their photos**, so a person can tell whose house it is. Each photo = a camera spot (the `@lat,lon` in the link) + heading: note it in `docs/`, then restyle the footprints it shows and add the details. Screenshot from the same spot and heading (h = -heading in radians) to compare.

### What the village looks like (from the user's photos)

- Many houses are bare, unplastered brick. Pakka ones are white, green, pink or light blue, with parapets and black water tanks.
- Small old houses have sloped **khaprail** (clay tile) roofs. Narrow concrete or dusty lanes, wooden fences, tractors, cows, straw heaps, electric poles with wires, green wheat fields.
- The chauraha has shops with blue shutters, tin awnings, a Gramin Bank, tempos, and the board "ग्राम पंचायत बम्हना में आपका हार्दिक स्वागत है".
- **The mandir**: a white hall with an arched verandah and pink/red trim, a first-floor terrace with a pink railing and a murti mandap, **two white pointed shikharas** with gold kalash (the right one taller), a small red-roofed shrine with orange murtis on the right, many red flags, and a huge bargad on the left. The gate reads "ॐ जय बड़ादेव बाबा ॐ".
- More mandir photos (2027-01-01): five verandah arches with pink scalloped borders and pink-red pillar bases, a low front chabutra in red and white tiles with steps in the middle, a thin blue slab edge, a pink parapet with small golden murtis, the mandap's three arches under small pink gables, the taller right shikhara pinkish with a red base band, the right shrine an open pavilion with a red gable roof over a row of saffron murtis. The bargad stands on a square yellow chabutra with aerial roots. The maidan has a round stepped chabutra with a white cover and a red bench (their exact spots are a guess).

## Code layout

```
src/config.js          every number: origin, play area, road widths, colours, speeds, lights, save key
src/world/data.js      load public/data/*.json, clip roads, footprints → house records, places.json
src/world/world.js     builds everything in order, start spot
src/world/landmarks.js hand-made places ("kits") keyed by a place's type
src/world/signs.js     painted boards and murals (canvas text, Devanagari fonts)
src/world/houses.js    all footprints in one merged textured mesh: walls cut into 3 m bays (window / door / plain tile), parapet, flat roof or khaprail gable
src/world/textures.js  every texture painted on canvas at start: the house atlas (TILE ids), road surfaces, ground grain
src/world/gopalpur.js  the Gopal Pur kit (houses from the user's photos)
src/world/roads.js     ribbons + RoadIndex;  spatial.js  RoadIndex / HouseIndex grids
src/world/props.js     trees, poles + wires, straw heaps, cows (instanced)
src/player/            person (shared jointed model: walk / ride poses), bike, walker, player (E switches), input, camera
src/ui/                hud, minimap;  src/save.js  localStorage progress;  src/audio.js  sounds
tools/                 scripts that rebuild public/data
```

- **A new landmark = a `type` in `public/data/places.json` + a `prepareX` / `build` pair in `landmarks.js`.** `prepare` runs before houses are built and only changes the house list (restyle footprints, `clearArea`, `addHouse`, and `hidden: true` for a footprint the kit draws itself, which keeps its collision). `build` adds meshes. A place can be `{name, lat, lon}`, `{name, x, z}` or `{name, near: "rail"}`. `start: true` marks the start (the chauraha).
- House colour decides the wall: colours in `BRICK` (houses.js) are bare brick, `MUD` / huts are mud plaster, others are plaster tinted by the colour.
- **Missions**: `src/game/race.js` is "Race to the railway line" (button Race / key R): from the Jay Badadeo Baba mandir (user's choice; `RACE.startAt` = the place type `mandir_maidan`) through Gopal Pur to where the village road crosses the railway (`RACE.finish` in config, ~1.3 km). The player races 3 riders (Monku Raj, Bablu, Pintu Bhaiya: `RIVALS`, names from the user 2027-01-01, lookahead AI with rubber-banding and stuck recovery). On the start grid they stand beside or ahead of the player, never behind, because a rider behind blocks the camera. Route = shortest way over the OSM roads (`roadRoute()`), gates every `RACE.gap` m to pass in order, 3-2-1 countdown, timer, best time in localStorage (`babhana.race.railway.best`), Gold/Silver/Bronze from average speed (`RACE.medal`). Debug hash `"race":true` starts it, `"raceAt":n` puts you 30 m before checkpoint n.
- **Villagers** (`src/world/traffic.js`, `TRAFFIC` in config): walkers and cyclists keep left on the OSM roads near the player. They spawn ahead of the player, more often near houses, and step aside when the bike comes. Their looks come from `randomLook()` in person.js (sari, old men in topi, kurta). Debug hash `"notraffic":true` turns them off.
- **Countryside** (`src/world/countryside.js`): rows of safeda, shisham and neem along the roads outside the dense village, ganna, sarson and gehun patches beside the roads (painted on the ground with `paintPatch` from ground.js, plus instanced tufts), mango orchards, tubewells and uple stacks. All of it is made up, not mapped. It stays 70 m away from typed landmarks, which are modelled from photos. Fields are checked every 3 m to stay 6 m off every road and 20 m clear of road junctions (user 2027-01-01: a ganna patch stood on the road to the village).
- **Crashes** (user, 2027-01-01: "lad jaye to gir jana chahiye"): the bike hits walls (`houses.hit`) and `world.obstacles` (a `PointIndex` in spatial.js: tree trunks, poles, cows, straw heaps, uple, tubewells; props.js and countryside.js add to it). Faster than `CRASH` (config; raised 2027-01-01 because the user found falling "bahut jaldi": a wall at 43 km/h) and you fall off; a glancing hit slides along the wall and only slows you, and for `CRASH.grace` s after you get back on you can't fall: player mode `'crash'` (no control): thrown, lying, up over the knees, dusting off the kurta (`person.fall(t)`, timeline `FALL`), walking back, lifting the bike (`person.lift`), on again. Villagers you hit fall and get up the same way (`traffic.knock`); race riders push, or crash you if the speed between you is over `CRASH.rival`. `bump()` in main.js handles people and riders. Debug hash `"fall": t` holds a fall at t seconds. **No falling during a race** (user): `player.noCrash` while `race.state !== 'idle'`; hits only bounce you and slow you down.
- **Sound** (`src/audio.js`, user 2027-01-01), all made with Web Audio, no files: the engine (a single-cylinder thump whose pitch climbs through 5 gears with the speed, louder on the throttle, only while you ride), the horn (H, or the Horn touch button; only on the bike), a thud on a crash. The user asked to **remove the "dekh ke chalo yaar" voice**: don't add it back.
- **Touch controls** (user 2027-01-01, "joy hai to sahi hai"): a joystick on the left (`#joy`, input.js: push up = go, down = brake / back, sideways = turn, analog), Horn and Utro/Baitho on the right. The user found separate Gas / Brake / ◀ ▶ buttons confusing. Portrait and short-landscape layouts are in style.css. Check a phone layout with an iframe page in the scratchpad and the `pointer: coarse` queries swapped for `max-width` for the shot (headless Chrome can't fake a touch screen).
- **Mouse look** (user, 2027-01-01): drag on the game (or a finger on touch) turns the camera round the player, up/down changes the height, the wheel zooms (`orbit` in camera.js). It swings back behind you 1.5 s after you let go, once you move. A wall behind the player pulls the camera in. Debug hash `"look": [yaw, pitch]`.
- Debug hash `camYaw` (radians) turns the camera round the player, e.g. `3.14` to see the character from the front. `top` (metres) looks straight down from that height: use it to check roads and footprints.
- A kit's local frame: `-z` faces the nearest road, `+x` is on your left as you walk in from the road.
- House record fields: `p` (polygon), `h`, `col`, `hut`, `gable`, `roof`, `parapet:false`, `kiosk`, `floors`, `tank`, `hidden`, `plain` (no windows or doors: the kit dresses the walls). `houseRecord(p, extra)` (data.js) makes one for a kit polygon.
- **A kit can add a road**: push `{k, kit: true, p}` into `ways` in `prepare`, then `clearRoads(houses, [lane])` (and `splitAlong()` for a merged footprint over it). `kit: true` keeps it out of `lanePts`. A kit can return `noTrees: [{x, z, r}]` to keep random trees off its ground.
- Repeated things use InstancedMesh (`instancing.js`: `instanced` → `place` → `finish`). Keep one draw call per kind.
- Seeded random (`SEED`), so the village looks the same every visit. Changing the order of `rnd()` calls reshuffles colours and heights. `buildTrees` draws a fixed 9 numbers per try (2027-01-01), so a kit that moves houses or adds a lane changes only the trees right there, and nothing after the trees.
- three.js 0.170 lights are physical. Intensities are ~2.4 (see `TIME_OF_DAY`), and canvas textures need `colorSpace = SRGBColorSpace`.
- Flat ribbons must be wound to face up (indices `j, j+2, j+1, j+1, j+2, j+3`): a downward-facing DoubleSide face renders almost black.
- Frame `dt` is clamped to `[0, 0.05]`. A negative dt once threw the camera millions of metres away.

## Ideas offered, not yet asked for

More missions, more landmarks as the user sends them, a day/night cycle, sound, an itch.io / APK build, multiplayer (needs a paid server).
