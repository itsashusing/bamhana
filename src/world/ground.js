import * as THREE from 'three';
import { HALF, FIELD } from '../config.js';
import { groundDetail } from './textures.js';

const PX = 2048;
/** World metres → pixel on a 1024 map (the minimap uses this too). */
export const toPx = (v) => ((v + HALF) / (2 * HALF)) * 1024;
const gx = (v) => ((v + HALF) / (2 * HALF)) * PX;

/**
 * Ground: strips of fields with furrow lines, dusty bare earth around every house,
 * and a fine grain texture laid over it by world position so it doesn't look blurry up close.
 */
export function buildGround(scene, ren, houses, rnd) {
  const gc = document.createElement('canvas');
  gc.width = gc.height = PX;
  const g = gc.getContext('2d');
  g.fillStyle = '#6d8b3c';
  g.fillRect(0, 0, PX, PX);
  for (let y = 0; y < PX;) {
    const h = 8 + rnd() * 12;
    for (let x = 0; x < PX;) {
      const w = 6 + rnd() * 16;
      const c = rnd.pick(FIELD);
      g.fillStyle = c;
      g.fillRect(x, y, w - 1, h - 1);
      g.fillStyle = 'rgba(0,0,0,0.08)'; // furrows
      const vert = rnd() < 0.5;
      for (let k = 1; k < (vert ? w : h); k += 2) vert ? g.fillRect(x + k, y, 0.6, h - 1) : g.fillRect(x, y + k, w - 1, 0.6);
      g.fillStyle = 'rgba(120,100,60,0.5)'; // the raised edge (medh) between fields
      g.fillRect(x + w - 1, y, 1, h); g.fillRect(x, y + h - 1, w, 1);
      x += w;
    }
    y += h;
  }
  const m = PX / (2 * HALF);
  for (const h of houses) {
    const r = (h.r + 8) * m, cx = gx(h.x), cz = gx(h.z);
    const gr = g.createRadialGradient(cx, cz, r * 0.3, cx, cz, r);
    gr.addColorStop(0, 'rgba(165,140,100,1)');
    gr.addColorStop(0.75, 'rgba(160,138,98,0.9)');
    gr.addColorStop(1, 'rgba(150,130,90,0)');
    g.fillStyle = gr;
    g.beginPath(); g.arc(cx, cz, r, 0, 7); g.fill();
  }

  const tex = new THREE.CanvasTexture(gc);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = ren.capabilities.getMaxAnisotropy();
  const detail = groundDetail(ren);
  detail.colorSpace = THREE.NoColorSpace; // read as plain numbers in the shader
  const mat = new THREE.MeshLambertMaterial({ map: tex });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.detail = { value: detail };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vWorldXZ;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorldXZ = (modelMatrix * vec4(position, 1.)).xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D detail; varying vec2 vWorldXZ;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        float d1 = texture2D(detail, vWorldXZ * 0.35).r, d2 = texture2D(detail, vWorldXZ * 0.045).r;
        diffuseColor.rgb *= 0.7 + d1 * 0.6 + (d2 - 0.5) * 0.5;`);
  };
  /** Paint a field patch (centre, size along / across, angle) onto the ground. */
  function paintPatch(cx, cz, len, wid, ang, color, rows) {
    g.save();
    g.translate(gx(cx), gx(cz));
    g.rotate(ang);
    const L = len * m, W = wid * m;
    g.fillStyle = color;
    g.fillRect(-L / 2, -W / 2, L, W);
    if (rows) { g.fillStyle = rows; for (let k = -W / 2 + 0.8; k < W / 2; k += 1.4) g.fillRect(-L / 2, k, L, 0.5); }
    g.strokeStyle = 'rgba(125,104,66,0.9)'; // medh
    g.lineWidth = 0.9;
    g.strokeRect(-L / 2, -W / 2, L, W);
    g.restore();
    tex.needsUpdate = true;
  }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2 * HALF, 2 * HALF), mat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  return { paintPatch };
}
