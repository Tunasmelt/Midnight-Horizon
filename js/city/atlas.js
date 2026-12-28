// The big map: the whole city on one sheet. Which spot of the screen is which spot of the city, and the names on it.
import { SIZE, BLOCK, N, open, WATER, ground, neighbours } from './map.js';
import { INK, ink, inkHills } from './plan.js';
import { along as climb, onRoad } from './hills.js';
const EDGE = 34,
  HILLS = 384,
  SHORE = 60;
/** Fits the city into a box of w by h. North is up. */
export function sheet(w, h, pad = 14) {
  const wide = SIZE + EDGE + HILLS + SHORE,
    tall = SIZE + EDGE * 2,
    k = Math.min((w - pad * 2) / wide, (h - pad * 2) / tall),
    ox = (w - wide * k) / 2 + (EDGE + HILLS) * k,
    oy = (h + tall * k) / 2 - EDGE * k;
  return { k, to: (x, s) => [ox + x * k, oy - s * k], from: (px, py) => ({ x: (px - ox) / k, s: (oy - py) / k }) };
}
/** Somewhere a marker may stand: inside the city, on dry land. */
export function spot({ x, s }) {
  // Up in the hills there is only one road.
  if (x < -60 && x > -400 && s > 120 && s < 970) {
    const r = onRoad(x, s),
      p = climb(r.d);
    return { x: p.x, s: p.s };
  }
  if (!(x >= -10 && x <= SIZE + 10 && s >= -10 && s <= SIZE + 10)) return null;
  x = Math.min(SIZE, Math.max(0, x));
  s = Math.min(SIZE, Math.max(0, s));
  // Onto the nearest street, so the car can get there.
  const i = Math.round(x / BLOCK),
    j = Math.round(s / BLOCK),
    up = Math.min(N - 1, Math.floor(s / BLOCK)),
    along = Math.min(N - 1, Math.floor(x / BLOCK)),
    list = [];
  if (open(i, up, true) && ground(i * BLOCK, s) > WATER) list.push({ x: i * BLOCK, s });
  if (open(along, j, false)) list.push({ x, s: j * BLOCK });
  for (const [a, b] of [
    [Math.floor(x / BLOCK), Math.floor(s / BLOCK)],
    [Math.ceil(x / BLOCK), Math.floor(s / BLOCK)],
    [Math.floor(x / BLOCK), Math.ceil(s / BLOCK)],
    [Math.ceil(x / BLOCK), Math.ceil(s / BLOCK)],
  ])
    if (neighbours([a, b]).length) list.push({ x: a * BLOCK, s: b * BLOCK });
  return list.sort((a, b) => Math.hypot(a.x - x, a.s - s) - Math.hypot(b.x - x, b.s - s))[0] || null;
}
export const NAMES = [
  ['Orchard Rows', 300, 60],
  ['The Green', 700, 200],
  ['Old Market', 350, 270],
  ['Fairground', 150, 350],
  ['Mill Yards', 100, 650],
  ['Lantern Square', 450, 750],
  ['Glass Heights', 580, 850],
  ['Lakeside', 930, 400],
  ['Broken Bridge', 400, 550],
  ['The Heights', -230, 540],
];

/** Draws the sheet. o: { plan, me, gates, spots, mark, rivals, friends, police }. */
export function draw(c, w, h, o) {
  const S = sheet(w, h),
    k = S.k;
  c.clearRect(0, 0, w, h);
  c.save();
  {
    const [x0, y0] = S.to(-EDGE - HILLS, SIZE + EDGE),
      [x1, y1] = S.to(SIZE + SHORE, -EDGE);
    c.beginPath();
    c.rect(x0, y0, x1 - x0, y1 - y0);
    c.clip();
  }
  c.fillStyle = INK.land;
  c.fillRect(0, 0, w, h);
  ink(c, o.plan, S.to, k);
  inkHills(c, S.to, k);
  c.restore();
  const type = Math.max(10, Math.min(17, 25 * k));
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `700 ${type}px Overpass, sans-serif`;
  c.lineWidth = 4;
  c.lineJoin = 'round';
  for (const [n, x, s] of NAMES) {
    const [a, b] = S.to(x, s);
    c.strokeStyle = 'rgba(10,14,26,.85)';
    c.strokeText(n, a, b);
    c.fillStyle = '#f4efe2';
    c.fillText(n, a, b);
  }
  const dot = (p, r, col, ring) => {
    const [a, b] = S.to(p.x, p.s);
    c.beginPath();
    c.arc(a, b, r, 0, 7);
    c.fillStyle = col;
    c.fill();
    if (ring) {
      c.lineWidth = 2.5;
      c.strokeStyle = ring;
      c.stroke();
    }
  };
  for (const q of o.spots || []) {
    dot(q, q.sign ? 9 : 11, q.col, '#0a0e1a');
    if (!q.sign) continue;
    const [a, b] = S.to(q.x, q.s);
    c.font = `800 12px Overpass, sans-serif`;
    c.fillStyle = '#0a0e1a';
    c.fillText(q.sign, a, b + 1);
  }
  for (const g of o.gates || []) dot(g, 9, g.last ? '#4dff9a' : '#ffb54a', '#0a0e1a');
  for (const p of o.police || []) dot(p, 5.5, p.after ? '#ff4a3a' : '#5aa2ff', '#0a0e1a');
  for (const r of [...(o.rivals || []), ...(o.friends || [])]) dot(r, 6.5, `rgb(${r.col.map(v => (90 + v * 200) | 0)})`, r.friend ? '#fff' : '#0a0e1a');
  if (o.mark) {
    const [a, b] = S.to(o.mark.x, o.mark.s);
    c.fillStyle = '#ffb54a';
    c.strokeStyle = '#0a0e1a';
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(a, b);
    c.bezierCurveTo(a - 15, b - 17, a - 9, b - 30, a, b - 30);
    c.bezierCurveTo(a + 9, b - 30, a + 15, b - 17, a, b);
    c.stroke();
    c.fill();
    c.beginPath();
    c.arc(a, b - 20, 4, 0, 7);
    c.fillStyle = '#0a0e1a';
    c.fill();
  }
  if (o.me) {
    const [a, b] = S.to(o.me.x, o.me.s);
    c.save();
    c.translate(a, b);
    c.rotate(o.me.yaw);
    c.beginPath();
    c.moveTo(0, -14);
    c.lineTo(10, 11);
    c.lineTo(0, 6);
    c.lineTo(-10, 11);
    c.closePath();
    c.lineWidth = 4;
    c.strokeStyle = '#0a0e1a';
    c.stroke();
    c.fillStyle = '#fff';
    c.fill();
    c.restore();
  }
  return S;
}
