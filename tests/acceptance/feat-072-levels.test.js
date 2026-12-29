// FEAT-072. Levels: what one does earns points, a level brings money and opens something, and nothing takes points away.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import * as S from '../../js/settings.js';
const js = import.meta.glob('../../js/*.js'), L = (await js['../../js/level.js']?.()) ?? {}, page = fs.readFileSync('index.html', 'utf8');
describe('REQ-218 points and levels', () => {
  it('REQ-218.a every level asks a little more, up to the last', () => { for (let n = 1; n < L.MAX - 1; n++) expect(L.need(n + 1)).toBeGreaterThan(L.need(n)); expect(L.levelOf(0)).toMatchObject({ n: 1, into: 0 }); expect(L.levelOf(L.need(1))).toMatchObject({ n: 2, into: 0 }); expect(L.levelOf(1e9)).toMatchObject({ n: L.MAX, part: 1 }); });
  it('REQ-218.b driving, passing, jobs, events, stages and the police all count', () => { for (const k of ['km', 'pass', 'job', 'finish', 'win', 'stage', 'escape', 'wreck', 'smash']) { const C = L.cleanCareer(null), was = C.xp; expect(L.gain(C, k).points, k).toBeGreaterThan(0); expect(C.xp).toBeGreaterThan(was); } });
  it('REQ-218.c nothing takes points away', () => { const C = L.cleanCareer({ xp: 500 }); for (const n of [-1, 0, NaN, Infinity]) L.gain(C, 'km', n); for (const k of ['crash', 'hit', 'constructor', 'lost']) L.gain(C, k); expect(C.xp).toBe(500); expect(Math.min(...Object.values(L.WORTH))).toBeGreaterThan(0); });
  it('REQ-218.d a level opens parts and looks, and says what comes next', () => { expect(L.opens(2)).toContain('Front splitter'); expect(L.ahead(1).n).toBe(2); expect(L.bonus(5)).toBeGreaterThan(L.bonus(2)); });
});
describe('REQ-219 goals', () => {
  it('REQ-219.a three goals at a time; a met one pays and makes room for another', () => { const C = L.cleanCareer(null), g = C.goals[0], got = L.gain(C, L.GOALS[g.id].what, g.need); expect(got.met.length).toBe(1); expect(got.met[0].prize).toBeGreaterThan(0); expect(C.goals.length).toBe(3); expect(new Set(C.goals.map(q => q.id)).size).toBe(3); expect(C.goals.some(q => q.id === g.id)).toBe(false); });
  it('REQ-219.b higher levels ask for more', () => { expect(Object.keys(L.GOALS || {}).length).toBeGreaterThan(5); for (const id in L.GOALS) expect(L.asks(id, 30)).toBeGreaterThan(L.asks(id, 1)); });
});
it('REQ-220.a the menu and the pause page lead to the level page', () => { for (const id of ['careerBtn', 'pLevel', 'career', 'crGoals', 'crCars', 'crPays']) expect(page, id).toContain(`id="${id}"`); });
it('EC-1 who played before does not start from nothing', () => { expect(S.cleanSettings({ km: 20, deeds: { win: 2 } }).career.xp).toBeGreaterThan(600); expect(S.cleanSettings({}).career.xp).toBe(0); });
it('EC-2 damaged points are cleaned', () => { for (const bad of [null, 5, 'x', { xp: -3 }, { xp: NaN }, { goals: [{ id: 'far', need: -1 }, { id: 'nope' }] }]) { const C = L.cleanCareer(bad); expect(C.xp).toBe(0); expect(C.goals.length).toBe(3); } expect(S.KEPT).toContain('career'); });
it('EC-3 of two open tabs the one with more points stays', () => { const C = L.cleanCareer({ xp: 100 }); expect(L.further(C, { xp: 50 }).xp).toBe(100); expect(L.further(C, { xp: 900 }).xp).toBe(900); });
