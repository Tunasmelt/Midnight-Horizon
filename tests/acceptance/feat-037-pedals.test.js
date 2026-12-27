// FEAT-037. Arrows and pedals together on the left, on every screen size.
import { describe, it, expect } from 'vitest';
import * as touch from '../../js/touch.js';

const { layout, pressed } = touch, SCREENS = [[320, 480], [360, 640], [390, 844], [430, 932], [480, 320], [568, 320], [640, 360], [844, 390], [932, 430], [768, 1024], [1180, 820]], SAFE = [{ l: 0, r: 0, t: 0, b: 0 }, { l: 47, r: 47, t: 0, b: 21 }, { l: 0, r: 0, t: 47, b: 34 }], DRIVE = ['left', 'right', 'brake', 'gas'];
const each = f => { for (const [w, h] of SCREENS) for (const safe of SAFE) f(layout({ w, h, safe, pedals: 'left' }), { w, h, safe, name: `${w}x${h} ${JSON.stringify(safe)}` }); };
const mid = b => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 }), apart = (a, b) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;

describe('REQ-117 all on the left', () => {
  it('REQ-117.a in the left half, big, and clear of each other', () => each(({ boxes, speed }, { w, h, safe, name }) => {
    for (const k of DRIVE) { const b = boxes[k]; expect(Math.min(b.w, b.h), `${name} ${k}`).toBeGreaterThanOrEqual(60); expect(mid(b).x, `${name} ${k}`).toBeLessThan(w / 2); expect(b.x).toBeGreaterThanOrEqual(safe.l); expect(b.y + b.h, `${name} ${k}`).toBeLessThanOrEqual(h - safe.b); }
    const all = [...Object.entries(boxes), ['speed', speed]]; for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) expect(apart(all[i][1], all[j][1]), `${name} ${all[i][0]} over ${all[j][0]}`).toBe(true);
  }));
  it('REQ-117.b one thumb for two', () => each(({ boxes }, { name }) => {
    for (const p of ['gas', 'brake']) for (const a of ['left', 'right']) { expect(pressed([mid(boxes[p])], boxes), name).toEqual([p]); expect(pressed([mid(boxes[a])], boxes), name).toEqual([a]); }
    // Go stands above one arrow and brake above the other; the thumb rests on the line between them.
    for (const p of ['gas', 'brake']) { const b = boxes[p], under = ['left', 'right'].find(a => Math.abs(mid(boxes[a]).x - mid(b).x) < 2), y = (b.y + b.h + boxes[under].y) / 2; expect(pressed([{ x: mid(b).x, y }], boxes).sort(), `${name} ${p}`).toEqual([p, under].sort()); }
    // Go with the other arrow: the thumb slides to the corner where all four meet.
    const g = boxes.gas, corner = { x: (boxes.left.x + boxes.left.w + boxes.right.x) / 2, y: (g.y + g.h + boxes.left.y) / 2 }; expect(pressed([corner], boxes)).toHaveLength(2);
  }));
  it('REQ-117.c left at first, and a choice is kept', () => { const c = touch.pedalChoice; expect(c({})).toBe('left'); expect(c({ swap: true })).toBe('swap'); for (const p of ['left', 'right', 'swap']) { expect(c({ pedals: p })).toBe(p); expect(c({ pedals: p, swap: true })).toBe(p); } });
});
it('EC-1 anything else becomes left', () => { for (const v of ['up', 3, null, {}, '']) expect(touch.pedalChoice({ pedals: v })).toBe('left'); expect(touch.pedalChoice(null)).toBe('left'); });
