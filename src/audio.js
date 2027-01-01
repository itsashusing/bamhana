/**
 * Sounds, all made with Web Audio (no files): the bike's engine, its horn and the thud of a crash.
 * Browsers start sound only after a click or a key press, so nothing plays before the first one.
 */

// gears of a 100 cc bike: [from, to] in m/s. The engine note climbs through each and drops at a shift.
const GEARS = [[0, 5], [5, 10], [10, 16], [16, 23], [23, 31]];

export function createAudio() {
  let ctx = null, master = null, eng = null, horn = null;

  function start() {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; return; }
    master = ctx.createGain();
    master.gain.value = 0.8;
    master.connect(ctx.destination);

    // engine: a single-cylinder thump (a pulse rich in low harmonics) and a rougher buzz an octave up,
    // through a low-pass that opens with the throttle
    const real = new Float32Array(16), imag = new Float32Array(16);
    for (let k = 1; k < 16; k++) imag[k] = (k % 2 ? 1 : 0.6) / Math.pow(k, 1.1);
    const thump = ctx.createOscillator();
    thump.setPeriodicWave(ctx.createPeriodicWave(real, imag));
    const buzz = ctx.createOscillator();
    buzz.type = 'sawtooth';
    const buzzG = ctx.createGain();
    buzzG.gain.value = 0.18;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.Q.value = 1.5;
    const g = ctx.createGain();
    g.gain.value = 0;
    thump.connect(lp); buzz.connect(buzzG).connect(lp);
    lp.connect(g).connect(master);
    thump.start(); buzz.start();
    eng = { thump, buzz, lp, g, f: 14 };

    // horn: two notes a third apart, a bit nasal, like a small bike horn
    const hg = ctx.createGain();
    hg.gain.value = 0;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.8;
    for (const f of [415, 520]) {
      const o = ctx.createOscillator();
      o.type = 'square'; o.frequency.value = f;
      o.connect(bp);
      o.start();
    }
    bp.connect(hg).connect(master);
    horn = hg;
  }
  const unlock = () => {
    if (!ctx) start();
    if (ctx && ctx.state === 'suspended') ctx.resume();
  };
  addEventListener('pointerdown', unlock);
  addEventListener('keydown', unlock);

  /** A low thump and a short scrape of noise. */
  function thud() {
    if (!ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.25);
    g.gain.setValueAtTime(0.9, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + 0.4);
    const n = Math.floor(ctx.sampleRate * 0.5), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g2 = ctx.createGain();
    src.buffer = buf;
    f.type = 'lowpass'; f.frequency.value = 1200;
    g2.gain.value = 0.35;
    src.connect(f).connect(g2).connect(master);
    src.start(t + 0.02);
  }

  return {
    crash: thud,
    /**
     * Every frame. on: the engine runs (you are on the bike); v: speed in m/s; throttle: accelerating;
     * honk: the horn is held; quiet: the game is paused.
     */
    update(dt, { on, v, throttle, honk, quiet }) {
      if (!ctx) return;
      const t = ctx.currentTime;
      master.gain.setTargetAtTime(quiet ? 0 : 0.8, t, 0.1);
      horn.gain.setTargetAtTime(honk && !quiet ? 0.22 : 0, t, 0.015);
      const s = Math.abs(v);
      let gi = GEARS.findIndex(([, hi]) => s < hi);
      if (gi < 0) gi = GEARS.length - 1;
      const [lo, hi] = GEARS[gi], frac = Math.min(1, (s - lo) / (hi - lo));
      // firing rate: ~14 Hz at idle (the putt-putt), up to ~75 Hz at the top of a gear
      const want = on ? (s < 0.5 ? 14 + (throttle ? 10 : 0) : 24 + frac * 46 + gi * 3 + (throttle ? 4 : 0)) : 14;
      eng.f += (want - eng.f) * Math.min(1, dt * 7);
      eng.thump.frequency.setTargetAtTime(eng.f, t, 0.03);
      eng.buzz.frequency.setTargetAtTime(eng.f * 2.01, t, 0.03);
      eng.lp.frequency.setTargetAtTime(on ? (throttle ? 900 : 450) + eng.f * 8 : 300, t, 0.05);
      eng.g.gain.setTargetAtTime(on ? (throttle ? 0.34 : 0.24) : 0, t, on ? 0.08 : 0.25);
    },
  };
}
