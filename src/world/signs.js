import * as THREE from 'three';

export const DEVANAGARI = '"Nirmala UI","Noto Sans Devanagari","Mangal","Kohinoor Devanagari",sans-serif';

/**
 * A painted board: a box whose front face carries text drawn on a canvas.
 * lines: [{text, size (0..1 of board height), color}]
 */
export function makeBoard({ w, h, depth = 0.12, bg = '#e2553a', border = '#ffd23f', lines, back = 0x6b6b66 }) {
  const PX = 128;
  const cv = document.createElement('canvas');
  cv.width = Math.round(w * PX);
  cv.height = Math.round(h * PX);
  const g = cv.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, cv.width, cv.height);
  if (border) { g.strokeStyle = border; g.lineWidth = PX * 0.08; g.strokeRect(PX * 0.06, PX * 0.06, cv.width - PX * 0.12, cv.height - PX * 0.12); }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const total = lines.reduce((s, l) => s + l.size, 0);
  let y = (cv.height * (1 - total)) / 2;
  for (const l of lines) {
    const fs = l.size * cv.height * 0.82;
    g.font = `700 ${fs}px ${DEVANAGARI}`;
    g.fillStyle = l.color || '#fff';
    const maxW = cv.width - PX * 0.4;
    const m = g.measureText(l.text).width;
    g.save();
    g.translate(cv.width / 2, y + (l.size * cv.height) / 2);
    if (m > maxW) g.scale(maxW / m, 1);
    g.fillText(l.text, 0, 0);
    g.restore();
    y += l.size * cv.height;
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const side = new THREE.MeshLambertMaterial({ color: back });
  const front = new THREE.MeshLambertMaterial({ map: tex });
  // BoxGeometry face order: +x, -x, +y, -y, +z (front), -z
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, depth), [side, side, side, side, front, side]);
  m.castShadow = true;
  return m;
}

/** A wall panel painted with simple shapes (school murals). */
export function makeMural(w, h, seed, caption) {
  const PX = 96;
  const cv = document.createElement('canvas');
  cv.width = Math.round(w * PX);
  cv.height = Math.round(h * PX);
  const g = cv.getContext('2d');
  const BG = ['#f4d23c', '#f1e7c8', '#ffe066'];
  g.fillStyle = BG[seed % BG.length];
  g.fillRect(0, 0, cv.width, cv.height);
  g.strokeStyle = '#2a2a2a';
  g.lineWidth = 6;
  g.strokeRect(0, 0, cv.width, cv.height);
  const kid = (x, col) => {
    g.fillStyle = '#7a4f33'; g.beginPath(); g.arc(x, cv.height * 0.38, cv.height * 0.07, 0, 7); g.fill();
    g.fillStyle = col; g.fillRect(x - cv.height * 0.07, cv.height * 0.46, cv.height * 0.14, cv.height * 0.2);
    g.fillStyle = '#2a3d8f'; g.fillRect(x - cv.height * 0.06, cv.height * 0.66, cv.height * 0.12, cv.height * 0.16);
  };
  kid(cv.width * 0.3, ['#e2553a', '#2f9e44', '#1c7ed6'][seed % 3]);
  kid(cv.width * 0.55, ['#f783ac', '#e8590c', '#7048e8'][seed % 3]);
  g.fillStyle = '#2f9e44';
  for (let i = 0; i < 6; i++) g.fillRect(cv.width * (0.1 + i * 0.15), cv.height * 0.84, 8, -18);
  if (caption) {
    g.font = `700 ${cv.height * 0.13}px ${DEVANAGARI}`;
    g.fillStyle = '#c92a2a';
    g.textAlign = 'center';
    g.fillText(caption, cv.width / 2, cv.height * 0.18, cv.width * 0.9);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshLambertMaterial({ map: tex });
}
