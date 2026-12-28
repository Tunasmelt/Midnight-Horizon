// The plan of the city, made from the same data as the city itself, so the maps can't disagree with the streets. Pure numbers, and a pen.
import { SIZE, BLOCK, N, half, open, district, BROKEN, RIVER, BANK, RAIL, RAMPS, GAP, WALK, WATER, ground } from './map.js';
import { line, HILLS, LOOKOUT } from './hills.js';
export const EDGE = 260;
/** How much further the maps reach in the west, for the hills. */
export const WEST = 170;
const SHORE = SIZE + half(N) + WALK;
/** What each kind of ground looks like on paper. */
export const INK = {
  land: '#1b2236',
  water: '#1d5270',
  beach: '#94815c',
  yard: '#232a40',
  park: '#2b5a3e',
  path: '#6d6a58',
  plaza: '#5a5148',
  lot: '#4a4552',
  walk: '#333b54',
  house: '#4a5576',
  street: '#a3adc6',
  works: '#33303a',
};

/** Flat pieces, lowest first: { kind, x0, x1, s0, s1 } or, for round paths, { kind, x, s, r, w }. */
export function plan(city) {
  const list = [],
    put = (kind, x0, x1, s0, s1) => list.push({ kind, x0, x1, s0, s1 }),
    W = SIZE + 52;
  put('land', -EDGE, SHORE, -EDGE, SIZE + EDGE);
  put('beach', SHORE, W, -EDGE, SIZE + EDGE);
  put('water', W, SIZE + EDGE, -EDGE, SIZE + EDGE);
  put('water', -EDGE, W, BANK[0], BANK[1]);
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      const d = district(i, j);
      if (d === 'river') continue;
      const box = [i * BLOCK, (i + 1) * BLOCK, j * BLOCK, (j + 1) * BLOCK];
      put('walk', ...box);
      if (d === 'park') put('park', ...box);
      else
        put(
          d === 'plaza' || d === 'lot' ? d : 'yard',
          i * BLOCK + half(i) + WALK,
          (i + 1) * BLOCK - half(i + 1) - WALK,
          j * BLOCK + half(j) + WALK,
          (j + 1) * BLOCK - half(j + 1) - WALK,
        );
    }
  // The park's paths are drawn by the same three measures as on the ground.
  put('path', 697, 703, 109, 291);
  put('path', 609, 791, 197, 203);
  list.push({ kind: 'path', x: 700, s: 200, r: 34, w: 6 });
  for (const h of city.houses) if (!h.y) put('house', h.x - h.w / 2, h.x + h.w / 2, h.s - h.d / 2, h.s + h.d / 2);
  for (let i = 0; i <= N; i++)
    for (let j = 0; j <= N; j++)
      for (const north of [true, false]) {
        const broken = north && i === BROKEN && j === RIVER;
        if (!open(i, j, north) && !broken) continue;
        const w = half(north ? i : j);
        if (north && j === RIVER) {
          const y = w + WALK - 0.4;
          put('walk', i * BLOCK - y, i * BLOCK + y, BANK[0] - 4, BANK[1] + 4);
        }
        if (north) put('street', i * BLOCK - w, i * BLOCK + w, j * BLOCK - half(j), (j + 1) * BLOCK + half(j + 1));
        else put('street', i * BLOCK - half(i), (i + 1) * BLOCK + half(i + 1), j * BLOCK - w, j * BLOCK + w);
        if (broken) put('water', i * BLOCK - w - WALK, i * BLOCK + w + WALK, ...GAP);
      }
  // A junction in the middle of the park has no streets, so it is no junction.
  put('path', 691, 709, 191, 209);
  return list;
}
const holds = (p, x, s) => (p.r ? Math.abs(Math.hypot(x - p.x, s - p.s) - p.r) <= p.w / 2 : x >= p.x0 && x <= p.x1 && s >= p.s0 && s <= p.s1);
/** What the map shows at a spot. */
export function shown(list, x, s) {
  for (let i = list.length - 1; i >= 0; i--) if (holds(list[i], x, s)) return list[i].kind;
  return 'land';
}

