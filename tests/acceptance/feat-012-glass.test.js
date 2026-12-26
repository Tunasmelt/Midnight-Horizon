// FEAT-012. What the places leave on the windscreen, without graphics.
import { describe, it, expect } from 'vitest';
import { Glass, MARKS, glassFor } from '../../js/glass.js';
import { BIOMES } from '../../js/world.js';
import { WEATHER } from '../../js/sky.js';

const places = BIOMES.map(b => b.id), DT = 1 / 60;
const dry = { rain: 0, wipers: false, defog: false };
const settled = (place, weather) => { const g = new Glass(); g.go(place, weather); g.snap(); return g; };
const run = (g, seconds, now) => { for (let t = 0; t < seconds; t += DT) g.step(DT, { ...dry, ...now }); return g; };
const total = m => MARKS.reduce((n, k) => n + m[k], 0);

describe('REQ-041 the glass shows the place', () => {
  it('REQ-041.a leaves different marks in each place', () => {
    const seen = BIOMES.map(b => settled(b.id, b.weather).all);
    seen.forEach(m => expect(total(m)).toBeGreaterThan(0.3));
    for (let i = 0; i < seen.length; i++) for (let j = 0; j < i; j++) {
      const apart = Math.max(...MARKS.map(k => Math.abs(seen[i][k] - seen[j][k])));
      expect(apart, `${places[i]} and ${places[j]}`).toBeGreaterThan(0.2);
    }
  });
  it('REQ-041.b adds the marks of the weather in any place', () => {
    for (const p of places) {
      const clear = glassFor(p, 'clear');
      for (const [weather, mark] of [['dust', 'dust'], ['snow', 'frost'], ['blizzard', 'snow'], ['fog', 'mist']])
        expect(glassFor(p, weather)[mark], `${p} ${weather}`).toBeGreaterThanOrEqual(Math.max(0.4, clear[mark]));
    }
  });
  it('REQ-041.c changes gradually', () => {
    const g = settled('alpine', 'snow'); g.go('mesa', 'clear');
    let before = { ...g.all }, most = 0;
    for (let i = 0; i < 60 * 60; i++) { g.step(DT, dry); most = Math.max(most, ...MARKS.map(k => Math.abs(g.all[k] - before[k]))); before = { ...g.all }; }
    expect(most).toBeLessThan(0.02);
    expect(g.all.dust).toBeGreaterThan(0.4);
    expect(g.all.frost).toBeLessThan(0.1);
  });
  it('REQ-041.d keeps the middle clear', () => {
    for (const p of places) for (const w of Object.keys(WEATHER)) {
      const m = settled(p, w).middle();
      expect(m, `${p} ${w}`).toBeGreaterThan(0.8);
      expect(m).toBeLessThanOrEqual(1);
    }
  });
});

describe('REQ-042 clearing it', () => {
  it('REQ-042.a wipers clear only what they pass over', () => {
    const g = settled('mesa', 'clear'), had = g.all.dust; expect(had).toBeGreaterThan(0.4); run(g, 6, { wipers: true });
    expect(g.swept.dust).toBeLessThan(0.15);
    expect(g.all.dust).toBeGreaterThan(had * 0.85);
  });
  it('REQ-042.b rain washes dust, salt and pollen off', () => {
    for (const [p, k] of [['mesa', 'dust'], ['coast', 'salt'], ['forest', 'pollen']]) {
      const g = settled(p, 'clear'), had = g.all[k]; expect(had).toBeGreaterThan(0.3); g.go(p, 'rain'); run(g, 40, { rain: 0.7 });
      expect(g.all[k], p).toBeLessThan(had * 0.3);
    }
  });
  it('REQ-042.c defog clears mist and frost in twenty seconds', () => {
    const g = settled('alpine', 'snow'), f = settled('forest', 'fog');
    expect(g.all.frost).toBeGreaterThan(0.3); expect(f.all.mist).toBeGreaterThan(0.3);
    run(g, 20, { defog: true }); run(f, 20, { defog: true });
    expect(g.all.frost).toBeLessThan(0.05); expect(f.all.mist).toBeLessThan(0.05);
  });
});

describe('reported faults', () => {
  it('ISS-1 the windscreen no longer looks the same after driving on, with nothing switched on', () => {
    const g = settled('coast', 'clear'), before = { ...g.all };
    for (const b of BIOMES.filter(b => b.id !== 'coast')) {
      g.go(b.id, b.weather); run(g, 60, { rain: WEATHER[b.weather].rain });
      expect(Math.max(...MARKS.map(k => Math.abs(g.all[k] - before[k]))), b.id).toBeGreaterThan(0.2);
    }
  });
});

describe('edge cases', () => {
  it('EC-1 leaves plain glass for a place or weather it does not know', () => {
    const g = settled('moon', 'lava'); run(g, 1, {});
    expect(MARKS.length).toBe(8);
    expect(total(g.all)).toBe(0); expect(g.middle()).toBe(1);
  });
});
