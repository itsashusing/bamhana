import * as THREE from 'three';
import { makeRand } from '../util/rand.js';

/**
 * Every texture is painted on a canvas at start-up (no image files).
 * The house atlas: 8 x 2 tiles of 256 px. Plaster tiles are near-white so the house colour
 * (vertex colour) tints them; brick, khaprail and thatch tiles carry their own colour.
 */
export const TILE = {
  PL_WIN: 0, PL_WIN2: 1, PL_DOOR: 2, PL_PLAIN: 3, PL_PARA: 4, PL_UPPER: 5, WHITE: 6, ROOF: 7,
  BR_WIN: 8, BR_WIN2: 9, BR_DOOR: 10, BR_PLAIN: 11, BR_PARA: 12, KHAPRAIL: 13, THATCH: 14, MUD: 15,
};
const T = 256, COLS = 8, ROWS = 2, PAD = 3 / T;

/** uv inside tile i, u and v in 0..1 (v = 0 at the bottom of the tile). */
export function tileUV(i, u, v) {
  const c = i % COLS, r = Math.floor(i / COLS);
  return [(c + PAD + u * (1 - 2 * PAD)) / COLS, 1 - (r + PAD + (1 - v) * (1 - 2 * PAD)) / ROWS];
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function speckle(g, rnd, x, y, w, h, n, dark = 0.12, light = 0.08, size = 2) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = rnd() < 0.5 ? `rgba(0,0,0,${rnd() * dark})` : `rgba(255,255,255,${rnd() * light})`;
    g.fillRect(x + rnd() * w, y + rnd() * h, size * (0.5 + rnd()), size * (0.5 + rnd()));
  }
}

/** Rain streaks and dust: darker near the ground, a few drips under windows. */
function grime(g, rnd, x, y, w, h, plinth) {
  const gr = g.createLinearGradient(0, y + h * 0.55, 0, y + h);
  gr.addColorStop(0, 'rgba(70,50,30,0)');
  gr.addColorStop(1, 'rgba(70,50,30,0.28)');
  g.fillStyle = gr;
  g.fillRect(x, y, w, h);
  for (let i = 0; i < 6; i++) {
    const sx = x + rnd() * w, sw = 3 + rnd() * 10, sh = h * (0.15 + rnd() * 0.35);
    const s = g.createLinearGradient(0, y, 0, y + sh);
    s.addColorStop(0, 'rgba(40,40,40,0.13)'); s.addColorStop(1, 'rgba(40,40,40,0)');
    g.fillStyle = s;
    g.fillRect(sx, y, sw, sh);
  }
  if (plinth) {
    g.fillStyle = 'rgba(60,55,50,0.55)';
    g.fillRect(x, y + h - 18, w, 18);
    g.fillStyle = 'rgba(255,255,255,0.15)';
    g.fillRect(x, y + h - 19, w, 2);
  }
}