/** The hills and their road, drawn over the plan. */
export function inkHills(c, to, k) {
  const { list } = line(),
    [x0, y0] = to(HILLS.x0, HILLS.s1),
    [x1, y1] = to(HILLS.x1, HILLS.s0);
  c.save();
  c.fillStyle = INK.park;
  c.beginPath();
  c.roundRect(x0, y0, x1 - x0, y1 - y0, 40 * k);
  c.fill();
  c.lineJoin = c.lineCap = 'round';
  c.strokeStyle = INK.street;
  c.lineWidth = 12 * k;
  c.beginPath();
  list.forEach((p, i) => i % 3 === 0 && c.lineTo(...to(p.x, p.s)));
  c.lineTo(...to(-4, HILLS.streets[1] * 100));
  c.stroke();
  // The tunnels are dashed.
  c.strokeStyle = INK.house;
  c.lineWidth = 8 * k;
  c.setLineDash([10 * k, 9 * k]);
  for (const n of HILLS.streets) {
    c.beginPath();
    c.moveTo(...to(HILLS.mouth, n * 100));
    c.lineTo(...to(-14, n * 100));
    c.stroke();
  }
  c.setLineDash([]);
  c.fillStyle = INK.path;
  c.beginPath();
  c.arc(...to(LOOKOUT.x, LOOKOUT.s), 14 * k, 0, 7);
  c.fill();
  c.restore();
}
/** Draws the plan. to: city metres to canvas; k: pixels per metre. */
export function ink(c, list, to, k) {
  for (const p of list) {
    c.fillStyle = c.strokeStyle = INK[p.kind];
    if (p.r) {
      const [x, y] = to(p.x, p.s);
      c.lineWidth = p.w * k;
      c.beginPath();
      c.arc(x, y, p.r * k, 0, 7);
      c.stroke();
    } else {
      const [x, y] = to(p.x0, p.s1);
      c.fillRect(x, y, (p.x1 - p.x0) * k, (p.s1 - p.s0) * k);
    }
  }
  {
    const [x, y0] = to(RAIL * BLOCK, -40),
      [, y1] = to(0, SIZE + 40);
    c.strokeStyle = '#d2603f';
    c.lineWidth = Math.max(1.2, 3 * k);
    c.setLineDash([9 * k, 6 * k]);
    c.beginPath();
    c.moveTo(x, y0);
    c.lineTo(x, y1);
    c.stroke();
    c.setLineDash([]);
  }
  for (const r of RAMPS) {
    const [x, y] = to(r.x, r.s);
    c.save();
    c.translate(x, y);
    c.rotate(r.yaw);
    c.fillStyle = '#ffb54a';
    c.beginPath();
    c.moveTo(0, -r.len * 0.7 * k);
    c.lineTo(r.w * 0.7 * k, r.len * 0.55 * k);
    c.lineTo(-r.w * 0.7 * k, r.len * 0.55 * k);
    c.fill();
    c.restore();
  }
}

/** The corner map: how many metres it shows from side to side, and where in the circle the player stands. */
export const SPAN = 300,
  LOW = 0.62;
/** Where something stands on the round map, seen with the player's nose up. R: radius of the circle in pixels. Things further away sit on the rim, in their true direction. */
export function onRound(me, at, R, rim = 7) {
  const k = (2 * R) / SPAN,
    dx = (at.x - me.x) * k,
    dy = -(at.s - me.s) * k,
    c = Math.cos(me.yaw),
    n = Math.sin(me.yaw),
    x = dx * c + dy * n,
    y = dy * c - dx * n,
    low = (LOW - 0.5) * 2 * R,
    r = R - rim;
  // The player stands below the middle, so the way to the rim differs in every direction.
  const inside = Math.hypot(x, y + low) <= r;
  if (inside) return { x, y, out: false };
  const l = Math.hypot(x, y) || 1,
    ux = x / l,
    uy = y / l,
    b = uy * low,
    t = -b + Math.sqrt(Math.max(0, b * b - low * low + r * r));
  return { x: ux * t, y: uy * t, out: true };
}
/** The corner map is a plate with rounded corners: its size and the radius of a corner in its own pixels. */
export const PLATE = { w: 400, h: 300, r: 34 };
/** Where something stands on the plate, measured from the player, who looks up. Things further away sit on the edge, in their true direction. */
export function onPlate(me, at, rim = 7) {
  const { w, h, r } = PLATE,
    k = h / SPAN,
    dx = (at.x - me.x) * k,
    dy = -(at.s - me.s) * k,
    c = Math.cos(me.yaw),
    n = Math.sin(me.yaw),
    x = dx * c + dy * n,
    y = dy * c - dx * n,
    low = (LOW - 0.5) * h,
    inside = (px, py) => {
      const ex = Math.max(0, Math.abs(px) - (w / 2 - r)),
        ey = Math.max(0, Math.abs(py + low) - (h / 2 - r));
      return Math.hypot(ex, ey) <= r - rim;
    };
  if (inside(x, y)) return { x, y, out: false };
  let a = 0,
    b = 1;
  for (let i = 0; i < 26; i++) {
    const t = (a + b) / 2;
    if (inside(x * t, y * t)) a = t;
    else b = t;
  }
  return { x: x * a, y: y * a, out: true };
}
export { WATER, ground };
