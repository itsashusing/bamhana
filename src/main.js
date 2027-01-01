import './style.css';
import * as THREE from 'three';
import { WALK, DEVELOPER, CRASH, BIKE } from './config.js';
import { loadData } from './world/data.js';
import { createRenderer, createScene } from './world/scene.js';
import { buildWorld } from './world/world.js';
import { newlyFound, showFound } from './world/places.js';
import { createInput } from './player/input.js';
import { Player } from './player/player.js';
import { followCamera, attachOrbit, orbit } from './player/camera.js';
import { createHud } from './ui/hud.js';
import { Minimap } from './ui/minimap.js';
import { loadSave, writeSave, clearSave } from './save.js';
import { createRace, fmtTime } from './game/race.js';
import { createTraffic } from './world/traffic.js';
import { NO_INPUT } from './player/input.js';
import { createAudio } from './audio.js';

const $ = (id) => document.getElementById(id);
const opts0 = () => { try { return JSON.parse(decodeURIComponent(location.hash.slice(1)) || '{}'); } catch { return {}; } };

async function main() {
  const data = await loadData();
  const ren = createRenderer($('g'));
  const { scene, setEvening, followSun } = createScene();
  const world = buildWorld(scene, ren, data);
  const cam = new THREE.PerspectiveCamera(60, 1, 0.5, 3000);

  const player = new Player(scene, world);
  const input = createInput();
  const hud = createHud();
  const minimap = new Minimap($('m'), world);
  const game = { player, found: [], eve: false, paused: true };
  const race = createRace(scene, ren, world);
  const traffic = opts0().notraffic ? null : createTraffic(scene, world);
  const audio = createAudio();
  attachOrbit($('g'));
  orbit.houses = world.houses;

  // Debug / screenshots: #{"intro":false,"eve":true,"x":..,"z":..,"h":..,"mode":"foot","fresh":true}
  let opts = {};
  try { opts = JSON.parse(decodeURIComponent(location.hash.slice(1)) || '{}'); } catch { /* not JSON */ }

  function placeFromStart() {
    Object.assign(player.bike, world.start, { v: 0 });
    Object.assign(player.walker, world.start, { v: 0 });
    player.setMode('bike');
    game.found = [];
  }
  const saved = opts.fresh ? null : loadSave();
  if (saved) {
    Object.assign(player.bike, saved.bike);
    Object.assign(player.walker, saved.walker);
    player.setMode(saved.mode);
    game.found = saved.found.filter((n) => world.places.some((p) => p.name === n));
    game.eve = saved.eve;
  } else placeFromStart();
  if (Number.isFinite(opts.x) && Number.isFinite(opts.z)) {
    const at = { x: opts.x, z: opts.z, h: opts.h || 0 };
    Object.assign(player.bike, at);
    Object.assign(player.walker, at, { x: at.x + Math.cos(at.h) * 1.2, z: at.z - Math.sin(at.h) * 1.2 }); // beside the parked bike
  }
  if (opts.mode === 'foot' || opts.mode === 'bike') player.setMode(opts.mode);
  if (typeof opts.eve === 'boolean') game.eve = opts.eve;
  if (Array.isArray(opts.look)) [orbit.yaw, orbit.pitch] = opts.look; // debug: camera turned by the mouse [yaw, pitch]
  if (Number.isFinite(opts.fall)) { player.setMode('bike'); player.crash(10); } // debug: fallen off, held at this many seconds

  // ---- buttons ----
  const eveBtn = $('eveBtn'), bigBtn = $('bigBtn');
  function applyEvening() { setEvening(game.eve); eveBtn.querySelector('.lbl').textContent = game.eve ? 'Din karo' : 'Shaam karo'; }
  eveBtn.onclick = () => { game.eve = !game.eve; applyEvening(); };
  const toggleBig = () => { bigBtn.querySelector('.lbl').textContent = minimap.toggleBig() ? 'Chhota naksha' : 'Bada naksha'; };
  bigBtn.onclick = toggleBig;
  input.onPress('KeyM', toggleBig);

  const RIDE_MSG = {
    'too-fast': ['Pehle bike roko', 'Brake dabao (S)'],
    blocked: ['Yahan utarne ki jagah nahi', 'Thoda khuli jagah pe jao'],
    far: ['Bike door hai', 'Naksha me laal gola dekho'],
  };
  function ride() {
    if (game.paused) return;
    const r = player.toggle();
    if (RIDE_MSG[r]) hud.toast(RIDE_MSG[r][0], RIDE_MSG[r][1], 2.5);
    hud.setMode(player.mode);
  }
  $('rideBtn').onclick = ride;
  $('te').addEventListener('pointerdown', (e) => { e.preventDefault(); ride(); });
  input.onPress('KeyE', ride);

  // ---- mission: race to the railway line ----
  const mission = $('mission'), racebar = $('racebar'), rcount = $('rcount');
  const ordinal = (n) => n + (['', 'st', 'nd', 'rd'][n] || 'th');
  const MEDAL = { gold: 'Gold', silver: 'Silver', bronze: 'Bronze' };
  function medalList(won) {
    $('mmedals').innerHTML = Object.keys(MEDAL).map((k) => `<li class="${k}${won === k ? ' won' : ''}"><i></i>${MEDAL[k]} · ${fmtTime(race.medals[k])}</li>`).join('');
  }
  function openMission(result) {
    $('mdist').textContent = (race.length / 1000).toFixed(2) + ' km';
    if (result) {
      const medal = race.medalFor(result);
      $('mkicker').textContent = 'Finished';
      $('mtitle').textContent = race.place === 1 ? 'You won the race!' : `You finished ${ordinal(race.place)}`;
      $('mresults').innerHTML = race.results.map((x, i) => `<li${x.you ? ' class="you"' : ''}><span>${i + 1}</span><b>${x.name}</b><em>${x.time == null ? 'still riding' : fmtTime(x.time)}</em></li>`).join('');
      $('mresults').hidden = false;
      $('mtext').textContent = race.lastBest ? 'New best time!' : `Your best is ${fmtTime(race.best)}. Try again to beat it.`;
      $('mtimeL').textContent = 'Your time';
      $('mbest').textContent = fmtTime(result);
      $('mgo').textContent = 'Race again';
      medalList(medal);
    } else {
      $('mkicker').textContent = 'Mission';
      $('mresults').hidden = true;
      $('mtitle').textContent = 'Race to the railway line';
      $('mtext').textContent = 'Race Monku Raj, Bablu and Pintu Bhaiya from Badadeo Baba mandir through the village to the railway line. Pass every checkpoint in order.';
      $('mtimeL').textContent = 'Best time';
      $('mbest').textContent = race.best ? fmtTime(race.best) : '–';
      $('mgo').textContent = 'Start race';
      medalList(race.best ? race.medalFor(race.best) : null);
    }
    mission.hidden = false; game.paused = true;
    $('mgo').focus();
  }
  function closeMission() { mission.hidden = true; game.paused = false; }
  function startRace() {
    closeMission();
    race.begin(player); hud.setMode(player.mode);
    followCamera(cam, player.body, player.view, 0, true);
    racebar.hidden = false;
  }
  function quitRace() { race.cancel(); race.hideRivals(); racebar.hidden = true; rcount.hidden = true; }
  function raceKey() { if (!game.paused && race.state === 'idle') openMission(); }
  $('raceBtn').onclick = raceKey;
  input.onPress('KeyR', raceKey);
  $('mgo').onclick = startRace;
  $('mclose').onclick = () => { closeMission(); if (race.state === 'idle') race.hideRivals(); };
  $('rquit').onclick = quitRace;
  input.onPress('Escape', () => { if (!mission.hidden) closeMission(); else if (race.state !== 'idle') quitRace(); });
  function showCount(text) { rcount.hidden = false; rcount.textContent = text; rcount.classList.remove('pop'); void rcount.offsetWidth; rcount.classList.add('pop'); }
  let countHide = 0;

  const intro = $('intro');
  if (DEVELOPER.linkedin) { const a = $('linkedin'); a.href = DEVELOPER.linkedin; a.hidden = false; }
  if (saved) $('newBtn').hidden = false;
  $('go').onclick = () => { game.paused = false; intro.classList.add('off'); };
  $('newBtn').onclick = () => {
    clearSave(); placeFromStart(); showFound(world.places, game.found); hud.setMode(player.mode);
    followCamera(cam, player.body, player.view, 0, true);
    game.paused = false; intro.classList.add('off');
  };
  if (opts.intro === false) { game.paused = false; intro.classList.add('off'); }
  if (opts.race) startRace();
  if (Number.isInteger(opts.raceAt)) { // debug: stand 30 m before checkpoint n, race running
    const c = race.cps[opts.raceAt];
    Object.assign(player.bike, { x: c.x - c.ux * 30, z: c.z - c.uz * 30, h: Math.atan2(-c.ux, -c.uz), v: 0 });
    race.state = 'run'; race.next = opts.raceAt; race.showGates(); rcount.hidden = true;
    followCamera(cam, player.body, player.view, 0, true);
  }

  // ---- start ----
  applyEvening();
  showFound(world.places, game.found);
  hud.setMode(player.mode);
  $('loading').remove();

  function resize() {
    ren.setSize(innerWidth, innerHeight, false);
    cam.aspect = innerWidth / innerHeight;
    cam.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();
  followCamera(cam, player.body, player.view, 0, true);

  let saveIn = 3;
  addEventListener('pagehide', () => writeSave(game));
  document.addEventListener('visibilitychange', () => { if (document.hidden) writeSave(game); });

  function onCrash() { hud.toast('Dhadaam!', 'Sambhal ke chalao', 2); if (!Number.isFinite(opts.fall)) audio.crash(); }
  /** You against the villagers and the race riders. Returns true if you fell off. */
  function bump() {
    const onBike = player.mode === 'bike', b = player.body, sp = Math.abs(b.v);
    const push = (ox, oz, rad) => { // step back out of someone
      const dx = b.x - ox, dz = b.z - oz, d = Math.hypot(dx, dz) || 0.01;
      const nx = ox + (dx / d) * rad, nz = oz + (dz / d) * rad;
      if (!world.houses.hit(nx, nz, 0.2)) { b.x = nx; b.z = nz; }
    };
    if (traffic) for (const a of traffic.near(b.x, b.z, 2.5)) {
      const rad = (a.cycle ? 0.75 : 0.35) + (onBike ? BIKE.radius : WALK.radius);
      const dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz);
      if (d >= rad || a.down !== null) continue;
      if (onBike && sp > CRASH.knock) {
        traffic.knock(a, dx / (d || 1), dz / (d || 1));
        if (sp > CRASH.person && player.canFall()) { player.crash(b.v); return true; }
        b.v *= 0.35;
      } else { push(a.x, a.z, rad); if (onBike) b.v *= 0.5; }
    }
    if (onBike && race.rivals[0].bike.group.visible) for (const r of race.rivals) {
      const o = r.bike, dx = o.x - b.x, dz = o.z - b.z, d = Math.hypot(dx, dz);
      if (d >= 1.3) continue;
      const rel = Math.abs(b.v - o.v * Math.cos(o.h - b.h));
      if (rel > CRASH.rival && player.canFall()) { player.crash(b.v); return true; }
      push(o.x, o.z, 1.3);
      b.v = Math.min(b.v, Math.max(o.v, b.v * 0.7));
    }
    return false;
  }

  let last = performance.now(), frames = 0;
  function frame(t) {
    const dt = Math.max(0, Math.min(0.05, (t - last) / 1000));
    last = t;
    const inp = game.paused || race.state === 'count' ? NO_INPUT : input.read();
    if (Number.isFinite(opts.fall) && player.cr) player.cr.t = opts.fall;
    player.noCrash = race.state !== 'idle'; // no falling off during a race (user)
    const pev = player.update(dt, inp);
    if (pev === 'crash' || (!game.paused && player.mode !== 'crash' && bump())) onCrash();
    else if (pev === 'up') hud.setMode(player.mode);

    const b = player.body;
    audio.update(dt, { on: player.mode === 'bike', v: player.bike.v, throttle: inp.up, honk: inp.honk && player.mode === 'bike', quiet: game.paused || document.hidden });
    if (!game.paused) {
      const ev = race.update(dt, b);
      if (ev === 'tick' || (race.state === 'count' && rcount.hidden)) showCount(String(Math.ceil(race.count)));
      else if (ev === 'go') { showCount('GO!'); countHide = 0.9; }
      else if (ev === 'checkpoint') hud.toast(`Checkpoint ${race.next}/${race.cps.length}`, fmtTime(race.time), 1.6);
      else if (ev === 'finish') { racebar.hidden = true; openMission(race.time); }
      traffic && traffic.update(dt, b);
      if (countHide > 0 && (countHide -= dt) <= 0) rcount.hidden = true;
      if (race.state !== 'idle') {
        $('rtime').textContent = fmtTime(race.time);
        $('rcp').textContent = `Checkpoint ${race.next}/${race.cps.length}`;
        $('rpos').textContent = `${ordinal(race.position())} of ${race.rivals.length + 1}`;
        $('rleft').textContent = `${Math.round(race.left(b))} m left`;
      }
    }
    for (const name of newlyFound(world.places, game.found, b.x, b.z)) {
      game.found.push(name);
      hud.toast('Nayi jagah mili', name);
      showFound(world.places, game.found);
    }
    if ((saveIn -= dt) <= 0) { saveIn = 3; if (!game.paused) writeSave(game); }

    hud.update(dt, player, game.found.length, world.places.length);
    followCamera(cam, opts.camYaw ? { x: b.x, z: b.z, h: b.h + opts.camYaw } : b, player.view, dt); // camYaw: debug view from another side
    if (opts.top) { cam.position.set(b.x, opts.top, b.z + 0.01); cam.lookAt(b.x, 0, b.z); } // top: debug view straight down from this height
    followSun(b.x, b.z, cam);
    const bikeNote = player.mode === 'foot' && player.distanceToBike() > WALK.reach ? player.bike : null;
    minimap.draw(b, world.places, game.found, bikeNote, race.state !== 'idle' ? race : null);
    ren.render(scene, cam);
    $('dbg') && ($('dbg').textContent = `frames ${++frames}`);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

main().catch((e) => {
  console.error(e);
  const l = $('loading');
  if (l) l.textContent = 'Gaon load nahi hua: ' + e.message;
});
