// FEAT-013. A sky of its own above each place, that moves, and a night worth driving in.
import { describe, it, expect } from 'vitest';
import { BIOMES } from '../../js/world.js';
import { SKIES, HOURS, WEATHER } from '../../js/sky.js';
import { OWN, skyOf, drift, moonOn, moonlight, stars, passing, ROUND, DAY, ahead, drawn, MONTH } from '../../js/skyline.js';

const KEYS = ['az', 'el', 'low', 'high', 'wide', 'town', 'milky', 'north', 'beams'];
/** How differently two skies look: turns of 10 degrees, a tenth of cloud, a twentieth of colour each count as one. */
const apart = (a, b) => KEYS.reduce((n, k) => n + Math.abs(a[k] - b[k]) / ({ az: 10, el: 10 }[k] || 0.1), 0) + a.tint.reduce((n, v, i) => n + Math.abs(v - b.tint[i]) / 0.05, 0);

it('REQ-043.a every place has its own sky at every hour', () => { for (const kind of Object.keys(SKIES)) for (const a of BIOMES) for (const b of BIOMES) if (a.id < b.id) expect(apart(skyOf(a.id, kind, SKIES[kind]), skyOf(b.id, kind, SKIES[kind])), `${a.id}, ${b.id}, ${kind}`).toBeGreaterThan(3); });

describe('REQ-044 it moves', () => {
  it('REQ-044.a clouds go with the wind and never jump', () => {
    const go = (wind, dt, s) => { const at = [0, 0, 0, 0]; let far = 0; for (let t = 0; t < s; t += dt) { const was = [...at]; drift(at, wind, dt); far += Math.abs(((at[0] - was[0] + 1.5) % 1) - 0.5); for (let i = 0; i < 4; i++) { const d = Math.abs(((at[i] - was[i] + 1.5) % 1) - 0.5); expect(d).toBeLessThan(0.002); } } return far; };
    expect(go(WEATHER.clear.wind, 1 / 60, 20)).toBeGreaterThan(0.02); expect(go(WEATHER.storm.wind, 1 / 60, 20)).toBeGreaterThan(3 * go(WEATHER.clear.wind, 1 / 60, 20)); expect(go(1, 9, 90)).toBeLessThan(0.02);
  });
  it('REQ-044.b a day passes by itself, one hour into the next', () => {
    expect(HOURS.pass).toBeTruthy(); expect(DAY).toBe(48 * 60); expect(ROUND.reduce((n, r) => n + r[1], 0)).toBeCloseTo(1, 6); let was = passing(0), changes = 0; const seen = new Set([was.hour]);
    for (let t = 1; t <= DAY; t++) { const now = passing(t), i = ROUND.findIndex(r => r[0] === now.hour); seen.add(now.hour); expect(now.next).toBe(ROUND[(i + 1) % ROUND.length][0]); if (now.hour === was.hour) expect(Math.abs(now.mix - was.mix)).toBeLessThan(0.03); else { changes++; expect(now.hour).toBe(was.next); expect(was.mix).toBeGreaterThan(0.97); expect(now.mix).toBeLessThan(0.03); } was = now; }
    expect(seen.size).toBe(5); expect(changes).toBe(5); expect(passing(DAY + 100)).toEqual(passing(100));
  });
});

describe('REQ-045 night', () => {
  it('REQ-045.a the moon has a phase, and it and its height light the ground', () => {
    const day = (y, m, d) => Date.UTC(y, m - 1, d, 12) / 864e5; expect(moonOn(day(2026, 12, 24)).lit).toBeGreaterThan(0.97); expect(moonOn(day(2026, 12, 9)).lit).toBeLessThan(0.05); expect(moonOn(day(2025, 1, 13)).lit).toBeGreaterThan(0.97); expect(moonOn(0).phase).toBeCloseTo(moonOn(MONTH).phase, 5);
    expect(moonlight(1, 25)).toBeGreaterThan(moonlight(0.5, 25)); expect(moonlight(0.5, 25)).toBeGreaterThan(moonlight(0, 25)); expect(moonlight(1, 25)).toBeGreaterThan(moonlight(1, 8)); expect(moonlight(1, 25)).toBeGreaterThan(moonlight(1, 25, 1)); expect(moonlight(0, 2, 1)).toBeGreaterThan(0.1);
    for (const b of BIOMES) { const S = skyOf(b.id, 'night', SKIES.night); expect(S.el, b.id).toBeGreaterThan(8); expect(S.el, b.id).toBeLessThan(35); expect(Math.abs(S.az), b.id).toBeLessThan(45); }
  });
  it('REQ-045.b stars give way to town light, cloud and the moon', () => { const all = stars({}); expect(all).toBe(1); for (const k of ['town', 'cloud', 'moon']) { expect(stars({ [k]: 0.5 }), k).toBeLessThan(all); expect(stars({ [k]: 1 }), k).toBeLessThan(stars({ [k]: 0.5 })); } expect(stars({ night: 0.3 })).toBe(0); expect(OWN.neon.town).toBeGreaterThan(OWN.mesa.town); });
});

it('REQ-046.a weather is seen before it arrives', () => { expect(ahead(2600, 1)).toBe(0); expect(ahead(1500, 1)).toBeGreaterThan(0.2); expect(ahead(800, 1)).toBeGreaterThan(ahead(1500, 1)); expect(ahead(800, 0.3)).toBeLessThan(ahead(800, 1)); expect(ahead(0, 1)).toBe(0); let was = 0; for (let s = 2500; s >= 0; s -= 1) { const n = ahead(s, 1); expect(Math.abs(n - was)).toBeLessThan(0.02); was = n; } });

it('EC-1 a missing picture is replaced by a drawn sky', () => { for (const night of [0, 1]) { const p = drawn(night, 0.3, 4, 32), at = y => p[y * 4 * 4] + p[y * 4 * 4 + 1] + p[y * 4 * 4 + 2]; expect(p).toHaveLength(4 * 32 * 4); expect(at(0)).toBeGreaterThan(at(31)); expect(p[3]).toBe(255); } expect(drawn(0)[4]).toBeGreaterThan(drawn(1)[4]); });
