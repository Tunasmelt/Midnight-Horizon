// FEAT-010. Walking along the cars and moving round one, without graphics.
import { describe, it, expect } from 'vitest';
import { Carousel, Orbit } from '../../js/carousel.js';

const DT = 1 / 60, rest = c => { for (let i = 0; i < 240; i++) c.update(DT); };

describe('REQ-035 choosing', () => {
  it('REQ-035.a goes round the end the short way', () => {
    const c = new Carousel(8, 7);
    c.go(1);
    expect(c.index).toBe(0);
    let far = 0;
    for (let i = 0; i < 240; i++) { c.update(DT); far = Math.max(far, Math.abs(c.offset(0))); }
    expect(far).toBeLessThanOrEqual(1);
    for (let i = 0; i < 8; i++) c.go(1);
    expect(c.index).toBe(0);
    c.go(-1);
    expect(c.index).toBe(7);
  });
  it('REQ-035.b always stops on the chosen car', () => {
    const c = new Carousel(8, 0);
    for (const d of [1, 1, 1, -1, 1, 1, -1, -1, -1, 1, 1]) { c.go(d); c.update(DT); c.update(DT); }
    rest(c);
    expect(Math.abs(c.offset(c.index))).toBeLessThan(0.002);
    expect(c.index).toBe(3);
  });
});

describe('REQ-036 looking', () => {
  it('REQ-036.a circles freely inside safe limits', () => {
    const o = new Orbit({ length: 5, width: 2, height: 1.5, room: 9 });
    let seed = 5, turned = 0;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 3000; i++) {
      o.drag(60, (rnd() - 0.5) * 400);
      o.zoom(rnd() < 0.5 ? 1.4 : 0.7);
      o.update(DT);
      const [x, y, z] = o.eye();
      expect(Number.isFinite(x + y + z)).toBe(true);
      expect(y).toBeGreaterThan(0.15);
      expect(Math.hypot(x, z)).toBeLessThan(9);
      expect(Math.abs(x) > 1.05 || Math.abs(z) > 2.55 || y > 1.55, `${x.toFixed(2)} ${y.toFixed(2)} ${z.toFixed(2)}`).toBe(true);
      turned = Math.max(turned, Math.abs(o.yaw));
    }
    expect(turned).toBeGreaterThan(Math.PI * 2);
  });
});

describe('edge cases', () => {
  it('EC-1 steps past an empty stand', () => {
    const c = new Carousel(3, 0);
    c.go(1); rest(c); c.go(1); rest(c);
    expect(c.index).toBe(2);
    expect(Math.abs(c.offset(2))).toBeLessThan(0.002);
  });
});
