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
  holdButton('tl', 'left');
  holdButton('tr', 'right');
  holdButton('tg', 'up');
  holdButton('tb', 'down');
  holdButton('th', 'honk');

  return {
    read() {
      return {
        up: !!(key.KeyW || key.ArrowUp || touch.up),
        down: !!(key.KeyS || key.ArrowDown || touch.down),
        steer: (key.KeyA || key.ArrowLeft || touch.left ? 1 : 0) - (key.KeyD || key.ArrowRight || touch.right ? 1 : 0),
        boost: !!(key.ShiftLeft || key.ShiftRight),
        honk: !!(key.KeyH || touch.honk),
      };
    },
    onPress(code, fn) { handlers[code] = fn; },
  };
}

export const NO_INPUT = Object.freeze({ up: false, down: false, steer: 0, boost: false, honk: false });
