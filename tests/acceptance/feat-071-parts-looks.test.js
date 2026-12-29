// FEAT-071. Parts one sees and feels, looks for each car, and a setting that opens them all.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import * as P from '../../js/purse.js';
import * as S from '../../js/settings.js';
import { setupFor } from '../../js/drive.js';
const js = import.meta.glob('../../js/*.js'), D = (await js['../../js/dress.js']?.()) ?? {}, page = fs.readFileSync('index.html', 'utf8'), NEW = ['splitter', 'pipes', 'low', 'rack', 'scoop', 'bar', 'wide'];
describe('REQ-215 parts one sees and feels', () => {
  it('REQ-215.a seven new parts can be seen, and each of them does something', () => {
    const base = setupFor('sedan'), none = P.extras([]);
    for (const k of NEW) { expect(P.PARTS[k].look, k).toBeTruthy(); expect(JSON.stringify([P.tuned(base, [k]), P.extras([k])]), k).not.toBe(JSON.stringify([base, none])); }
  });
  it('REQ-215.b better ones open with the level', () => { for (const k of NEW) expect(P.PARTS[k].level, k).toBeGreaterThan(1); expect(P.reached('wide', 1)).toBe(false); expect(P.reached('wide', P.PARTS.wide.level)).toBe(true); expect(P.reached('wing', 1)).toBe(true); });
});
describe('REQ-216 looks for each car', () => {
  it('REQ-216.a finish, wheels, windows, stripes, underglow and flame can be chosen, each car by itself', () => { const d = {}; expect(Object.keys(D.DRESS)).toEqual(['finish', 'rims', 'tint', 'stripes', 'glow', 'flame']); for (const g in D.DRESS) expect(D.wear(d, 'sedan', g, Object.keys(D.DRESS[g].list).at(-1))).toBe(true); expect(D.lookOf(d, 'sedan').rims).toBe('gold'); expect(D.lookOf(d, 'cab').rims).toBe('own'); });
  it('REQ-216.b a look above the level stays shut', () => { const d = {}; expect(D.wear(d, 'sedan', 'rims', 'gold', 2)).toBe(false); expect(d).toEqual({}); expect(D.wear(d, 'sedan', 'rims', 'gold', 9)).toBe(true); });
  it('REQ-216.c any colour can be the car\'s own', () => { const d = {}; expect(D.tone(d, 'sedan', '#FF8800')).toBe(true); expect(D.lookOf(d, 'sedan').colour).toBe('#ff8800'); expect(D.light('#ffffff')).toEqual([1, 1, 1]); D.tone(d, 'sedan', ''); expect(D.lookOf(d, 'sedan').colour).toBe(''); });
});
describe('REQ-217 everything can be opened at once', () => {
  it('REQ-217.a a setting opens all parts and looks, and words lead to it', () => { expect(page).toMatch(/data-pin="custom" data-city="custom"/); expect(S.cleanSettings({}).custom).toBe('earn'); expect(S.cleanSettings({ custom: 'all' }).custom).toBe('all'); expect(S.findSettings('unlock customization')).toContain('custom'); expect(S.findSettings('parts')).toContain('custom'); });
  it('REQ-217.b then a part costs nothing, and it stays when the setting is turned back', () => { const p = P.cleanPurse(null); expect(P.press(p, 'sedan', 'wide')).toBe('poor'); expect(P.press(p, 'sedan', 'wide', true)).toBe('bought'); expect(p.cash).toBe(0); expect(P.press(p, 'sedan', 'wide')).toBe('off'); expect(P.press(p, 'sedan', 'wide')).toBe('on'); });
});
it('EC-1 damaged looks are cleaned, and good ones kept', () => { expect(D.cleanDress({ sedan: { rims: 'gold', finish: 'gone', colour: 'red' }, 'x"': { rims: 'gold' }, cab: 5 })).toEqual({ sedan: { rims: 'gold' } }); for (const bad of [null, 5, 'x', []]) expect(D.cleanDress(bad)).toEqual({}); expect(S.KEPT).toContain('dress'); });
