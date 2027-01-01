import { SAVE_KEY, PLAY } from './config.js';

const okPos = (p) => p && [p.x, p.z, p.h].every(Number.isFinite) && Math.abs(p.x) < PLAY && Math.abs(p.z) < PLAY;

/** Progress kept in this browser: where you are, where the bike is, places found, day/evening. */
export function loadSave() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (!s || !okPos(s.bike)) return null;
    return {
      mode: s.mode === 'foot' && okPos(s.walker) ? 'foot' : 'bike',
      bike: s.bike,
      walker: okPos(s.walker) ? s.walker : s.bike,
      found: Array.isArray(s.found) ? s.found.filter((n) => typeof n === 'string') : [],
      eve: !!s.eve,
    };
  } catch {
    return null;
  }
}

export function writeSave(game) {
  const { player } = game;
  const pos = (b) => ({ x: +b.x.toFixed(2), z: +b.z.toFixed(2), h: +b.h.toFixed(3) });
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      mode: player.mode, bike: pos(player.bike), walker: pos(player.walker), found: game.found, eve: game.eve,
    }));
  } catch { /* storage full or blocked: play on without saving */ }
}

export function clearSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
}
