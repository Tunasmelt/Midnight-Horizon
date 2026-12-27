// What is bolted to the outside and the glass: side mirrors, wipers, the edge of the windscreen. Pure numbers.
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/**
 * Side mirrors. at: middle of the glass on the right-hand side, metres. size: width and height of the glass.
 * kind: flag (on the door's corner), aero (smooth shell), round (on a stalk), tall (on bars).
 * cut: where the model's own mirror was: x from, y from, to, z from, to. skin: paint, black or chrome.
 */
export const MIRRORS = {
  sedan: { kind: 'flag', skin: 'black', size: [0.17, 0.105], at: [0.835, 0.93, -0.45], cut: [0.745, 0.855, 1.02, -0.66, -0.36] },
  wagon: { kind: 'flag', skin: 'chrome', size: [0.17, 0.105], at: [0.85, 0.945, -0.42], cut: [0.752, 0.87, 1.03, -0.62, -0.32] },
  muscle: { kind: 'round', skin: 'chrome', size: [0.135, 0.12], at: [0.95, 0.955, -0.28], cut: [0.86, 0.79, 1.02, -0.42, -0.25] },
  touring: { kind: 'flag', skin: 'paint', size: [0.17, 0.11], at: [0.85, 0.97, -0.59], cut: [0.67, 0.895, 1.05, -0.83, -0.56] },
  compact: { kind: 'aero', skin: 'black', size: [0.165, 0.115], at: [0.88, 0.965, -0.43], cut: [0.7, 0.85, 1.06, -0.7, -0.4] },
  cab: { kind: 'round', skin: 'chrome', size: [0.13, 0.13], at: [0.95, 1.15, -0.64], cut: [0.815, 1.02, 1.2, -0.79, -0.61] },
  hauler: { kind: 'tall', skin: 'black', size: [0.19, 0.36], at: [1.29, 1.645, -2.3], cut: [1.075, 1.2, 1.84, -2.47, -2.28] },
  concept: { kind: 'aero', skin: 'paint', size: [0.16, 0.085], at: [1.08, 1.04, -0.92], cut: null },
  bantam: { kind: 'round', skin: 'chrome', size: [0.12, 0.12], at: [0.75, 0.93, -0.48], cut: [0.65, 0.775, 0.965, -0.61, -0.47] },
  rally: { kind: 'flag', skin: 'paint', size: [0.165, 0.105], at: [0.865, 0.96, -0.48], cut: [0.77, 0.895, 1.03, -0.58, -0.46] },
  drover: { kind: 'tall', skin: 'chrome', size: [0.16, 0.22], at: [1.055, 1.38, -0.87], cut: [0.8, 0.85, 1.47, -1.06, -0.855] },
  trail: { kind: 'flag', skin: 'black', size: [0.165, 0.12], at: [0.94, 1.46, -0.45], cut: [0.845, 1.335, 1.48, -0.515, -0.44] },
  van: { kind: 'tall', skin: 'black', size: [0.17, 0.22], at: [1.13, 1.56, -1.4], cut: [0.945, 1.32, 1.67, -1.53, -1.39] },
  rod: { kind: 'round', skin: 'chrome', size: [0.12, 0.12], at: [0.8, 1.12, -0.2], cut: null },
  medic: { kind: 'tall', skin: 'black', size: [0.17, 0.22], at: [1.05, 1.44, -1.57], cut: [0.865, 1.1, 1.585, -1.8, -1.52] },
  patrol: { kind: 'flag', skin: 'black', size: [0.17, 0.105], at: [0.825, 0.92, -0.43], cut: [0.705, 0.84, 1.1, -0.64, -0.33] },
  astral: { kind: 'aero', skin: 'paint', size: [0.165, 0.1], at: [0.975, 0.92, -0.55], cut: [0.9, 0.84, 0.985, -0.7, -0.52] },
  pony: { kind: 'round', skin: 'chrome', size: [0.13, 0.12], at: [0.94, 0.985, -0.2], cut: [0.865, 0.905, 1.04, -0.32, -0.17] },
  raijin: { kind: 'aero', skin: 'paint', size: [0.17, 0.11], at: [0.865, 0.93, -0.35], cut: [0.69, 0.835, 1.005, -0.61, -0.31] },
  hoshi: { kind: 'round', skin: 'black', size: [0.12, 0.12], at: [0.795, 0.9, 0.2], cut: [0.715, 0.79, 0.945, 0.13, 0.28] },
  elster: { kind: 'aero', skin: 'paint', size: [0.155, 0.1], at: [0.8, 0.89, -0.4], cut: [0.69, 0.785, 0.945, -0.56, -0.375] },
  marquise: { kind: 'aero', skin: 'paint', size: [0.155, 0.1], at: [0.86, 0.985, -0.48], cut: [0.748, 0.865, 1.035, -0.735, -0.455] },
};
/** Left and right mirror. An unknown car gets a plain pair at its doors. */
export function mirrorsOf(id, M) {
  const m = Object.hasOwn(MIRRORS, id)
    ? MIRRORS[id]
    : { kind: 'flag', skin: 'black', size: [0.17, 0.105], at: [M.dim[0] / 2 - 0.06, M.windshield.lo[1] + 0.03, M.steer[2] - 0.08], cut: null };
  return [-1, 1].map(side => ({ side, kind: m.kind, skin: m.skin, w: m.size[0], h: m.size[1], cut: m.cut, at: [m.at[0] * side, m.at[1], m.at[2]] }));
}

