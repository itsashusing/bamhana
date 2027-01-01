import * as THREE from 'three';
import { TIME_OF_DAY } from '../config.js';

export function createRenderer(canvas) {
  // "shot" in the URL hash keeps the frame readable for headless screenshots.
  const ren = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: location.hash.includes('shot') });
  ren.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  ren.shadowMap.enabled = true;
  ren.shadowMap.type = THREE.PCFSoftShadowMap;
  ren.toneMapping = THREE.ACESFilmicToneMapping;
  ren.toneMappingExposure = 1.05;
  return ren;
}

/** Sky dome: deep blue above, hazy near the horizon, a soft glow around the sun. */
function makeSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, glow: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0.5, 0.6, 0.3).normalize() } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z = gl_Position.w; }',
    fragmentShader: `uniform vec3 top, horizon, glow, sunDir; varying vec3 vDir;
      void main(){ vec3 d = normalize(vDir); float h = clamp(d.y, 0., 1.);
        vec3 c = mix(horizon, top, pow(h, 0.55));
        float s = max(dot(d, sunDir), 0.);
        c += glow * (pow(s, 8.) * 0.3 + pow(s, 900.) * 2.0);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), mat);
  sky.scale.setScalar(2500);
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  return sky;
}

/** Scene with sky, fog and lights. The sun follows the player so shadows stay sharp near them. */
export function createScene() {
  const scene = new THREE.Scene();
  const hemi = new THREE.HemisphereLight(0xdff1ff, 0x7a7a4a, 1);
  const sun = new THREE.DirectionalLight(0xfff3d6, 1);
  sun.castShadow = true;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 1, far: 400 });
  const sky = makeSky();
  scene.add(hemi, sun, sun.target, sky);
  scene.fog = new THREE.Fog(0xcfe3ee, 160, 1300);

  let tod = TIME_OF_DAY.day;
  const sunOff = new THREE.Vector3();
  function setEvening(eve) {
    tod = eve ? TIME_OF_DAY.eve : TIME_OF_DAY.day;
    scene.background = new THREE.Color(tod.horizon);
    scene.fog.color.setHex(tod.horizon);
    const u = sky.material.uniforms;
    u.top.value.setHex(tod.sky);
    u.horizon.value.setHex(tod.horizon);
    u.glow.value.setHex(tod.sun);
    sun.color.setHex(tod.sun);
    sun.intensity = tod.sunI;
    hemi.color.setHex(tod.hemi);
    hemi.groundColor.setHex(tod.ground);
    hemi.intensity = tod.hemiI;
    sunOff.set(70, tod.sunY, 40);
    u.sunDir.value.copy(sunOff).normalize();
  }
  function followSun(x, z, cam) {
    sun.position.set(x + sunOff.x, sunOff.y, z + sunOff.z);
    sun.target.position.set(x, 0, z);
    sun.target.updateMatrixWorld();
    if (cam) sky.position.copy(cam.position);
  }
  setEvening(false);
  return { scene, setEvening, followSun };
}
