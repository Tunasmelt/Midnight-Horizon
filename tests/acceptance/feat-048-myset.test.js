// FEAT-048. A short set of the player's own, and few settings first on every page.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import * as settings from '../../js/settings.js';

const page = fs.readFileSync('index.html', 'utf8'), { PAGES, KEPT, defaults } = settings, clean = s => settings.cleanSettings(s, { car: ['sedan'], paints: 3 }), parts = Object.fromEntries(page.split(/<div id="tab-/).slice(1).map(t => [t.slice(0, t.indexOf('"')), t]));
const pinned = html => [...html.matchAll(/data-pin="(\w+)"/g)].map(m => m[1]);
describe('REQ-139 my set', () => {
  it('REQ-139.a five to seven at first, any may go in', () => { const L = defaults().pins; expect(L.length).toBeGreaterThanOrEqual(5); expect(L.length).toBeLessThanOrEqual(7); expect(KEPT).toContain('pins'); expect(Object.keys(settings.PINS).length).toBeGreaterThan(25); for (const k of L) expect(settings.PINS, k).toHaveProperty(k); for (const k of new Set(Object.values(settings.FIELDS))) expect(settings.PINS, k).toHaveProperty(k); expect(settings.pin(L, L[0])).not.toContain(L[0]); expect(settings.pin(settings.pin(L, L[0]), L[0])).toContain(L[0]); });
  it('REQ-139.b remembered and clean', () => { const all = Object.keys(settings.PINS ?? {}); expect(clean({ pins: ['vol', 'vol', 'nonsense', 7, null, 'radio'] }).pins).toEqual(['vol', 'radio']); expect(clean({ pins: [] }).pins).toEqual([]); expect(clean({ pins: 'vol' }).pins).toEqual(defaults().pins); expect(clean({ pins: all }).pins).toHaveLength(12); expect(settings.pin(all.slice(0, 12), all[12])).toHaveLength(12); });
  it('REQ-139.c one control, never two', () => { const all = pinned(page); expect(all.length).toBeGreaterThan(25); expect(new Set(all).size).toBe(all.length); for (const k of all) expect(settings.PINS, k).toHaveProperty(k); for (const k of Object.keys(settings.PINS)) expect(all, k).toContain(k); });
});
describe('REQ-140 few first', () => {
  it('REQ-140.a seven at most before More', () => { for (const p of Object.keys(PAGES)) { const first = parts[p].replace(/<details class="more"[\s\S]*?<\/details>/g, ''); expect(pinned(first).length, p).toBeGreaterThan(0); expect(pinned(first).length, p).toBeLessThanOrEqual(7); expect(parts[p], p).toContain('<details class="more"'); } });
});
it('EC-1 an empty set', () => { expect(page).toMatch(/id="setEmpty"/); expect(settings.pin(['vol'], 'vol')).toEqual([]); });
