// FEAT-047. Sound files, engine layers, levels and distance.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { NEEDED, pickFile, layers, hearing, LEVELS, ducked } from '../../js/samples.js';
import { GARAGE } from '../../js/car.js';
import { PAGES } from '../../js/settings.js';

const book = () => JSON.parse(fs.readFileSync('assets/sfx/list.json', 'utf8'));
describe('REQ-137 files', () => {
  it('REQ-137.a there, free, small', () => { const L = book().sounds; expect(NEEDED.length).toBeGreaterThan(20); let size = 0; for (const n of NEEDED) { expect(L[n]?.length, n).toBeGreaterThan(0); for (const f of L[n]) { expect(fs.existsSync(`assets/sfx/${f.file}.mp3`), f.file).toBe(true); expect(f.licence, f.file).toMatch(/^(CC0|Own)/); expect(f.from, f.file).toBeTruthy(); } } for (const f of fs.readdirSync('assets/sfx')) size += fs.statSync(`assets/sfx/${f}`).size; expect(size).toBeLessThan(4e6); expect(fs.readFileSync('CREDITS.md', 'utf8')).toContain('assets/sfx'); expect(fs.readFileSync('index.html', 'utf8')).not.toMatch(/assets\/sfx\/\w+\.mp3/); });
  it('REQ-137.b engine layers', () => { const G = Object.values(GARAGE ?? {}); expect(G.length).toBeGreaterThan(16); for (const C of G) for (let r = 0; r <= 1.0001; r += .01) for (const thr of [0, .5, 1]) { const l = layers(C.eng, r, thr); expect(l.length).toBeGreaterThan(0); const loud = l.reduce((n, q) => n + q.gain * q.gain, 0); expect(Math.abs(loud - 1), `${C.name} ${r}`).toBeLessThan(.05); for (const q of l) if (q.gain > .05) { expect(q.speed, `${C.name} ${r}`).toBeGreaterThanOrEqual(.5); expect(q.speed, `${C.name} ${r}`).toBeLessThanOrEqual(2); } } });
  it('REQ-137.c never the same twice', () => { const list = book().sounds['crash.hard']; expect(list.length).toBeGreaterThan(1); let was = null; for (let i = 0; i < 60; i++) { const f = pickFile('crash.hard', list); expect(f && `${f.file} ${f.speed}`).not.toBe(was); was = `${f.file} ${f.speed}`; expect(f.speed).toBeGreaterThan(.8); expect(f.speed).toBeLessThan(1.25); } });
});
describe('REQ-138 mixed', () => {
  it('REQ-138.a levels, and room for a blast', () => { expect(Object.keys(LEVELS).sort()).toEqual(['effects', 'engine', 'radio', 'road']); for (const k of ['engineVol', 'roadVol', 'fxVol', 'radio']) expect(PAGES.sound.keys).toContain(k); expect(ducked(0)).toBeLessThan(.6); expect(ducked(3)).toBeCloseTo(1, 2); for (let t = .1; t < 3; t += .1) expect(ducked(t)).toBeGreaterThanOrEqual(ducked(t - .1) - 1e-9); });
  it('REQ-138.b far and to the side', () => { const near = hearing(0, 5), far = hearing(0, 120), right = hearing(20, 5), left = hearing(-20, 5); expect(far.gain).toBeLessThan(near.gain / 3); expect(far.dull).toBeLessThan(near.dull); expect(right.pan).toBeGreaterThan(.4); expect(left.pan).toBeLessThan(-.4); expect(hearing(0, 900).gain).toBe(0); });
});
it('EC-1 nothing without files', () => { expect(NEEDED.length).toBeGreaterThan(0); expect(pickFile('crash.hard', [])).toBeNull(); expect(pickFile('crash.hard', undefined)).toBeNull(); });
