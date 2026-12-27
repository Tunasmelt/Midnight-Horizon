// Where the touch buttons go and what the fingers press. Pure numbers, so every screen size can be tested.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const TOP = ['map', 'recover', 'radio', 'hand', 'horn', 'lights', 'console', 'view', 'pause'];
const PEDALS = ['gas', 'brake'],
  BIG = ['left', 'right', ...PEDALS],
  LINE = 18;
const EDGE = 8,
  GAP = 6,
  REACH = 20;

/**
 * Boxes for every touch button, and the room left for the speed. `safe` is what the notch and the home bar take.
 * pedals: 'right' has the arrows bottom left and the pedals bottom right, 'swap' trades the two sides, 'left' has all four on the left with the pedals above the arrows.
 */
export function layout({ w, h, safe = { l: 0, r: 0, t: 0, b: 0 }, swap = false, pedals: side = swap ? 'swap' : 'right' }) {
  swap = side === 'swap';
  const tower = side === 'left';
  const from = safe.l + EDGE,
    to = w - safe.r - EDGE,
    wide = to - from,
    boxes = {};
  // The pedals stand on top of each other when four buttons don't fit side by side.
  const big = clamp(Math.min(w * 0.19, h * 0.25), 64, 104),
    stacked = wide < big * 4 + GAP * 6;
  const size = tower ? clamp(Math.min(w / 4 - 12, (h - safe.t - safe.b) * 0.24, big), 60, 96) : stacked ? clamp((wide - GAP * 3) / 3, 64, 90) : big,
    low = h - safe.b - EDGE - size,
    box = (x, y) => ({ x, y, w: size, h: size });
  const pair = size * 2 + GAP,
    arrows = swap ? to - pair : from,
    pedals = swap ? from : to - (stacked ? size : pair);
  boxes.left = box(arrows, low);
  boxes.right = box(arrows + size + GAP, low);
  // The gas is always the outer pedal, where the thumb rests. In the tower it is the inner one, over the right arrow.
  if (tower) {
    boxes.brake = box(from, low - size - GAP);
    boxes.gas = box(from + size + GAP, low - size - GAP);
  } else if (stacked) {
    boxes.gas = box(pedals, low);
    boxes.brake = box(pedals, low - size - GAP);
  } else {
    boxes.gas = box(swap ? pedals : pedals + size + GAP, low);
    boxes.brake = box(swap ? pedals + size + GAP : pedals, low);
  }

  // NOS where the other thumb rests, or over the pedals or arrows when there is no other side.
  const s = clamp(size * 0.86, 52, 84),
    over = low - s - GAP,
    middle = wide - 2 * pair >= s + GAP * 2 && over < h * 0.42;
  boxes.nos =
    tower && wide >= pair + s + GAP * 3
      ? { x: to - s, y: h - safe.b - EDGE - s, w: s, h: s }
      : stacked
        ? { x: arrows + (pair - s) / 2, y: over, w: s, h: s }
        : middle
          ? { x: swap ? pedals + pair + GAP : pedals - GAP - s, y: h - safe.b - EDGE - s, w: s, h: s }
          : { x: pedals + (swap ? 0 : pair - s), y: over, w: s, h: s };

  // The rest in as few rows as fit, from the right, with the speed on their left.
  let rows = 1,
    small = 44,
    room = 0,
    beside = false;
  const fits = (n, s) => {
    const cols = Math.ceil(TOP.length / n);
    return wide - cols * (s + GAP);
  };
  search: for (rows = 1; rows <= 3; rows++)
    for (small of [52, 48, 44]) {
      const deep = safe.t + EDGE + rows * small + (rows - 1) * GAP;
      room = fits(rows, small);
      if (room >= 64 && deep <= h * 0.4) {
        beside = true;
        break search;
      }
    }
  // No room beside them on a very narrow screen: the speed goes underneath.
  if (!beside) {
    small = 44;
    rows = 1;
    while (Math.ceil(TOP.length / rows) * (small + GAP) - GAP > wide) rows++;
  }
  const cols = Math.ceil(TOP.length / rows),
    top = safe.t + EDGE;
  TOP.forEach((k, i) => {
    const row = Math.floor(i / cols),
      col = i % cols,
      left = cols - col;
    boxes[k] = { x: to - left * small - (left - 1) * GAP, y: top + row * (small + GAP), w: small, h: small };
  });
  const under = top + rows * (small + GAP);
  // The handbrake again, big, where the thumb that is not steering rests: beside NOS, above it, or wherever there is room.
  const n = boxes.nos,
    others = [...Object.values(boxes), beside ? { x: from, y: top, w: Math.min(room, 132), h: small } : { x: from, y: under, w: 100, h: 40 }];
  const spots = d => [
    [n.x - GAP - d, n.y + n.h - d],
    [n.x + n.w + GAP, n.y + n.h - d],
    [n.x + n.w - d, n.y - GAP - d],
    [n.x, n.y - GAP - d],
    [to - d, h - safe.b - EDGE - d],
    [from, low - d - GAP],
    [to - d, low - d - GAP],
    [from, low - 2 * (d + GAP)],
    [to - d, low - 2 * (d + GAP)],
    [w / 2 - d / 2, low - d - GAP],
  ];
  for (let d = s; !boxes.drift && d >= 44; d -= 4) {
    const at = spots(d)
      .map(([x, y]) => ({ x, y, w: d, h: d }))
      .find(
        b =>
          b.x >= from &&
          b.x + d <= to &&
          b.y >= h * 0.4 &&
          b.y + d <= h - safe.b &&
          others.every(o => b.x + d <= o.x || o.x + o.w <= b.x || b.y + d <= o.y || o.y + o.h <= b.y),
      );
    if (at) boxes.drift = at;
  }
  if (!beside) return { boxes, speed: { x: from, y: under, w: 100, h: 40 }, under: under + 40 };
  return { boxes, speed: { x: from, y: top, w: Math.min(room, 132), h: small }, under };
}

