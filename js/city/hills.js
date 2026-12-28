// The Heights: hills west of the city with one winding road. It leaves the grid through a tunnel, climbs to a lookout and comes back through another. Pure numbers.
/** Where the hills lie, where both tunnels open, and which streets they belong to. */
export const HILLS = { x0: -400, x1: -53, s0: 110, s1: 980, mouth: -115, streets: [3, 8] };
const HIGH = 50,
  FLOOR = 11,
  HALF = 5.6,
  GRID = 5;
/** Half the width of the road, and of a tunnel inside its walls. */
export const ROADWAY = HALF,
  BORE = 7;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  soft = (a, b, v) => {
    const t = clamp((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
const KNOTS = [
  [-9, 300],
  [-60, 300],
  [-124, 300],
  [-172, 286],
  [-222, 240],
  [-284, 214],
  [-340, 244],
  [-348, 308],
  [-300, 352],
  [-236, 366],
  [-188, 408],
  [-204, 464],
  [-262, 484],
  [-326, 496],
  [-352, 552],
  [-318, 604],
  [-254, 608],
  [-200, 640],
  [-206, 694],
  [-262, 712],
  [-322, 728],
  [-340, 782],
  [-296, 826],
  [-232, 824],
  [-176, 804],
  [-124, 800],
  [-60, 800],
  [-9, 800],
];
let made = null;
/** The road's middle, every two metres: x, s, height and the way it goes. Worked out once. */
export function line() {
  if (made) return made;
  const P = [];
  for (let i = 0; i < KNOTS.length - 1; i++) {
    const [a, b, c, d] = [KNOTS[Math.max(0, i - 1)], KNOTS[i], KNOTS[i + 1], KNOTS[Math.min(KNOTS.length - 1, i + 2)]];
    for (let k = 0; k < 40; k++) {
      const t = k / 40,
        at = e => 0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t * t * t);
      P.push([at(0), at(1)]);
    }
  }
  P.push(KNOTS.at(-1));
  const out = [];
  let walked = 0,
    next = 0;
  for (let i = 1; i < P.length; i++) {
    const dx = P[i][0] - P[i - 1][0],
      ds = P[i][1] - P[i - 1][1],
      l = Math.hypot(dx, ds);
    while (next <= walked + l) {
      const t = (next - walked) / (l || 1);
      out.push({ x: P[i - 1][0] + dx * t, s: P[i - 1][1] + ds * t, h: 0, yaw: 0 });
      next += 2;
    }
    walked += l;
  }
  const n = out.length,
    a = out.findIndex(p => p.x < HILLS.mouth - 6),
    b = n - 1 - [...out].reverse().findIndex(p => p.x < HILLS.mouth - 6),
    top = (a + b) / 2;
  out.forEach((p, i) => {
    p.h = i < a || i > b ? 0 : HIGH * (i < top ? soft(a, top, i) : soft(b, top, i));
    const q = out[Math.min(n - 1, i + 1)],
      r = out[Math.max(0, i - 1)];
    p.yaw = Math.atan2(q.x - r.x, q.s - r.s);
  });
  return (made = { list: out, step: 2, length: (n - 1) * 2, a, b, top: Math.round(top) });
}
/** Somewhere along the road, d metres from its start at the first tunnel. */
export function along(d) {
  const { list, length } = line(),
    t = clamp(d, 0, length - 0.001) / 2,
    i = Math.floor(t),
    f = t - i,
    p = list[i],
    q = list[Math.min(list.length - 1, i + 1)],
    turn = Math.atan2(Math.sin(q.yaw - p.yaw), Math.cos(q.yaw - p.yaw));
  return { x: p.x + (q.x - p.x) * f, s: p.s + (q.s - p.s) * f, h: p.h + (q.h - p.h) * f, yaw: p.yaw + turn * f };
}
/** The nearest spot of the road: how far along, and how far away. */
export function onRoad(x, s) {
  const { list } = line();
  let best = 1e18,
    at = 0;
  for (let i = 0; i < list.length; i += 4) {
    const d = (list[i].x - x) ** 2 + (list[i].s - s) ** 2;
    if (d < best) {
      best = d;
      at = i;
    }
  }
  for (let i = Math.max(0, at - 4); i < Math.min(list.length, at + 5); i++) {
    const d = (list[i].x - x) ** 2 + (list[i].s - s) ** 2;
    if (d < best) {
      best = d;
      at = i;
    }
  }
  return { d: at * 2, off: Math.sqrt(best) };
}
let field = null;
const wave = (x, s) => Math.sin(x * 0.031 + 1.7) * Math.cos(s * 0.027) * 4.5 + Math.sin(x * 0.071 + s * 0.053) * 2 + Math.sin(s * 0.013 + x * 0.009) * 5;
/** The land as a table of heights, five metres apart: what the wheels feel and what the picture shows. off: metres to the road. */
export function land() {
  if (field) return field;
  const { list } = line(),
    nx = Math.round((HILLS.x1 - HILLS.x0) / GRID) + 2,
    ns = Math.round((HILLS.s1 - HILLS.s0) / GRID) + 2,
    h = new Float32Array(nx * ns),
    off = new Float32Array(nx * ns),
    few = list.filter((_, i) => i % 5 === 0);
  for (let b = 0; b < ns; b++)
    for (let a = 0; a < nx; a++) {
      const x = HILLS.x0 + a * GRID,
        s = HILLS.s0 + b * GRID;
      let sum = 0,
        all = 0,
        near = 1e9,
        low = 0;
      for (const p of few) {
        const d2 = (p.x - x) ** 2 + (p.s - s) ** 2,
          w = 1 / (d2 * d2 + 40);
        sum += w * p.h;
        all += w;
        if (d2 < near) near = d2;
      }
      near = Math.sqrt(near);
      if (near < 40) {
        const q = onRoad(x, s);
        near = q.off;
        low = list[q.d / 2].h;
      }
      // Flat beside the road, then the slope between the bends, and wild further out.
      const wild = sum / all + wave(x, s) * soft(14, 55, near) + 26 * soft(70, 150, near),
        k = near < 40 ? soft(7.5, 22, near) : 1;
      h[b * nx + a] = low + (wild - low) * k;
      off[b * nx + a] = near;
    }
  return (field = { h, off, nx, ns, grid: GRID });
}
const look = (T, x, s) => {
  const { nx, ns } = land(),
    u = clamp((x - HILLS.x0) / GRID, 0, nx - 1.001),
    v = clamp((s - HILLS.s0) / GRID, 0, ns - 1.001),
    a = Math.floor(u),
    b = Math.floor(v),
    f = u - a,
    g = v - b,
    o = b * nx + a;
  return (T[o] * (1 - f) + T[o + 1] * f) * (1 - g) + (T[o + nx] * (1 - f) + T[o + nx + 1] * f) * g;
};
/** Inside one of the two tunnels, or under the houses between them and the street. */
export const inBore = (x, s) => x < -14 && x > HILLS.mouth && HILLS.streets.some(k => Math.abs(s - k * 100) < BORE);
/** How high the land is there, tunnels left out: what one sees from outside. */
export const crown = (x, s) => {
  const h = look(land().h, x, s);
  // The ridge the tunnels run through.
  const over = Math.max(...HILLS.streets.map(k => 1 - soft(9, 38, Math.abs(s - k * 100)))) * soft(HILLS.mouth, HILLS.mouth + 9, x);
  return h + (Math.max(h, FLOOR + 3) - h) * over;
};
/** How high the wheels stand there. */
export const rise = (x, s) => (inBore(x, s) ? 0 : crown(x, s));
export const offRoad = (x, s) => look(land().off, x, s);
export const onHills = x => x < -20;
/** Crash barriers on the side where the land falls away: middle, length and heading of each piece, and which side of the road. */
export function barriers() {
  const { list, a, b } = line(),
    out = [];
  for (let i = a + 6; i < b - 6; i += 3) {
    const p = list[i],
      r = [Math.cos(p.yaw), -Math.sin(p.yaw)];
    for (const q of [-1, 1]) {
      const [x, s] = [p.x + r[0] * q * 7.4, p.s + r[1] * q * 7.4],
        drop = p.h - rise(p.x + r[0] * q * 20, p.s + r[1] * q * 20),
        turn = Math.atan2(Math.sin(list[i + 6].yaw - list[i - 6].yaw), Math.cos(list[i + 6].yaw - list[i - 6].yaw));
      // Never across the road where it doubles back, and none at the lookout.
      if ((drop > 1.6 || turn * q < -0.22) && onRoad(x, s).off > 6.8 && Math.hypot(x - LOOKOUT.x, s - LOOKOUT.s) > 24)
        out.push({ x, s, h: rise(x, s), yaw: p.yaw, len: 6.4, side: q });
    }
  }
  return out;
}
/** The highest bend, with room to stop beside the road. */
export const LOOKOUT = { x: -330, s: 552 };

/** Opens the ring of houses for the tunnels and puts up what cannot be driven through. Doing it again changes nothing. */
export function pierce(city) {
  if (city.hills) return city;
  city.hills = true;
  const at = HILLS.streets.map(k => k * 100),
    wall = (x, s, w, d, h = 9, yaw = 0) => city.solids.push({ x, s, w, d, h, ...(yaw && { yaw }) });
  // Houses beside a tunnel end where its walls stand.
  for (const list of [city.houses, city.solids])
    for (const h of [...list]) {
      if (h.x > -13 || h.x < -60 || h.d > 200) continue;
      for (const c of at) {
        const lo = h.s - h.d / 2,
          hi = h.s + h.d / 2;
        if (hi < c - 11 || lo > c + 11) continue;
        const [a, b] = h.s < c ? [lo, c - 11] : [c + 11, hi];
        if (b - a < 6) list.splice(list.indexOf(h), 1);
        else Object.assign(h, { s: (a + b) / 2, d: b - a });
      }
    }
  const gone = p => p.x < -10.5 && p.x > -62 && at.some(c => Math.abs(p.s - c) < 11 + p.d / 2);
  for (const list of [city.parts, city.signs]) list.splice(0, list.length, ...list.filter(p => !gone({ d: 0.2, ...p })));
  // The long wall behind the houses, in three pieces.
  const long = city.solids.findIndex(o => o.x < -20 && o.d > 900);
  if (long >= 0) {
    const o = city.solids.splice(long, 1)[0],
      ends = [o.s - o.d / 2, ...at.flatMap(c => [c - BORE, c + BORE]), o.s + o.d / 2];
    for (let i = 0; i < ends.length; i += 2) wall(o.x, (ends[i] + ends[i + 1]) / 2, o.w, ends[i + 1] - ends[i]);
  }
  for (const c of at) for (const q of [-1, 1]) wall((HILLS.mouth - 53) / 2, c + q * (BORE + 1.5), -53 - HILLS.mouth, 3, 60);
  // The land ends in thick woods.
  wall(HILLS.x0 + 6, (HILLS.s0 + HILLS.s1) / 2, 4, HILLS.s1 - HILLS.s0, 200);
  for (const s of [HILLS.s0 + 6, HILLS.s1 - 6]) wall((HILLS.x0 + HILLS.x1) / 2, s, HILLS.x1 - HILLS.x0, 4, 200);
  for (const b of barriers()) wall(b.x, b.s, 0.4, b.len, b.h + 1, b.yaw);
  return city;
}