const FROM = 0.05,
  GAP = 0.012;
/** The longest blade that stays on the glass from this foot, over the whole sweep. */
function longest(g, x, y, to) {
  let reach = g.w * 0.62;
  for (let i = 0; i <= 40; i++) {
    const a = FROM + ((to - FROM) * i) / 40,
      c = Math.cos(a),
      s = Math.sin(a),
      on = r => Math.abs(x + c * r) <= g.w / 2 - GAP && y + s * r <= g.top(x + c * r) - GAP;
    if (on(reach)) continue;
    let lo = 0,
      hi = reach;
    for (let k = 0; k < 12; k++) {
      const m = (lo + hi) / 2;
      if (on(m)) lo = m;
      else hi = m;
    }
    reach = lo;
  }
  return reach;
}
/**
 * Wipers for a piece of glass: { w, h, top(u) }, laid flat, u from the middle, v from the lower edge.
 * All blades turn together from `from` to `to`. Low glass gets a third blade and a wider sweep.
 */
export function wipersOf(g) {
  const n = g.w / g.h > 3.2 ? 3 : 2,
    y = 0.004;
  let best = null;
  for (let to = 1.45; to <= (n === 3 ? 2.5 : 1.95); to += 0.1)
    for (let first = -0.46; first <= -0.2; first += 0.03)
      for (let step = 0.2; step <= 0.56; step += 0.04) {
        const feet = [...Array(n)].map((_, i) => (first + step * i) * g.w);
        if (feet.at(-1) > g.w * 0.3) continue;
        const blades = feet.map(x => ({ at: [x, y], reach: longest(g, x, y, to) }));
        if (blades.some(b => b.reach < g.h * 0.72)) continue;
        const W = { from: FROM, to, blades },
          long = Math.max(...blades.map(b => b.reach));
        const score =
          cleared(W, g, -g.w * 0.44, -g.w * 0.02, 10) * 1.2 + cleared(W, g, -g.w / 2, g.w / 2, 12) + Math.min(long / g.h, 1) * 1.5 - Math.abs(to - 1.65) * 0.1;
        if (!best || score > best.score) best = { ...W, score };
      }
  if (!best) best = { from: FROM, to: 1.6, blades: [-0.36, 0.04].map(k => ({ at: [k * g.w, y], reach: longest(g, k * g.w, y, 1.6) })) };
  return { from: best.from, to: best.to, blades: best.blades };
}
/** Share of the glass between two places that a blade passes. */
export function cleared(W, g, x0, x1, n = 40) {
  let all = 0,
    wiped = 0;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const u = x0 + ((x1 - x0) * (i + 0.5)) / n,
        v = (g.h * (j + 0.5)) / n;
      if (Math.abs(u) > g.w / 2 || v > g.top(u)) continue;
      all++;
      if (
        W.blades.some(b => {
          const x = u - b.at[0],
            y = v - b.at[1],
            r = Math.hypot(x, y),
            a = Math.atan2(y, x);
          return r <= b.reach && r >= b.reach * 0.1 && a >= W.from && a <= W.to;
        })
      )
        wiped++;
    }
  return all ? wiped / all : 0;
}

/** The black edge baked onto every windscreen: how dark, d metres in from the outline. The shader has the same line. */
export const EDGE = [0.018, 0.05];
export const edgeOf = d => {
  const k = clamp((EDGE[1] - d) / (EDGE[1] - EDGE[0]));
  return k * k * (3 - 2 * k);
};
