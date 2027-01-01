/** Small seeded random, so the village looks the same on every visit. */
export function makeRand(seed) {
  let s = seed;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  r.pick = (list) => list[Math.floor(r() * list.length)];
  return r;
}