function plaster(g, rnd, x, y, base = '#f1ede4') {
  g.fillStyle = base;
  g.fillRect(x, y, T, T);
  speckle(g, rnd, x, y, T, T, 900, 0.07, 0.1, 2);
  for (let i = 0; i < 14; i++) { // patchy repaint
    g.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${0.03 + rnd() * 0.04})`;
    g.beginPath(); g.ellipse(x + rnd() * T, y + rnd() * T, 10 + rnd() * 40, 8 + rnd() * 30, rnd() * 3, 0, 7); g.fill();
  }
}

function brick(g, rnd, x, y) {
  g.fillStyle = '#b9937a'; // mortar
  g.fillRect(x, y, T, T);
  const rows = 26, bh = T / rows, bw = bh * 2.6;
  for (let r = 0; r < rows; r++) {
    const off = r % 2 ? bw / 2 : 0;
    for (let cx = -bw; cx < T + bw; cx += bw) {
      const k = rnd();
      const R = 150 + k * 40 - (rnd() < 0.08 ? 40 : 0), G = 70 + k * 22, B = 48 + k * 14;
      g.fillStyle = `rgb(${R | 0},${G | 0},${B | 0})`;
      const bx = x + cx + off + 1, by = y + r * bh + 1;
      const l = Math.max(bx, x), rgt = Math.min(bx + bw - 2, x + T);
      if (rgt > l) g.fillRect(l, by, rgt - l, bh - 2);
    }
  }
  speckle(g, rnd, x, y, T, T, 700, 0.18, 0.06, 1.5);
}

function windowFrame(g, rnd, x, y, w, h, kind, frame = '#d9d4c8') {
  // sunshade (chajja) shadow above, frame, sill below
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.fillRect(x - 10, y - 16, w + 20, 10);
  g.fillStyle = frame;
  g.fillRect(x - 12, y - 22, w + 24, 8);
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.fillRect(x - 6, y - 6, w + 12, h + 12);
  if (kind === 'grill') {
    g.fillStyle = '#26303a';
    g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(140,170,190,0.25)';
    g.fillRect(x + 3, y + 3, w / 2 - 4, h - 6);
    g.fillStyle = '#4e5a63';
    for (let i = 1; i < 6; i++) g.fillRect(x + (w * i) / 6 - 1.5, y, 3, h);
    g.fillRect(x, y + h / 2 - 1.5, w, 3);
  } else {
    const col = kind === 'blue' ? '#3a74b4' : kind === 'green' ? '#3f8a5a' : '#7a5232';
    for (const s of [0, 1]) {
      const sx = x + (s * w) / 2;
      g.fillStyle = col;
      g.fillRect(sx + 1, y, w / 2 - 2, h);
      g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 2;
      g.strokeRect(sx + 6, y + 6, w / 2 - 12, h / 2 - 9);
      g.strokeRect(sx + 6, y + h / 2 + 3, w / 2 - 12, h / 2 - 9);
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.fillRect(sx + 2, y, 3, h);
    }
  }
  g.fillStyle = frame;
  g.fillRect(x - 8, y + h + 2, w + 16, 7);
  g.fillStyle = 'rgba(0,0,0,0.2)';
  g.fillRect(x - 8, y + h + 9, w + 16, 4);
}

function door(g, rnd, x, y, w, h, col) {
  g.fillStyle = 'rgba(0,0,0,0.4)';
  g.fillRect(x - 7, y - 7, w + 14, h + 7);
  g.fillStyle = col;
  g.fillRect(x, y, w, h);
  g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); g.stroke();
  g.lineWidth = 2;
  for (const s of [0, 1]) for (const k of [0, 1, 2]) g.strokeRect(x + s * w / 2 + 7, y + 8 + k * (h - 16) / 3, w / 2 - 14, (h - 16) / 3 - 8);
  g.fillStyle = '#c9b25a';
  g.fillRect(x + w / 2 - 8, y + h * 0.52, 4, 8);
  g.fillRect(x + w / 2 + 4, y + h * 0.52, 4, 8);
  speckle(g, rnd, x, y, w, h, 120, 0.15, 0.05, 2);
  g.fillStyle = '#9a958c'; // step
  g.fillRect(x - 16, y + h - 2, w + 32, 12);
}

function parapetTile(g, rnd, x, y, brickish) {
  if (brickish) brick(g, rnd, x, y); else plaster(g, rnd, x, y);
  g.fillStyle = brickish ? '#a48a74' : '#e9e5dc';
  g.fillRect(x, y, T, 34);
  g.fillStyle = 'rgba(0,0,0,0.3)';
  g.fillRect(x, y + 34, T, 8);
  grime(g, rnd, x, y + 40, T, T - 40, false);
}

function khaprail(g, rnd, x, y) {
  g.fillStyle = '#5a2c1c';
  g.fillRect(x, y, T, T);
  const rows = 12, cols = 16, rh = T / rows, cw = T / cols;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols + 1; c++) {
    const cx = x + c * cw + (r % 2 ? cw / 2 : 0) - cw / 2, cy = y + r * rh;
    const k = rnd();
    const gr = g.createLinearGradient(cx, 0, cx + cw, 0);
    const base = [150 + k * 40, 72 + k * 20, 48 + k * 12];
    const moss = rnd() < 0.1;
    if (moss) { base[0] -= 50; base[1] -= 10; base[2] -= 20; }
    gr.addColorStop(0, `rgb(${base[0] * 0.55 | 0},${base[1] * 0.55 | 0},${base[2] * 0.55 | 0})`);
    gr.addColorStop(0.45, `rgb(${base[0] | 0},${base[1] | 0},${base[2] | 0})`);
    gr.addColorStop(1, `rgb(${base[0] * 0.6 | 0},${base[1] * 0.6 | 0},${base[2] * 0.6 | 0})`);
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(cx + 1, cy); g.lineTo(cx + cw - 1, cy); g.lineTo(cx + cw - 2, cy + rh + 2);
    g.quadraticCurveTo(cx + cw / 2, cy + rh + 7, cx + 2, cy + rh + 2); g.closePath(); g.fill();
  }
  speckle(g, rnd, x, y, T, T, 500, 0.25, 0.05, 2);
}

function thatch(g, rnd, x, y) {
  g.fillStyle = '#9c7f42';
  g.fillRect(x, y, T, T);
  for (let i = 0; i < 1600; i++) {
    const sx = x + rnd() * T, sy = y + rnd() * T, k = rnd();
    g.strokeStyle = `rgba(${200 + k * 40 | 0},${165 + k * 30 | 0},${90 + k * 30 | 0},${0.4 + rnd() * 0.4})`;
    g.lineWidth = 1 + rnd();
    g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + (rnd() - 0.5) * 6, sy + 12 + rnd() * 20); g.stroke();
  }
  for (let r = 1; r < 6; r++) { g.fillStyle = 'rgba(40,25,10,0.3)'; g.fillRect(x, y + (r * T) / 6, T, 3); }
}

let atlas;
export function houseAtlas(ren) {
  if (atlas) return atlas;
  const rnd = makeRand(77);
  const [c, g] = canvas(T * COLS, T * ROWS);
  const at = (i) => [(i % COLS) * T, Math.floor(i / COLS) * T];
  const win = (i, brickish, kind) => {
    const [x, y] = at(i);
    if (brickish) brick(g, rnd, x, y); else plaster(g, rnd, x, y);
    grime(g, rnd, x, y, T, T, !brickish);
    windowFrame(g, rnd, x + 78, y + 70, 100, 100, kind, brickish ? '#b8a48f' : '#e6e1d6');
  };
  win(TILE.PL_WIN, false, 'grill');
  win(TILE.PL_WIN2, false, 'blue');
  win(TILE.BR_WIN, true, 'wood');
  win(TILE.BR_WIN2, true, 'grill');
  { const [x, y] = at(TILE.PL_UPPER); plaster(g, rnd, x, y); grime(g, rnd, x, y, T, T, false); windowFrame(g, rnd, x + 70, y + 64, 116, 110, 'green', '#e6e1d6'); }
  { const [x, y] = at(TILE.PL_DOOR); plaster(g, rnd, x, y); grime(g, rnd, x, y, T, T, true); door(g, rnd, x + 72, y + 52, 112, T - 60, '#2f6f9e'); }
  { const [x, y] = at(TILE.BR_DOOR); brick(g, rnd, x, y); grime(g, rnd, x, y, T, T, false); door(g, rnd, x + 74, y + 56, 108, T - 64, '#6b4426'); }
  { const [x, y] = at(TILE.PL_PLAIN); plaster(g, rnd, x, y); grime(g, rnd, x, y, T, T, true); }
  { const [x, y] = at(TILE.BR_PLAIN); brick(g, rnd, x, y); grime(g, rnd, x, y, T, T, false); }
  { const [x, y] = at(TILE.PL_PARA); parapetTile(g, rnd, x, y, false); }
  { const [x, y] = at(TILE.BR_PARA); parapetTile(g, rnd, x, y, true); }
  { const [x, y] = at(TILE.WHITE); plaster(g, rnd, x, y, '#f4f2ec'); }
  { // flat concrete roof: stains and cracks
    const [x, y] = at(TILE.ROOF); plaster(g, rnd, x, y, '#e8e6e0');
    speckle(g, rnd, x, y, T, T, 1500, 0.16, 0.05, 3);
    g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) { g.beginPath(); let px = x + rnd() * T, py = y + rnd() * T; g.moveTo(px, py); for (let k = 0; k < 5; k++) { px += (rnd() - 0.5) * 40; py += (rnd() - 0.5) * 40; g.lineTo(px, py); } g.stroke(); }
  }
  { const [x, y] = at(TILE.KHAPRAIL); khaprail(g, rnd, x, y); }
  { const [x, y] = at(TILE.THATCH); thatch(g, rnd, x, y); }
  { const [x, y] = at(TILE.MUD); plaster(g, rnd, x, y, '#e3d2b4'); speckle(g, rnd, x, y, T, T, 1400, 0.2, 0.08, 3); grime(g, rnd, x, y, T, T, false); }

  atlas = new THREE.CanvasTexture(c);
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = ren.capabilities.getMaxAnisotropy();
  return atlas;
}

/** A small tiling texture: base colour plus noise; extra(g, rnd, size) paints details on top. */
export function tiling(ren, size, base, noise, extra) {
  const rnd = makeRand(size + base.length * 7);
  const [c, g] = canvas(size, size);
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);
  speckle(g, rnd, 0, 0, size, size, noise, 0.18, 0.1, 2);
  if (extra) extra(g, rnd, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = ren.capabilities.getMaxAnisotropy();
  return t;
}

/** Road surfaces. u runs across the road (0..1), v along it (repeats). */
export function roadTextures(ren) {
  const edgeDust = (col) => (g, rnd, s) => {
    for (const side of [0, 1]) {
      const gr = g.createLinearGradient(side ? s : 0, 0, side ? s * 0.82 : s * 0.18, 0);
      gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(side ? s * 0.8 : 0, 0, s * 0.2, s);
    }
  };
  return {
    asphalt: tiling(ren, 256, '#55575b', 5000, (g, rnd, s) => {
      for (let i = 0; i < 10; i++) { g.fillStyle = `rgba(0,0,0,${0.03 + rnd() * 0.04})`; g.beginPath(); g.ellipse(rnd() * s, rnd() * s, 8 + rnd() * 18, 5 + rnd() * 12, rnd() * 3, 0, 7); g.fill(); }
      g.fillStyle = 'rgba(0,0,0,0.07)'; // tyre tracks
      g.fillRect(s * 0.27, 0, s * 0.08, s); g.fillRect(s * 0.65, 0, s * 0.08, s);
      edgeDust('rgba(150,125,90,0.8)')(g, rnd, s);
    }),
    worn: tiling(ren, 256, '#76736c', 5000, (g, rnd, s) => {
      for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(150,120,80,${0.25 + rnd() * 0.3})`; g.beginPath(); g.ellipse(rnd() * s, rnd() * s, 8 + rnd() * 34, 6 + rnd() * 24, rnd() * 3, 0, 7); g.fill(); }
      edgeDust('rgba(160,130,92,1)')(g, rnd, s);
    }),
    concrete: tiling(ren, 256, '#b9b4aa', 3500, (g, rnd, s) => {
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.fillRect(0, 0, s, 3); // joint every tile (3 m)
      g.fillRect(s / 2 - 1, 0, 2, s);
      for (let i = 0; i < 8; i++) { g.fillStyle = `rgba(120,95,60,${0.15 + rnd() * 0.2})`; g.beginPath(); g.ellipse(rnd() * s, rnd() * s, 10 + rnd() * 30, 6 + rnd() * 20, rnd() * 3, 0, 7); g.fill(); }
      edgeDust('rgba(158,128,90,1)')(g, rnd, s);
    }),
    dirt: tiling(ren, 256, '#a98d68', 6000, (g, rnd, s) => {
      g.fillStyle = 'rgba(80,60,40,0.18)';
      g.fillRect(s * 0.25, 0, s * 0.12, s); g.fillRect(s * 0.63, 0, s * 0.12, s);
      for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(110,150,60,${0.2 + rnd() * 0.3})`; g.fillRect(s * 0.44 + rnd() * s * 0.12, rnd() * s, 2 + rnd() * 4, 2 + rnd() * 4); }
    }),
    water: tiling(ren, 256, '#3f7d93', 1500, (g, rnd, s) => {
      for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(255,255,255,${0.05 + rnd() * 0.1})`; g.lineWidth = 2; const y = rnd() * s, x = rnd() * s; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 10, y - 4, x + 26, y); g.stroke(); }
    }),
    ballast: tiling(ren, 256, '#8a847c', 9000, (g, rnd, s) => {
      g.fillStyle = '#5b4636';
      for (let y = 0; y < s; y += 32) g.fillRect(s * 0.15, y, s * 0.7, 12); // sleepers
    }),
  };
}

/** Fine grain for the ground, sampled by world position (see ground.js). */
export function groundDetail(ren) {
  return tiling(ren, 256, '#808080', 9000, (g, rnd, s) => {
    for (let i = 0; i < 2500; i++) {
      g.strokeStyle = `rgba(${rnd() < 0.5 ? '40,60,20' : '200,210,150'},${0.15 + rnd() * 0.25})`;
      g.lineWidth = 1;
      const x = rnd() * s, y = rnd() * s;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 3, y - 3 - rnd() * 5); g.stroke();
    }
  });
}
