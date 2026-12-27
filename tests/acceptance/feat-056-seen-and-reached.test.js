// FEAT-056. The light of the gates, the big handbrake button, distances in one unit, and the names of the shops.
import { describe, it, expect } from 'vitest';
import { gateLight, TALL, GATE_FRAGMENT } from '../../js/city/gate.js';
import { layout, pressed } from '../../js/touch.js';
import { distanceText } from '../../js/hud.js';
import { SHOPS } from '../../js/names.js';

const SCREENS = [[320, 480], [360, 640], [390, 844], [430, 932], [480, 320], [568, 320], [640, 360], [844, 390], [932, 430], [768, 1024], [1180, 820]], SAFE = [{ l: 0, r: 0, t: 0, b: 0 }, { l: 47, r: 47, t: 0, b: 21 }, { l: 0, r: 0, t: 47, b: 34 }], SIDES = ['left', 'right', 'swap'];
const apart = (a, b) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
const each = f => { for (const [w, h] of SCREENS) for (const safe of SAFE) for (const pedals of SIDES) f(layout({ w, h, safe, pedals }), { w, h, safe, name: `${w}x${h} ${JSON.stringify(safe)} ${pedals}` }); };

it('REQ-163.a a number at every height', () => {
  for (let y = -.5; y <= TALL + .5; y += .01) for (const time of [0, 3.3, 900]) { const v = gateLight(y, .3, time); expect(Number.isFinite(v), `${y}`).toBe(true); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(2); }
  expect(gateLight(1)).toBeGreaterThan(gateLight(30)); expect(GATE_FRAGMENT).toMatch(/up\s*=\s*clamp\(/); for (const [, what] of GATE_FRAGMENT.matchAll(/pow\(([^,]+),/g)) expect(what.trim()).toBe('up');
});
it('REQ-165.a the handbrake under a thumb', () => each(({ boxes, speed }, { w, h, safe, name }) => {
  const b = boxes.drift; expect(b, name).toBeTruthy(); expect(Math.min(b.w, b.h), name).toBeGreaterThanOrEqual(w > 480 || h > 480 ? 48 : 44); expect(b.y, name).toBeGreaterThanOrEqual(h * .4); expect(b.x, name).toBeGreaterThanOrEqual(safe.l); expect(b.x + b.w, name).toBeLessThanOrEqual(w - safe.r); expect(b.y + b.h, name).toBeLessThanOrEqual(h - safe.b);
  for (const [k, o] of [...Object.entries(boxes), ['speed', speed]]) if (k !== 'drift') expect(apart(b, o), `${name} over ${k}`).toBe(true);
  expect(pressed([{ x: b.x + b.w / 2, y: b.y + b.h / 2 }], boxes), name).toEqual(['drift']);
}));
it('REQ-166.a one unit', () => {
  for (const m of [0, 40, 230, 299, 301, 640, 990]) { expect(distanceText(m, 'kmh'), `${m}`).toMatch(/^\d+ m$/); expect(distanceText(m, 'mph'), `${m}`).toMatch(/^\d+ yd$/); }
  expect(distanceText(230, 'kmh')).toBe('230 m'); expect(distanceText(1800, 'kmh')).toBe('1.8 km'); expect(distanceText(3218.7, 'mph')).toBe('2.0 mi');
});
it('REQ-167.a names', () => { expect(SHOPS.length).toBeGreaterThanOrEqual(24); expect(new Set(SHOPS.map(s => s.toLowerCase())).size).toBe(SHOPS.length); for (const s of SHOPS) { expect(s.length, s).toBeLessThanOrEqual(12); expect(s, s).toMatch(/^[A-Z][A-Za-z &]+$/); } });
it('EC-1 the smallest phone, lying down', () => { for (const safe of SAFE) for (const pedals of SIDES) { const { boxes } = layout({ w: 480, h: 320, safe, pedals }); expect(boxes.drift.w).toBeGreaterThanOrEqual(44); for (const k in boxes) if (k !== 'drift') expect(apart(boxes.drift, boxes[k]), k).toBe(true); } });
it('EC-2 another size, another place', () => { const a = layout({ w: 844, h: 390, pedals: 'left' }).boxes.drift, b = layout({ w: 390, h: 844, pedals: 'left' }).boxes.drift; expect(a.x + a.w).toBeLessThanOrEqual(844); expect(b.x + b.w).toBeLessThanOrEqual(390); expect(b).not.toEqual(a); });
