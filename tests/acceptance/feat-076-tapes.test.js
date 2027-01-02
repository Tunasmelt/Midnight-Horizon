// FEAT-076: five old cars, each with a tape, found by ear and restored.
import { describe, it, expect } from 'vitest';
import { buildCity, half, BLOCK, N } from '../../js/city/map.js';
import { pierce } from '../../js/city/hills.js';
import { furnish, placeAt, SITES, spotOf } from '../../js/city/places.js';
import { CLASSICS } from '../../js/classics.js';
import { KEPT, cleanSettings } from '../../js/settings.js';
import { isOpen } from '../../js/deeds.js';
import { Audio, STATIONS } from '../../js/audio.js';
const mods = { ...import.meta.glob('../../js/*.js'), ...import.meta.glob('../../js/city/oldcars.js') };
const load = async name => (mods[`../../js/${name}.js`] ? mods[`../../js/${name}.js`]() : {});
const T = await load('tape'), S = await load('song'), O = await load('city/oldcars');
const IDS = Object.keys(CLASSICS), full = { cars: Object.fromEntries(IDS.map(id => [id, 3])), aired: false };

/** A town with nothing in it but what the old cars need. */
function town(tapes = T.cleanTapes(null)) {
  const said = [], tape = [], saved = [];
  const t = {
    work: { open: true }, out: 0, mark: null, streets: { cars: [], make: (a, b, k, o) => ({ id: 1, x: 0, s: 0, vx: 0, vs: 0, ...o }) },
    type: id => ({ id, ln: 4.5, wd: 1.8 }), aim(q) { t.mark = q; },
    g: { set: { tapes }, traffic: {}, ui: { toast: (...a) => said.push(a), tell: (...a) => said.push(a) }, audio: { tape: w => tape.push(w), chime() {} }, save: () => saved.push(1) },
  };
  return { t, said, tape, saved, old: new O.OldCars(t) };
}
const go = (old, me, time) => { for (let k = 0; k < time; k += 1 / 30) old.step(1 / 30, { v: 0, ...me }); };

describe('REQ-227 five old cars to find by ear', () => {
  it('REQ-227.a they stand beside streets, clear of everything, each with its own stem', () => {
    const list = Object.entries(T.OLD), city = furnish(pierce(buildCity()));
    expect(list.map(q => q[0]).sort()).toEqual([...IDS].sort());
    expect(list.map(q => q[1].stem).sort()).toEqual([...S.STEMS].sort());
    for (const [id, c] of list) {
      const off = v => Math.abs(v - Math.round(v / BLOCK) * BLOCK), edge = v => half(Math.round(v / BLOCK));
      const kerb = [c.x, c.s].filter(v => off(v) < edge(v) && off(v) > edge(v) - 3);
      expect(kerb.length, `${id} stands at a kerb`).toBe(1);
      expect([c.x, c.s].some(v => off(v) > 16), `${id} is not in a junction`).toBe(true);
      expect(c.x > -10 && c.x < N * BLOCK + 10 && c.s > -10 && c.s < N * BLOCK + 10).toBe(true);
      for (const o of city.solids) expect(Math.abs(o.x - c.x) < o.w / 2 + 1 && Math.abs(o.s - c.s) < o.d / 2 + 1, `${id} in a wall`).toBe(false);
      for (const o of city.posts) expect(Math.hypot(o.x - c.x, o.s - c.s), `${id} at a post`).toBeGreaterThan(2);
      expect(placeAt(c.x, c.s) || null).toBeNull();
      for (const p of SITES) { const q = spotOf(p); expect(Math.hypot(q.x - c.x, q.s - c.s), `${id} blocks ${p.name}`).toBeGreaterThan(20); }
      for (const [other, q] of list) if (other !== id) expect(Math.hypot(q.x - c.x, q.s - c.s)).toBeGreaterThan(2 * T.HEAR);
    }
  });
  it('REQ-227.b nearer is louder, far away is silence, and the radio steps back', () => {
    let was = 2;
    for (let d = 0; d <= 200; d += 5) { const v = T.loud(d); expect(v).toBeLessThanOrEqual(was); expect(v).toBeGreaterThanOrEqual(0); was = v; }
    expect(T.loud(4)).toBe(1); expect(T.loud(T.HEAR)).toBe(0); expect(T.loud(T.HEAR / 2)).toBeGreaterThan(0.1);
    const { old, tape } = town(), c = T.OLD.pony;
    go(old, { x: c.x, s: c.s - 30, v: 9 }, 0.2);
    const near = tape.at(-1);
    expect(near.stems).toEqual([c.stem]); expect(near.vol).toBeCloseTo(T.loud(30), 3);
    go(old, { x: 500, s: 900, v: 9 }, 0.2);
    expect(tape.at(-1)).toBeNull();
    const a = new Audio(), told = [], g = { gain: { setTargetAtTime: v => told.push(v) } };
    a.dial = g; a.c = { currentTime: 1 }; a.deck = { step: () => [], wind() {} };
    a.tape({ stems: ['bass'], vol: 0.7 }); a.runTape(); expect(told.at(-1)).toBeCloseTo(0.3, 3);
    a.tape(null); a.runTape(); expect(told.at(-1)).toBe(1);
  });
  it('REQ-227.c standing still beside one finds it, and it leaves the street', () => {
    const { t, old, said, saved } = town(), c = T.OLD.pony, at = { x: c.x - 4, s: c.s };
    go(old, { ...at, v: 12 }, 2);
    expect(t.streets.cars.length).toBe(1); expect(t.g.set.tapes.cars.pony).toBeUndefined();
    go(old, at, 2);
    expect(t.g.set.tapes.cars.pony).toBe(0); expect(t.streets.cars.length).toBe(0);
    expect(said.length).toBeGreaterThan(0); expect(saved.length).toBeGreaterThan(0);
  });
  it('REQ-227.d only while cruising alone', () => {
    const { t, old, tape } = town(), c = T.OLD.pony;
    go(old, { x: c.x, s: c.s - 20, v: 9 }, 0.5); expect(t.streets.cars.length).toBe(1);
    t.work.open = false; go(old, { x: c.x - 4, s: c.s }, 3);
    expect(t.streets.cars.length).toBe(0); expect(tape.at(-1)).toBeNull(); expect(t.g.set.tapes.cars.pony).toBeUndefined();
  });
  it('REQ-227.e a clue for each, a marker, and a word on the screen', () => {
    const { t, old, said } = town();
    for (const [id, c] of Object.entries(T.OLD)) { expect(c.clue.length, id).toBeGreaterThan(20); old.point(id); expect(Math.hypot(t.mark.x - c.x, t.mark.s - c.s)).toBeLessThan(20); }
    const c = T.OLD.hoshi; go(old, { x: c.x, s: c.s - 40, v: 9 }, 2); expect(said.length).toBe(1);
  });
});

