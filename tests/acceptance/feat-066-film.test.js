// FEAT-066. Replay, photos and the lag test.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { Reel, KEEPS, SHOTS, between, shotAt } from '../../js/reel.js';
import { Lag, STAGES, SECONDS, SETTLE, judge, report, straightOn, sum } from '../../js/lag.js';
const page = fs.readFileSync('index.html', 'utf8'), a = {}, b = {}, reel = sec => { const R = new Reel(); for (let t = 0; t < sec; t += 1 / 60) R.run(1 / 60, () => ({ me: { x: t * 10, s: 0, yaw: 3.1 + t * .1 }, cars: new Map([[a, { x: t, s: 5, yaw: 0, T: a }], ...(t > 2 ? [[b, { x: 0, s: 0, yaw: 0, T: b }]] : [])]), folk: new Map(), riders: new Map() })); return R; };
describe('REQ-198 replay', () => {
  it('REQ-198.a keeps the last twenty seconds and shows any moment of them evenly', () => { const R = reel(60); expect(R.length).toBeGreaterThan(KEEPS - .5); expect(R.length).toBeLessThan(KEEPS + .5); let was = R.at(0).me.x; for (let t = .02; t < R.length; t += .02) { const x = R.at(t).me.x; expect(x - was).toBeGreaterThan(.1); expect(x - was).toBeLessThan(.3); was = x; } });
  it('REQ-198.b turns the short way round, does not slide what has jumped, and keeps who it is', () => { const m = between({ x: 0, s: 0, yaw: 3.1 }, { x: 0, s: 0, yaw: -3.1 }, .5); expect(Math.abs(Math.sin(m.yaw))).toBeLessThan(.02); expect(between({ x: 0, s: 0, yaw: 0 }, { x: 300, s: 0, yaw: 0 }, .5).x).toBe(0); const R = reel(4); expect(R.at(1).cars.length).toBe(1); expect(R.at(3.5).cars.map(c => c.T)).toEqual([a, b]); });
  it('REQ-198.c its cameras change every few seconds and use every kind', () => { const seen = new Set(); for (let t = 0; t < 40; t += .5) { expect(shotAt(t)).toBe(shotAt(t)); seen.add(shotAt(t)); } expect(seen).toEqual(new Set(SHOTS)); });
});
it('REQ-199.a photo mode has lens, tilt, looks and a button that saves the picture', () => { for (const id of ['pFilm', 'fmPlay', 'fmTime', 'fmLens', 'fmTilt', 'fmLook', 'fmSave', 'fmHide', 'fmDone']) expect(page, id).toContain(`id="${id}"`); });
describe('REQ-200 the lag test', () => {
  const run = f => { const L = new Lag(), said = []; for (let k = 0; k < 1e5; k++) { const n = L.frame(f(L.stage?.id)); if (n) said.push(n); if (n?.type === 'end') return { L, said, results: n.results }; } };
  it('REQ-200.a one tap runs four drives and ends by itself', () => { const { said, results } = run(() => 16); expect(said.map(n => n.type)).toEqual([...STAGES.map(() => 'stage'), 'end']); expect(results.map(r => r.id)).toEqual(['usual', 'small', 'empty', 'night']); for (const r of results) expect(r.fps).toBeGreaterThan(58); expect((SECONDS + SETTLE) * STAGES.length).toBeLessThan(40); expect(page).toContain('id="lagGo"'); });
  it('REQ-200.b says what is slow and what helps', () => {
    const J = (f, o) => judge(run(f).results, o); expect(J(() => 15, { mode: 'balanced' })).toMatchObject({ smooth: true, mode: null }); expect(J(s => (s === 'small' ? 14 : 34), { mode: 'quality' })).toMatchObject({ smooth: false, mode: 'balanced', traffic: null }); expect(J(s => (s === 'empty' ? 14 : 34), { mode: 'quality' })).toMatchObject({ mode: null, traffic: .5 }); expect(J(() => 60, { mode: 'performance' })).toMatchObject({ fps: 30 });
  });
  it('REQ-200.c the result can be sent as text', () => { const t = report(run(() => 20).results, 'Some phone'); expect(t.split('\n').length).toBe(5); expect(t).toContain('Some phone'); expect(t).toContain('50 a second'); });
  it('REQ-200.d the car drives itself and stops for whoever is ahead', () => { expect(straightOn({ x: 2, yaw: 0, v: 5 }, 0).steer).toBeLessThan(0); expect(straightOn({ x: 0, yaw: .3, v: 5 }, 0).steer).toBeLessThan(0); expect(straightOn({ x: 0, yaw: 0, v: 10 }, 0, 8)).toMatchObject({ thr: 0, brk: .8 }); expect(straightOn({ x: 0, yaw: 0, v: 5 }, 0).thr).toBeGreaterThan(0); });
});
it('EC-1 a reel with nothing in it shows nothing', () => { const R = new Reel(); expect(R.at(3)).toBe(null); expect(R.length).toBe(0); expect(sum([])).toBe(null); });
it('EC-2 a hidden tab does not spoil the lag test', () => { const L = new Lag(); L.frame(16); for (let k = 0; k < 300; k++) L.frame(16); L.frame(9000); expect(L.list.every(v => v < 500)).toBe(true); });
