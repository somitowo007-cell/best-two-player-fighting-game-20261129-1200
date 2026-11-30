// random.js — tiny seeded RNG (mulberry32) so CPU behaviour and screenshot
// staging are reproducible from a ?seed= value. No Math.random anywhere:
// the same seed always plays the same match.

export function createRng(seed) {
  let state = (Number(seed) >>> 0) || 1;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    range(min, max) {
      return min + next() * (max - min);
    },
    int(min, max) {
      return Math.floor(min + next() * (max - min + 1));
    },
    chance(p) {
      return next() < p;
    },
    pick(list) {
      return list[Math.floor(next() * list.length) % list.length];
    },
    get state() {
      return state;
    },
  };
}

export function seedFromQuery(search) {
  try {
    const params = new URLSearchParams(search || '');
    const raw = params.get('seed');
    const n = raw === null ? NaN : Number(raw);
    return Number.isFinite(n) ? n >>> 0 : 1;
  } catch {
    return 1;
  }
}
