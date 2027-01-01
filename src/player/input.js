/**
 * Keyboard + on-screen touch buttons, read as one state:
 * {up, down, steer (-1..1, +1 = left), boost, honk}. Single presses (E, M) go to onPress handlers.
 */
export function createInput() {
  const key = {}, touch = {}, handlers = {};

  addEventListener('keydown', (e) => {
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    if (!e.repeat && handlers[e.code]) handlers[e.code]();
    key[e.code] = true;
  });
  addEventListener('keyup', (e) => { key[e.code] = false; });
  addEventListener('blur', () => { for (const k in key) key[k] = false; });

  function holdButton(id, name) {
    const b = document.getElementById(id);
    if (!b) return;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); touch[name] = true; b.setPointerCapture(e.pointerId); });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => { touch[name] = false; });
  }
  holdButton('th', 'honk');

  // touch joystick (user 2027-01-01 found separate Gas / Brake / arrow buttons confusing):
  // push up = go, down = brake / back, sideways = turn, as far as you push
  const joy = { x: 0, y: 0, on: false };
  const pad = document.getElementById('joy'), knob = document.getElementById('knob');
  if (pad) {
    const move = (e) => {
      const r = pad.getBoundingClientRect(), R = r.width / 2;
      let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R;
      const l = Math.hypot(x, y);
      if (l > 1) { x /= l; y /= l; }
      joy.x = x; joy.y = y;
      knob.style.transform = `translate(${x * R * 0.6}px, ${y * R * 0.6}px)`;
    };
    pad.addEventListener('pointerdown', (e) => { e.preventDefault(); joy.on = true; pad.setPointerCapture(e.pointerId); move(e); });
    pad.addEventListener('pointermove', (e) => { if (joy.on) move(e); });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(ev, () => {
      joy.on = false; joy.x = joy.y = 0; knob.style.transform = '';
    });
  }
  const joySteer = () => (Math.abs(joy.x) < 0.15 ? 0 : -Math.sign(joy.x) * Math.min(1, (Math.abs(joy.x) - 0.15) / 0.6));


  return {
    read() {
      return {
        up: !!(key.KeyW || key.ArrowUp || joy.y < -0.3),
        down: !!(key.KeyS || key.ArrowDown || joy.y > 0.4),
        steer: Math.max(-1, Math.min(1, (key.KeyA || key.ArrowLeft ? 1 : 0) - (key.KeyD || key.ArrowRight ? 1 : 0) + joySteer())),
        boost: !!(key.ShiftLeft || key.ShiftRight),
        honk: !!(key.KeyH || touch.honk),
      };
    },
    onPress(code, fn) { handlers[code] = fn; },
  };
}

export const NO_INPUT = Object.freeze({ up: false, down: false, steer: 0, boost: false, honk: false });
