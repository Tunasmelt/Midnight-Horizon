import { describe, it, expect } from 'vitest';
import { Marks } from '../../js/marks.js';
import { rubber } from '../../js/wheels.js';
import { newDrive, stepDrive, DRIVE, setupFor } from '../../js/drive.js';

const road = () => new Marks({ add() {} });
const at = (s, x = 6, a = 1) => ({ RL: { s, x, a, w: 0.17 } });
const live = m => { let n = 0; for (let i = 1; i < m.info.array.length; i += 12) if (m.info.array[i]) n++; return n; };
const drive = (m, from, to, snow = 0) => { for (let s = from; s <= to; s += 0.5) m.update(1 / 60, s, at(s), snow); };

describe('marks on the road', () => {
  it('sends every mark again after a clean-up, then only the new ones', () => {
    const m = road();
    drive(m, 0, 5); m.mesh.onAfterRender();
    drive(m, 5.5, 6); expect(m.info.updateRanges.length).toBeGreaterThan(0);
    m.clear(); drive(m, 0, 5);
    expect(m.info.updateRanges).toEqual([]);
  });
  it('does not join two places when the car is set down somewhere else', () => {
    const m = road();
    drive(m, 0, 5); const before = live(m);
    m.lift(); m.update(1 / 60, 5.4, at(5.4, 8.5), 0);
    expect(live(m)).toBe(before);
  });
  it('keeps snow tracks as snow tracks when the car leaves the snow', () => {
    const m = road();
    drive(m, 0, 5, 1); const first = m.info.array[1];
    drive(m, 5.5, 9, 0);
    expect(first).toBeLessThan(0);
    expect(m.info.array[1]).toBe(first);
    expect(Math.max(...m.info.array.filter((_, i) => i % 3 === 1))).toBeGreaterThan(0);
  });
  it('keeps the marks where they are on a very long drive', () => {
    const m = road();
    drive(m, 0, 5); m.from = -19990; for (let i = 2; i < m.pos.array.length; i += 3) m.pos.array[i] -= 19990;
    const seen = () => m.pos.array[2] - m.from, was = seen(), n = live(m);
    drive(m, 15, 20);
    expect(m.from).toBeGreaterThan(0);
    expect(seen()).toBeCloseTo(was, 1);
    expect(live(m)).toBeGreaterThanOrEqual(n);
  });
});

describe('backing up on full lock', () => {
  it.each(Object.keys(DRIVE))('%s leaves no marks', car => {
    const d = newDrive(car), setup = setupFor(car); let worst = 0;
    for (let t = 0; t < 600; t++) {
      stepDrive(d, { thr: 0, brk: 1, steer: 1, hand: false }, { grip: 1, curve: 0, slope: 0 }, setup, {}, 1 / 120);
      for (const tread of [d.treadF, d.treadR]) worst = Math.max(worst, rubber({ v: d.v, tread, slip: d.slip }));
    }
    expect(d.v).toBeLessThan(-1);
    expect(worst).toBeLessThan(0.03);
  });
});
