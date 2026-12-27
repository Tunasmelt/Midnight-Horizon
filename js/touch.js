// Where the touch buttons go and what the fingers press. Pure numbers, so every screen size can be tested.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const TOP = ['map', 'recover', 'radio', 'hand', 'horn', 'lights', 'console', 'view', 'pause'];
const EDGE = 8, GAP = 6, REACH = 20;

/**
 * Boxes for every touch button, and the room left for the speed. `safe` is what the notch and the home bar take.
 * Arrows go bottom left and pedals bottom right; `swap` trades the two sides.
 */
export function layout({ w, h, safe = { l: 0, r: 0, t: 0, b: 0 }, swap = false }) {
  const from = safe.l + EDGE, to = w - safe.r - EDGE, wide = to - from, boxes = {};
  // The pedals stand on top of each other when four buttons don't fit side by side.
  const big = clamp(Math.min(w * 0.19, h * 0.25), 64, 104), stacked = wide < big * 4 + GAP * 6;
  const size = stacked ? clamp((wide - GAP * 3) / 3, 64, 90) : big, low = h - safe.b - EDGE - size, box = (x, y) => ({ x, y, w: size, h: size });
  const pair = size * 2 + GAP, arrows = swap ? to - pair : from, pedals = swap ? from : to - (stacked ? size : pair);
  boxes.left = box(arrows, low);
  boxes.right = box(arrows + size + GAP, low);
  // The gas is always the outer pedal, where the thumb rests.
  if (stacked) { boxes.gas = box(pedals, low); boxes.brake = box(pedals, low - size - GAP); }
  else { boxes.gas = box(swap ? pedals : pedals + size + GAP, low); boxes.brake = box(swap ? pedals + size + GAP : pedals, low); }

  // The rest in as few rows as fit, from the right, with the speed on their left.
  let rows = 1, small = 44, room = 0, beside = false;
  const fits = (n, s) => { const cols = Math.ceil(TOP.length / n); return wide - cols * (s + GAP); };
  search: for (rows = 1; rows <= 3; rows++) for (small of [52, 48, 44]) {
    const deep = safe.t + EDGE + rows * small + (rows - 1) * GAP;
    room = fits(rows, small);
    if (room >= 64 && deep <= h * 0.4) { beside = true; break search; }
  }
  // No room beside them on a very narrow screen: the speed goes underneath.
  if (!beside) { small = 44; rows = 1; while (Math.ceil(TOP.length / rows) * (small + GAP) - GAP > wide) rows++; }
  const cols = Math.ceil(TOP.length / rows), top = safe.t + EDGE;
  TOP.forEach((k, i) => {
    const row = Math.floor(i / cols), col = i % cols, left = cols - col;
    boxes[k] = { x: to - left * small - (left - 1) * GAP, y: top + row * (small + GAP), w: small, h: small };
  });
  const under = top + rows * (small + GAP);
  if (!beside) return { boxes, speed: { x: from, y: under, w: 100, h: 40 }, under: under + 40 };
  return { boxes, speed: { x: from, y: top, w: Math.min(room, 132), h: small }, under };
}

const off = (p, b) => Math.hypot(Math.max(b.x - p.x, 0, p.x - b.x - b.w), Math.max(b.y - p.y, 0, p.y - b.y - b.h));
/** Which buttons the fingers hold down. Each finger holds the nearest one, also from just beside it. */
export function pressed(fingers, boxes) {
  const held = new Set();
  for (const p of fingers) {
    let best = null, least = REACH;
    for (const [k, b] of Object.entries(boxes)) { const d = off(p, b); if (d < least) { least = d; best = k; } }
    if (best) held.add(best);
  }
  return [...held];
}

/** Everyone gets the arrows once. After that the player's own choice stays. */
export function touchChoice(saved) {
  return saved?.touchChosen && saved.touch === 'drag' ? 'drag' : 'buttons';
}
