// The big map: the whole city on one sheet. Which spot of the screen is which spot of the city, and the names on it.
import { SIZE, BLOCK, N, half, open, district, BROKEN, RIVER, BANK, RAIL, RAMPS, WATER, ground, neighbours } from './map.js';
const EDGE = 34, SHORE = 60;
/** Fits the city into a box of w by h. North is up. */
export function sheet(w, h, pad = 14) {
  const wide = SIZE + EDGE + SHORE, tall = SIZE + EDGE * 2, k = Math.min((w - pad * 2) / wide, (h - pad * 2) / tall), ox = (w - wide * k) / 2 + EDGE * k, oy = (h + tall * k) / 2 - EDGE * k;
  return { k, to: (x, s) => [ox + x * k, oy - s * k], from: (px, py) => ({ x: (px - ox) / k, s: (oy - py) / k }) };
}
/** Somewhere a marker may stand: inside the city, on dry land. */
export function spot({ x, s }) { if (!(x >= -10 && x <= SIZE + 10 && s >= -10 && s <= SIZE + 10)) return null; x = Math.min(SIZE, Math.max(0, x)); s = Math.min(SIZE, Math.max(0, s));
  // Onto the nearest street, so the car can get there.
  const i = Math.round(x / BLOCK), j = Math.round(s / BLOCK), up = Math.min(N - 1, Math.floor(s / BLOCK)), along = Math.min(N - 1, Math.floor(x / BLOCK)), list = [];
  if (open(i, up, true) && ground(i * BLOCK, s) > WATER) list.push({ x: i * BLOCK, s }); if (open(along, j, false)) list.push({ x, s: j * BLOCK });
  for (const [a, b] of [[Math.floor(x / BLOCK), Math.floor(s / BLOCK)], [Math.ceil(x / BLOCK), Math.floor(s / BLOCK)], [Math.floor(x / BLOCK), Math.ceil(s / BLOCK)], [Math.ceil(x / BLOCK), Math.ceil(s / BLOCK)]]) if (neighbours([a, b]).length) list.push({ x: a * BLOCK, s: b * BLOCK });
  return list.sort((a, b) => Math.hypot(a.x - x, a.s - s) - Math.hypot(b.x - x, b.s - s))[0] || null; }
export const NAMES = [['Orchard Rows', 300, 60], ['The Green', 700, 200], ['Old Market', 350, 270], ['Fairground', 150, 350], ['Mill Yards', 100, 650], ['Lantern Square', 450, 750], ['Glass Heights', 580, 850], ['Lakeside', 930, 400], ['Broken Bridge', 400, 550]];

const INK = { water: '#1d4a66', land: '#141b2d', street: '#8a93ab', park: '#28503a', plaza: '#4a4350', shops: '#2a3047', homes: '#2b3140', tower: '#333c5a', works: '#33303a', lot: '#3a3547', mid: '#2c3550' };
/** Draws the sheet. o: { me, gates, mark, rivals, friends, police, lamps }. */
export function draw(c, w, h, o) {
  const S = sheet(w, h), k = S.k, rect = (x0, x1, s0, s1, col) => { const [a, b] = S.to(x0, s1); c.fillStyle = col; c.fillRect(a, b, (x1 - x0) * k, (s1 - s0) * k); };
  c.clearRect(0, 0, w, h); rect(-EDGE, SIZE + SHORE, -EDGE, SIZE + EDGE, INK.land); rect(SIZE + 30, SIZE + SHORE, -EDGE, SIZE + EDGE, INK.water); rect(SIZE + 14, SIZE + 30, -EDGE, SIZE + EDGE, '#8d7b57'); rect(-EDGE, SIZE + SHORE, BANK[0], BANK[1], INK.water);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const d = district(i, j); if (d !== 'river') rect(i * BLOCK + 8, (i + 1) * BLOCK - 8, j * BLOCK + 8, (j + 1) * BLOCK - 8, INK[d]); }
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) for (const north of [true, false]) if (open(i, j, north) || north && i === BROKEN && j === RIVER) { const q = half(north ? i : j); if (north) rect(i * BLOCK - q, i * BLOCK + q, j * BLOCK - q, (j + 1) * BLOCK + q, INK.street); else rect(i * BLOCK - q, (i + 1) * BLOCK + q, j * BLOCK - q, j * BLOCK + q, INK.street); }
  rect(BROKEN * BLOCK - 9, BROKEN * BLOCK + 9, 543, 557, INK.water);
  { const [x, y0] = S.to(RAIL * BLOCK, 0), [, y1] = S.to(0, SIZE); c.strokeStyle = '#c0553a'; c.lineWidth = Math.max(1.5, 3 * k); c.setLineDash([10 * k, 7 * k]); c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y1); c.stroke(); c.setLineDash([]); }
  for (const r of RAMPS) { const [x, y] = S.to(r.x, r.s); c.save(); c.translate(x, y); c.rotate(r.yaw); c.fillStyle = '#ffb54a'; c.beginPath(); c.moveTo(0, -9 * k); c.lineTo(7 * k, 7 * k); c.lineTo(-7 * k, 7 * k); c.fill(); c.restore(); }
  const type = Math.max(10, Math.min(17, 25 * k)); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 ${type}px Overpass, sans-serif`; c.lineWidth = 4; c.lineJoin = 'round';
  for (const [n, x, s] of NAMES) { const [a, b] = S.to(x, s); c.strokeStyle = 'rgba(10,14,26,.85)'; c.strokeText(n, a, b); c.fillStyle = '#f4efe2'; c.fillText(n, a, b); }
  const dot = (p, r, col, ring) => { const [a, b] = S.to(p.x, p.s); c.beginPath(); c.arc(a, b, r, 0, 7); c.fillStyle = col; c.fill(); if (ring) { c.lineWidth = 2.5; c.strokeStyle = ring; c.stroke(); } };
  for (const g of o.gates || []) dot(g, 9, g.last ? '#4dff9a' : '#ffb54a', '#0a0e1a');
  for (const p of o.police || []) dot(p, 5.5, p.after ? '#ff4a3a' : '#5aa2ff', '#0a0e1a');
  for (const r of [...(o.rivals || []), ...(o.friends || [])]) dot(r, 6.5, `rgb(${r.col.map(v => 90 + v * 200 | 0)})`, r.friend ? '#fff' : '#0a0e1a');
  if (o.mark) { const [a, b] = S.to(o.mark.x, o.mark.s); c.fillStyle = '#ffb54a'; c.strokeStyle = '#0a0e1a'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(a, b); c.bezierCurveTo(a - 15, b - 17, a - 9, b - 30, a, b - 30); c.bezierCurveTo(a + 9, b - 30, a + 15, b - 17, a, b); c.stroke(); c.fill(); c.beginPath(); c.arc(a, b - 20, 4, 0, 7); c.fillStyle = '#0a0e1a'; c.fill(); }
  if (o.me) { const [a, b] = S.to(o.me.x, o.me.s); c.save(); c.translate(a, b); c.rotate(o.me.yaw); c.beginPath(); c.moveTo(0, -14); c.lineTo(10, 11); c.lineTo(0, 6); c.lineTo(-10, 11); c.closePath(); c.lineWidth = 4; c.strokeStyle = '#0a0e1a'; c.stroke(); c.fillStyle = '#fff'; c.fill(); c.restore(); }
  return S;
}
