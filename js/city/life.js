// What pedestrians do with the things in the street, and who is out at which hour. Pure numbers.
const PI = Math.PI;
/**
 * clips: movements to choose from, in place of clip.
 * act: what it is called. clip: which pose. secs: how long, from and to. seats: where one stands or sits, in the thing's own axes
 * ([to its right, in front of it, which way one faces: 0 is towards the thing, PI is away from it]). high: how far up from the ground.
 */
export const SPOTS = {
  bench: {
    act: 'rest',
    clip: 'sit',
    clips: ['sit', 'sitlook'],
    secs: [9, 26],
    seats: [
      [-0.42, -0.06, PI],
      [0.42, -0.06, PI],
    ],
    high: -0.02,
  },
  table: {
    act: 'coffee',
    clip: 'sit',
    clips: ['sit', 'sitlook'],
    secs: [12, 30],
    seats: [
      [0.8, 0, 'in'],
      [-0.8, 0, 'in'],
    ],
    high: -0.02,
  },
  shelter: {
    act: 'bus',
    clip: 'idle',
    clips: ['wait', 'text', 'look'],
    secs: [10, 28],
    seats: [
      [-1, 0.4, PI],
      [0.1, 0.5, PI],
      [1, 0.45, PI],
    ],
  },
  stall: {
    act: 'shop',
    clip: 'idle',
    clips: ['look', 'talk', 'wait'],
    secs: [5, 12],
    seats: [
      [-0.6, 1.05, 0],
      [0.6, 1.05, 0],
    ],
  },
  cart: { act: 'shop', clip: 'idle', clips: ['look', 'drink'], secs: [5, 12], seats: [[0, 1, 0]] },
  kiosk: {
    act: 'read',
    clip: 'idle',
    clips: ['news', 'look'],
    secs: [5, 14],
    seats: [
      [-0.35, 1.15, 0],
      [0.5, 1.15, 0],
    ],
  },
  booth: { act: 'phone', clip: 'call', secs: [8, 22], seats: [[0, 0.1, 0]] },
  mail: { act: 'post', clip: 'fist', secs: [1.6, 3], seats: [[0, 0.75, 0]] },
  papers: { act: 'read', clip: 'idle', clips: ['news'], secs: [4, 9], seats: [[0, 0.75, 0]] },
  board: { act: 'read', clip: 'idle', clips: ['look', 'photo'], secs: [3, 8], seats: [[0, 0.9, 0]] },
  bin: { act: 'throw', clip: 'fist', secs: [1, 2], seats: [[0, 0.75, 0]] },
  bike: { act: 'bike', clip: 'idle', clips: ['work'], secs: [4, 9], seats: [[0.6, 0, 'in']] },
};
/** Where a seat of a thing is on the street, and which way one faces there. */
export function seatOf(prop, n) {
  const S = SPOTS[prop.kind],
    [a, b, turn] = S.seats[n],
    c = Math.cos(prop.yaw),
    s = Math.sin(prop.yaw),
    x = prop.x + a * c + b * s,
    y = prop.s - a * s + b * c;
  return { x, s: y, yaw: turn === 'in' ? Math.atan2(prop.x - x, prop.s - y) : prop.yaw + PI + turn };
}
/** All things of a city that somebody can do something with, found by where they are. */
export class Things {
  constructor(props) {
    this.map = new Map();
    for (const p of props)
      if (SPOTS[p.kind]) {
        const k = `${Math.floor(p.x / 10)},${Math.floor(p.s / 10)}`;
        (this.map.get(k) || this.map.set(k, []).get(k)).push(p);
      }
    this.taken = new Set();
  }
  /** A free seat within `r` metres, or null. */
  near(x, s, r, R) {
    const out = [],
      a = Math.floor(x / 10),
      b = Math.floor(s / 10);
    for (let i = a - 1; i <= a + 1; i++)
      for (let j = b - 1; j <= b + 1; j++)
        for (const p of this.map.get(`${i},${j}`) || [])
          if (!p.fly && Math.hypot(p.x - x, p.s - s) < r)
            for (let n = 0; n < SPOTS[p.kind].seats.length; n++) if (!this.taken.has(p) || !p.sat?.[n]) out.push([p, n]);
    return out.length ? out[Math.floor(R() * out.length)] : null;
  }
  /** Everybody has got up. */
  empty() {
    for (const p of this.taken) p.sat = null;
    this.taken.clear();
  }
  take(p, n) {
    (p.sat || (p.sat = []))[n] = true;
    this.taken.add(p);
  }
  free(p, n) {
    if (p.sat) {
      p.sat[n] = false;
      if (!p.sat.some(Boolean)) this.taken.delete(p);
    }
  }
}
/** How many of the usual pedestrians are out, and how many of those carry an umbrella. All from 0 to 1, wind from 0 to about 3. */
export function outNow({ night = 0, rain = 0, snow = 0, wind = 0 }) {
  const storm = Math.min(1, Math.max(0, wind - 1.2));
  return {
    share: Math.max(0.2, (1 - 0.32 * night) * (1 - 0.3 * rain) * (1 - 0.2 * snow) * (1 - 0.6 * storm)),
    umbrellas: rain > 0.15 ? 0.72 * (1 - storm) : 0,
    jog: 1 + rain * 0.5,
  };
}
