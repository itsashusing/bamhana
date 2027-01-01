import { HALF, MAP_COLOR } from '../config.js';
import { toPx } from '../world/ground.js';

/** Corner map: roads and houses drawn once, then a window of it around the player each frame. */
export class Minimap {
  constructor(canvas, world) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.big = false;
    this.base = document.createElement('canvas');
    this.base.width = this.base.height = 1024;
    const o = this.base.getContext('2d');
    o.fillStyle = '#7ea24a';
    o.fillRect(0, 0, 1024, 1024);
    o.lineCap = 'round';
    for (const w of world.ways) {
      o.strokeStyle = MAP_COLOR[w.k] || '#efe2c4';
      o.lineWidth = w.k === 'water' ? 3 : w.k === 'h_primary' || w.k === 'h_secondary' ? 2.6 : 1.6;
      o.setLineDash(w.k === 'rail' ? [4, 3] : []);
      o.beginPath();
      w.p.forEach((p, i) => o[i ? 'lineTo' : 'moveTo'](toPx(p[0]), toPx(p[1])));
      o.stroke();
    }
    o.setLineDash([]);
    o.fillStyle = '#c95a3f';
    for (const h of world.houses.list) {
      o.beginPath();
      h.p.forEach((q, i) => o[i ? 'lineTo' : 'moveTo'](toPx(q[0]), toPx(q[1])));
      o.fill();
    }
  }

  toggleBig() { this.big = !this.big; return this.big; }

  draw(body, places, found, parkedBike, race) {
    const c = this.ctx, W = this.canvas.width, span = this.big ? 2 * HALF : 700;
    const sw = (span / (2 * HALF)) * 1024;
    c.save();
    c.beginPath(); c.arc(W / 2, W / 2, W / 2, 0, 7); c.clip(); // round map
    c.fillStyle = '#6d8b3c';
    c.fillRect(0, 0, W, W);
    c.drawImage(this.base, toPx(body.x - span / 2), toPx(body.z - span / 2), sw, sw, 0, 0, W, W);
    const k = W / span, P = (x, z) => [(x - body.x) * k + W / 2, (z - body.z) * k + W / 2];
    // keep far dots on the round edge
    const edge = (a, b) => { const dx = a - W / 2, dy = b - W / 2, d = Math.hypot(dx, dy), m = W / 2 - 10; return d > m ? [W / 2 + (dx / d) * m, W / 2 + (dy / d) * m] : [a, b]; };

    if (race) {
      c.strokeStyle = 'rgba(255, 153, 51, .9)'; c.lineWidth = this.big ? 3 : 5; c.lineJoin = 'round';
      c.beginPath();
      race.route.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](...P(q[0], q[1])));
      c.stroke();
      const t = race.target;
      if (t) {
        const [a, b] = edge(...P(t.x, t.z));
        c.fillStyle = '#c0262d'; c.strokeStyle = '#fff'; c.lineWidth = 3;
        c.beginPath(); c.arc(a, b, 9, 0, 7); c.fill(); c.stroke();
      }
    }
    for (const p of places) {
      if (found.includes(p.name)) continue;
      const [a, b] = P(p.x, p.z);
      c.fillStyle = '#ffd23f';
      c.beginPath(); c.arc(...edge(a, b), 7, 0, 7); c.fill();
    }
    if (parkedBike) {
      const [a, b] = P(parkedBike.x, parkedBike.z);
      c.fillStyle = '#c0262d'; c.strokeStyle = '#fff'; c.lineWidth = 2;
      c.beginPath(); c.arc(...edge(a, b), 8, 0, 7); c.fill(); c.stroke();
    }
    c.save();
    c.translate(W / 2, W / 2);
    c.rotate(-body.h);
    c.fillStyle = '#fff'; c.strokeStyle = '#1d2e1a'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(0, -14); c.lineTo(9, 10); c.lineTo(0, 5); c.lineTo(-9, 10); c.closePath();
    c.stroke(); c.fill();
    c.restore();
    c.restore();
  }
}