const off = (p, b) => Math.hypot(Math.max(b.x - p.x, 0, p.x - b.x - b.w), Math.max(b.y - p.y, 0, p.y - b.y - b.h));
/** Which buttons the fingers hold down. Each finger holds the nearest one, also from just beside it. */
export function pressed(fingers, boxes) {
  const held = new Set();
  for (const p of fingers) {
    let best = null,
      least = REACH;
    for (const [k, b] of Object.entries(boxes)) {
      const d = off(p, b);
      if (d < least) {
        least = d;
        best = k;
      }
    }
    if (best) held.add(best);
    // Pedals right above the arrows: a thumb on the line between them holds one of each.
    if (!best || !BIG.includes(best) || !boxes.gas || !boxes.left || Math.abs(boxes.gas.x - boxes.right.x) > 1 || boxes.gas.y >= boxes.right.y) continue;
    let other = null,
      near = LINE;
    for (const k of BIG)
      if (PEDALS.includes(k) !== PEDALS.includes(best) && off(p, boxes[k]) < near) {
        near = off(p, boxes[k]);
        other = k;
      }
    if (other) held.add(other);
  }
  return [...held];
}

/** Everyone gets the arrows once. After that the player's own choice stays. */
export function touchChoice(saved) {
  return saved?.touchChosen && saved.touch === 'drag' ? 'drag' : 'buttons';
}

/** Where the pedals go: left unless the player chose otherwise. Someone who had swapped the sides in an older version keeps that. */
export const SIDES = { left: 'Above the arrows, all on the left', right: 'On the right, arrows on the left', swap: 'On the left, arrows on the right' };
export function pedalChoice(saved) {
  const p = saved?.pedals;
  return typeof p === 'string' && Object.hasOwn(SIDES, p) ? p : p === undefined && saved?.swap === true ? 'swap' : 'left';
}
