// FEAT-017. Touch buttons on every screen size, and what a phone loads and draws.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { layout, pressed, touchChoice } from '../../js/touch.js';
import * as quality from '../../js/quality.js';

const SCREENS = [[320, 480], [360, 640], [390, 844], [430, 932], [480, 320], [568, 320], [640, 360], [844, 390], [932, 430], [768, 1024], [1180, 820]];
const SAFE = [{ l: 0, r: 0, t: 0, b: 0 }, { l: 47, r: 47, t: 0, b: 21 }, { l: 0, r: 0, t: 47, b: 34 }];
const DRIVE = ['left', 'right', 'brake', 'gas'], OTHERS = ['pause', 'view', 'console', 'lights', 'horn', 'hand', 'radio', 'recover'];
const each = f => { for (const [w, h] of SCREENS) for (const safe of SAFE) for (const swap of [false, true]) f(layout({ w, h, safe, swap }), { w, h, safe, swap, name: `${w}x${h} ${JSON.stringify(safe)} ${swap}` }); };
const mid = b => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
const apart = (a, b) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;

describe('REQ-056 two thumbs', () => {
  it('REQ-056.a arrows left, pedals right', () => each(({ boxes }, { w, h, safe, swap, name }) => {
    expect(Object.keys(boxes), name).toEqual(expect.arrayContaining(DRIVE));
    for (const k of DRIVE) {
      const b = boxes[k], leftSide = ['left', 'right'].includes(k) !== swap;
      expect(Math.min(b.w, b.h), `${name} ${k}`).toBeGreaterThanOrEqual(64);
      expect(mid(b).x < w / 2, `${name} ${k}`).toBe(leftSide);
      expect(mid(b).y, `${name} ${k}`).toBeGreaterThan(h / 2);
      expect(b.x, name).toBeGreaterThanOrEqual(safe.l); expect(b.x + b.w, name).toBeLessThanOrEqual(w - safe.r); expect(b.y + b.h, name).toBeLessThanOrEqual(h - safe.b);
    }
    expect(boxes.left.x, name).toBeLessThan(boxes.right.x);
  }));
  it('REQ-056.b two fingers, and sliding between arrows', () => {
    const { boxes } = layout({ w: 844, h: 390 }), on = k => mid(boxes[k]);
    expect(pressed([on('left'), on('gas')], boxes).sort()).toEqual(['gas', 'left']);
    const from = on('left'), to = on('right');
    let last = null;
    for (let i = 0; i <= 40; i++) {
      const now = pressed([{ x: from.x + (to.x - from.x) * i / 40, y: from.y }], boxes);
      expect(now.length, `step ${i}`).toBe(1);
      if (last === 'right') expect(now[0]).toBe('right');
      last = now[0];
    }
    expect(last).toBe('right');
  });
  it('REQ-056.c far off lets go', () => {
    const { boxes } = layout({ w: 844, h: 390 });
    expect(pressed([mid(boxes.gas)], boxes)).toEqual(['gas']);
    expect(pressed([{ x: 422, y: 200 }], boxes)).toEqual([]);
  });
});

describe('REQ-057 the rest', () => {
  it('REQ-057.a along the top without overlaps', () => each(({ boxes, speed }, { w, h, safe, name }) => {
    expect(Object.keys(boxes), name).toEqual(expect.arrayContaining(OTHERS));
    const all = [...Object.entries(boxes), ['speed', speed]];
    for (const k of OTHERS) {
      const b = boxes[k];
      expect(Math.min(b.w, b.h), `${name} ${k}`).toBeGreaterThanOrEqual(44);
      expect(b.y + b.h, `${name} ${k}`).toBeLessThanOrEqual(h * 0.4 + 1);
      expect(b.y, `${name} ${k}`).toBeGreaterThanOrEqual(safe.t); expect(b.x, `${name} ${k}`).toBeGreaterThanOrEqual(safe.l); expect(b.x + b.w, `${name} ${k}`).toBeLessThanOrEqual(w - safe.r);
    }
    expect(speed.w * speed.h, name).toBeGreaterThan(1000);
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) expect(apart(all[i][1], all[j][1]), `${name} ${all[i][0]} over ${all[j][0]}`).toBe(true);
  }));
});

describe('REQ-058 less for a phone', () => {
  it('REQ-058.a starts light', () => {
    const { Governor, GRAPHICS } = quality, start = o => new Governor(o).level;
    expect(start({ mode: 'auto' }).id).toBe('quality');
    expect(start({ mode: 'auto', phone: true }).cost).toBeLessThanOrEqual(GRAPHICS.balanced.cost);
    expect(start({ mode: 'ultra', phone: true }).id).toBe('ultra');
  });
  it('REQ-058.b loads fewer traffic cars', () => {
    const ids = fs.readdirSync('assets').filter(f => /^t_.*\.glb$/.test(f)).map(f => f.slice(0, -4)), size = list => list.reduce((n, id) => n + fs.statSync(`assets/${id}.glb`).size, 0);
    const pick = quality.trafficFor?.(ids, true) ?? ids;
    expect(quality.trafficFor?.(ids, false) ?? []).toEqual(ids);
    expect(pick.length).toBeGreaterThanOrEqual(4);
    expect(size(pick)).toBeLessThanOrEqual(size(ids) / 2);
    expect(pick.every(id => ids.includes(id))).toBe(true);
  });
});

describe('edge cases', () => {
  it('EC-1 old fingers press nothing', () => {
    const wide = layout({ w: 844, h: 390 }).boxes, tall = layout({ w: 390, h: 844 }).boxes;
    expect(pressed([mid(wide.gas)], wide)).toEqual(['gas']);
    // Turning the screen lifts every finger, so the game asks again with none.
    expect(pressed([], tall)).toEqual([]);
  });
  it('EC-2 arrows once, then the player decides', () => {
    expect(touchChoice({ touch: 'drag' })).toBe('buttons');
    expect(touchChoice({ touch: 'drag', touchChosen: true })).toBe('drag');
    expect(touchChoice({})).toBe('buttons');
    expect(touchChoice({ touch: 'nonsense', touchChosen: true })).toBe('buttons');
  });
});