describe('REQ-228 an old car is restored in three steps', () => {
  it('REQ-228.a in order, for the full price, and nothing changes without the money', () => {
    expect(T.RESTORE.map(r => r.id)).toEqual(['wash', 'mend', 'paint']);
    const tapes = T.cleanTapes({ cars: { pony: 0 } }), purse = { cash: 0 };
    for (const r of T.RESTORE) {
      purse.cash = r.price - 1;
      expect(T.restore(tapes, purse, 'pony')).toBe('poor'); expect(purse.cash).toBe(r.price - 1); expect(T.nextStep(tapes, 'pony').id).toBe(r.id);
      purse.cash = r.price + 5;
      expect(T.restore(tapes, purse, 'pony')).toBe(r.id); expect(purse.cash).toBe(5);
    }
    purse.cash = 1e5;
    expect(T.restore(tapes, purse, 'pony')).toBe(''); expect(T.restore(tapes, purse, 'hoshi')).toBe(''); expect(purse.cash).toBe(1e5);
  });
  it('REQ-228.b the stem comes with the third step', () => {
    const tapes = T.cleanTapes({ cars: { pony: 2, hoshi: 3 } });
    expect(T.stemsOf(tapes)).toEqual([T.OLD.hoshi.stem]);
    T.restore(tapes, { cash: 1e5 }, 'pony');
    expect(T.stemsOf(tapes).sort()).toEqual([T.OLD.hoshi.stem, T.OLD.pony.stem].sort());
    expect(T.whole(tapes)).toBe(false); expect(T.whole(full)).toBe(true);
  });
  it('REQ-228.d the classic cars stay open to everyone', () => {
    const fresh = cleanSettings(null);
    expect(Object.keys(T.OLD).sort()).toEqual([...IDS].sort());
    expect(fresh.tapes.cars).toEqual({});
    for (const id of IDS) expect(isOpen(id, fresh.deeds, false), id).toBe(true);
  });
});

describe('edge cases', () => {
  it('EC-1 a damaged save is cleaned and a good one kept', () => {
    for (const bad of [null, 5, 'x', [], { cars: 7 }, { cars: { pony: 9, sedan: 1, hoshi: 'x', elster: -1, raijin: 1.5 } }]) expect(T.cleanTapes(bad)).toEqual({ cars: {}, aired: false });
    expect(T.cleanTapes({ cars: { pony: 2 }, aired: true })).toEqual({ cars: { pony: 2 }, aired: false });
    expect(T.cleanTapes({ ...full, aired: true }).aired).toBe(true);
    expect(KEPT).toContain('tapes'); expect(cleanSettings({ tapes: { cars: { pony: 2 } } }).tapes.cars).toEqual({ pony: 2 });
  });
  it('EC-2 of two open tabs the further one stays', () => {
    const mine = { cars: { pony: 1, hoshi: 3 }, aired: false };
    T.furtherTapes(mine, { cars: { pony: 2, hoshi: 1, elster: 0 }, aired: false });
    expect(mine.cars).toEqual({ pony: 2, hoshi: 3, elster: 0 });
    T.furtherTapes(mine, null); expect(mine.cars.pony).toBe(2);
  });
  it('EC-3 an old car cannot be destroyed or pushed away', () => {
    const { t, old } = town(), c = T.OLD.pony, far = { x: c.x, s: c.s - 30, v: 9 };
    go(old, far, 0.2); const q = t.streets.cars[0]; expect(q.solid).toBe(true);
    Object.assign(q, { x: q.x + 9, s: q.s + 9, vx: 8, vs: 8, hit: 1, up: 3 }); go(old, far, 0.1);
    expect([t.streets.cars[0].x, t.streets.cars[0].s, t.streets.cars[0].vx, t.streets.cars[0].hurt.dead]).toEqual([c.x, c.s, 0, false]);
    expect(t.streets.cars[0].up).toBeUndefined(); expect(STATIONS).toBeDefined();
  });
});
