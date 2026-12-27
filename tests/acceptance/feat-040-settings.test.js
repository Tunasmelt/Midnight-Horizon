// FEAT-040. Every setting in one place, always valid, and easy to put back.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { PAGES, FIELDS, KEPT, defaults, cleanSettings, resetPage } from '../../js/settings.js';
import { MIXES } from '../../js/light.js';

const LISTS = { car: ['sedan', 'cab'], place: ['route', 'neon', 'mesa', 'bridge'], hour: ['auto', 'day', 'night'], weather: ['auto', 'rain', 'snow'], style: ['auto', 'modern', 'ps2'], station: ['lowlight', 'salt'], paints: 6 }, clean = (s, o) => cleanSettings(s, { ...LISTS, ...o }), page = fs.readFileSync('index.html', 'utf8');
describe('REQ-123 one place', () => {
  it('REQ-123.a five pages, each setting on one', () => {
    expect(Object.keys(PAGES)).toEqual(['drive', 'controls', 'world', 'picture', 'sound']); const all = Object.values(PAGES).flatMap(p => p.keys); expect(new Set(all).size).toBe(all.length);
    for (const k of Object.keys(defaults())) expect(all.includes(k) !== KEPT.includes(k), k).toBe(true); for (const k of all) expect(Object.keys(defaults()), k).toContain(k);
  });
  it('REQ-123.b each control once, where it belongs', () => {
    const parts = Object.fromEntries(page.split(/<div id="tab-/).slice(1).map(t => [t.slice(0, t.indexOf('"')), t])); expect(Object.keys(parts)).toEqual([...Object.keys(PAGES), 'credits']);
    for (const [id, key] of Object.entries(FIELDS)) { expect(page.split(`id="${id}"`).length - 1, id).toBe(1); const home = Object.keys(PAGES).find(p => PAGES[p].keys.includes(key)); expect(home, `${id} ${key}`).toBeTruthy(); expect(parts[home].includes(`id="${id}"`), `${id} on ${home}`).toBe(true); }
    for (const [, id] of page.split('id="settings"')[1].split('id="tab-credits"')[0].matchAll(/<(?:input|select)\b[^>]*\bid="(s[A-Z]\w*)"/g)) expect(FIELDS, id).toHaveProperty(id);
  });
});
describe('REQ-124 kept, checked, put back', () => {
  it('REQ-124.a always valid', () => {
    const usual = clean({}); expect(usual).toEqual({ ...defaults(), ...usual }); for (const k of Object.keys(defaults())) expect(usual[k], k).toBeDefined();
    for (const bad of [null, NaN, 'nonsense', -99, 1e9, {}, [], () => 1]) { const s = clean(Object.fromEntries(Object.keys(defaults()).map(k => [k, bad]))); for (const k of ['vol', 'lanes', 'traffic', 'look', 'hudSize']) expect(Number.isFinite(s[k]), `${k} from ${bad}`).toBe(true); expect(LISTS.place).toContain(s.place); expect(LISTS.hour).toContain(s.hour); expect(LISTS.weather).toContain(s.weather); expect(LISTS.style).toContain(s.style); expect(typeof s.shake).toBe('boolean'); expect(s.lanes).toBeGreaterThanOrEqual(2); expect(s.lanes).toBeLessThanOrEqual(9); expect(s.vol).toBeLessThanOrEqual(1); expect(clean(s)).toEqual(s); }
    const good = { vol: .3, lanes: 5, place: 'mesa', hour: 'night', gauge: 'digital', light: MIXES.matt.values, hud: 'minimal', wide: false, unit: 'mph', fps: 30, pedals: 'swap' }; expect(clean(good)).toMatchObject(good);
  });
  it('REQ-124.b one page at a time', () => {
    const own = clean({ vol: .1, lanes: 3, light: MIXES.glossy.values, shake: false, hudSize: 1.4, dead: .3, traffic: 1.7, km: 812 }), was = structuredClone(own); resetPage(own, 'picture'); expect(own.light).toEqual(MIXES.calm.values); expect(own.shake).toBe(true); for (const k of Object.keys(was)) if (!PAGES.picture.keys.includes(k)) expect(own[k], k).toEqual(was[k]);
    for (const p of Object.keys(PAGES)) resetPage(own, p); expect(own).toEqual({ ...clean({}), km: 812 }); expect(resetPage(own, 'nowhere')).toEqual(own);
  });
});
it('EC-1 older saves', () => { const s = clean({ motion: false, swap: true, touch: 'drag' }); expect(s.tech.motionBlur).toBe(false); expect(s.pedals).toBe('swap'); expect(s.motion).toBeUndefined(); expect(s.swap).toBeUndefined(); expect(s.touch).toBe('buttons'); });
it('EC-2 less motion', () => { const s = clean({}, { still: true }); expect(s.shake).toBe(false); expect(s.tech.motionBlur).toBe(false); expect(clean({ shake: true }, { still: true }).shake).toBe(true); });
