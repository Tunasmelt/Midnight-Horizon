// FEAT-001. The benchmark run without graphics: its sums, and that it is the same drive every time.
import { describe, it, expect } from 'vitest';
import { PLAN, SECONDS, Bench, summary } from '../../js/bench.js';
import { BIOMES } from '../../js/world.js';

const many = (n, ms) => Array(n).fill(ms);
/** Drives a whole run with even frames and writes down what it asked for and how long each place was measured. */
const run = (ms = 1000 / 60) => { const b = new Bench(), scenes = [], spent = {}; let end = null; for (let i = 0; i < 60 * 200 && !end; i++) { for (const n of b.frame(ms) || []) { if (n.type === 'scene') scenes.push(n.scene); if (n.type === 'end') end = n; } if (b.counting) spent[b.scene.place] = (spent[b.scene.place] || 0) + ms / 1000; } return { scenes, spent, end }; };

describe('REQ-001 the sums', () => {
  it('REQ-001.a average, median and the slowest hundredth', () => {
    const s = summary([...many(198, 10), 40, 60], 16.7); expect(s.fps).toBeCloseTo(200 / 2.08, 1); expect(s.median).toBe(10); expect(s.low).toBeCloseTo(1000 / 50, 5); expect(s.frames).toBe(200);
    expect(summary([30, 10, 20], 16.7).median).toBe(20); expect(summary([10, 20], 16.7).median).toBe(15);
  });
  it('REQ-001.b within or over the frame budget', () => { expect(summary(many(50, 16.7), 16.7).verdict).toBe('within budget'); expect(summary(many(50, 16.8), 16.7).verdict).toBe('over budget'); expect(summary([...many(50, 12), 300], 16.7).verdict).toBe('within budget'); });
});
describe('REQ-002 the same drive', () => {
  it('REQ-002.a every place once, ten seconds each', () => { const { scenes, spent, end } = run(); expect(SECONDS).toBe(10); expect(scenes.map(s => s.place).sort()).toEqual(BIOMES.map(b => b.id).sort()); for (const b of BIOMES) expect(Math.abs(spent[b.id] - 10), b.id).toBeLessThan(.05); expect(end.results.map(r => r.place)).toEqual(PLAN.map(p => p.place)); });
  it('REQ-002.b twice the same', () => { const a = run(), b = run(25); expect(a.scenes).toEqual(b.scenes); for (const s of a.scenes) for (const k of ['seed', 'car', 'view', 'weather', 'hour', 's', 'v']) expect(s[k], k).toBeDefined(); });
});
describe('edge cases', () => {
  it('EC-1 nothing measured', () => { const s = summary([], 16.7); expect(s.verdict).toBe('no data'); for (const v of Object.values(s)) if (typeof v === 'number') expect(Number.isFinite(v)).toBe(true); });
  it('EC-2 a hidden tab is left out and counted', () => { const s = summary([...many(100, 10), 501, 9000], 16.7); expect(s.frames).toBe(100); expect(s.away).toBe(2); expect(s.fps).toBeCloseTo(100, 5); });
});
