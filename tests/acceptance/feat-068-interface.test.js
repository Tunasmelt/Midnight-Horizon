// FEAT-068. One look for every page, settings that can be found, and pages that open where they should.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import * as settings from '../../js/settings.js';
const page = fs.readFileSync('index.html', 'utf8'), part = id => page.match(new RegExp(`<section id="${id}"[\\s\\S]*?</section>`))[0];
const find = w => settings.findSettings(w);
describe('REQ-205 every setting looks the same', () => {
  it('REQ-205.a a setting is a row: its name first, then its control', () => {
    const labels = [...part('settings').matchAll(/<label\b[^>]*data-pin="(\w+)"[^>]*>([\s\S]*?)<\/label>/g)];
    expect(labels.length).toBeGreaterThan(20);
    for (const [all, key, inside] of labels) { expect(all, key).toMatch(/^<label class="row"/); expect(inside, key).toMatch(/^<b>[^<]+(<small>[^<]+<\/small>)?<\/b><span class="ctl">\s*<(input|select)/); }
  });
});
describe('REQ-206 a setting can be found by a word', () => {
  it('REQ-206.a every setting answers to its own name, and is the first or shares it', () => {
    for (const [key, name] of Object.entries(settings.PINS)) expect(find(name), name).toContain(key);
    expect(find('volume')[0]).toBe('vol'); expect(find('Lane assist')[0]).toBe('assist');
  });
  it('REQ-206.b everyday words lead to the right one', () => {
    for (const [word, key] of [['lag', 'quality'], ['shiny', 'light'], ['mph', 'unit'], ['snow', 'weather'], ['blood', 'people'], ['cops', 'police'], ['music', 'radio'], ['night', 'hour']]) expect(find(word), word).toContain(key);
  });
});
describe('REQ-207 the pause page is in groups', () => {
  it('REQ-207.a keep driving comes first, then this drive, then the game', () => {
    const p = part('pause'), at = id => { const n = p.indexOf(`id="${id}"`); expect(n, id).toBeGreaterThan(0); return n; }, [one, two] = [...p.matchAll(/<nav class="tiles"[\s\S]*?<\/nav>/g)].map(m => m[0]);
    expect(at('resume')).toBeLessThan(p.indexOf('<nav class="tiles"'));
    for (const id of ['pMap', 'pRoad', 'pFilm', 'pCar', 'setupBtn']) expect(one, id).toContain(`id="${id}"`);
    for (const id of ['setBtn2', 'keysBtn', 'quit']) expect(two, id).toContain(`id="${id}"`);
  });
});
describe('REQ-208 pages open where they should', () => {
  it('REQ-208.a the page is on the screen before it is turned to its place', async () => {
    const done = [], { Settings } = await import('../../js/ui/settings.js'), me = { g: { mode: 'drive' }, at: 'mine', sync: () => done.push('sync'), tab: t => done.push(`turn ${t}`), show: s => done.push(`show ${s}`) };
    Settings(class {}).prototype.settings.call(me, true, 'setup');
    expect(done.indexOf('show settings')).toBeGreaterThan(-1); expect(done.indexOf('turn setup')).toBeGreaterThan(done.indexOf('show settings'));
  });
});
it('EC-1 nothing typed is no search, and a word nobody knows finds nothing', () => { for (const w of ['', '   ', null, undefined, '?!']) expect(find(w)).toBe(null); expect(find('zzz')).toEqual([]); });
it('EC-2 more words narrow the search, in any order and any case', () => { expect(find('DOWNTOWN weather')).toEqual(['cityWeather']); expect(find('weather downtown')).toEqual(['cityWeather']); expect(find('lag zzz')).toEqual([]); });
it('EC-3 what is typed is never kept as a setting', () => { expect(Object.keys(settings.defaults())).not.toContain('find'); expect(Object.keys(settings.FIELDS)).not.toContain('setFind'); expect(part('settings')).toMatch(/id="setFind"/); });
