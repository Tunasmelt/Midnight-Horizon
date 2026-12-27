// FEAT-046. Hurricane: gusts that push, and can be held.
import { describe, it, expect } from 'vitest';
import { WEATHER } from '../../js/sky.js';
import { CHOICES } from '../../js/city/race.js';
import { gust, shove } from '../../js/gale.js';
import { DRIVE, newDrive, stepDrive, setupFor } from '../../js/drive.js';

const DT = 1 / 120, H = WEATHER.hurricane, assists = { steerHelp: 1, curveHelp: 1 };
const hold = (car, hands) => { const d = newDrive(car, 100 / 3.6), setup = setupFor(car); let most = 0; for (let i = 0; i < 60 / DT; i++) { const t = i * DT, input = { thr: d.v < 100 / 3.6 ? .5 : 0, brk: 0, steer: 0, hand: false }; if (hands) input.aim = Math.max(-.075, Math.min(.075, -d.lat * .9 / d.v)); stepDrive(d, input, { grip: H.grip, curve: 0, slope: 0, cruise: true, side: shove(gust(t, H.wind), DRIVE[car]) }, setup, assists, DT); most = Math.max(most, Math.abs(d.lat)); if (!hands && t > 4) break; } return most; };
describe('REQ-135 a weather of its own', () => { it('REQ-135.a the strongest, and everywhere', () => { expect(H).toBeTruthy(); for (const [id, w] of Object.entries(WEATHER)) if (id !== 'hurricane') expect(H.wind, id).toBeGreaterThan(w.wind); expect(H.rain).toBe(1); expect(H.storm).toBeTruthy(); expect(CHOICES.cityWeather.list.hurricane).toBeTruthy(); }); });
describe('REQ-136 gusts', () => {
  it('REQ-136.a come and go, smoothly', () => { const G = Array.from({ length: 60 / DT }, (_, i) => gust(i * DT, H.wind)), top = Math.max(...G.map(Math.abs)), tops = []; expect(top).toBeGreaterThan(.5); for (let i = 1; i < G.length; i++) { expect(Math.abs(G[i] - G[i - 1])).toBeLessThan(.03); if (i > 1 && Math.abs(G[i - 1]) > .35 && Math.abs(G[i - 1]) >= Math.abs(G[i]) && Math.abs(G[i - 1]) > Math.abs(G[i - 2])) tops.push(G[i - 1].toFixed(3)); } expect(tops.length).toBeGreaterThan(5); expect(new Set(tops).size).toBe(tops.length); expect(G.some(g => Math.abs(g) < .1)).toBe(true); });
  it('REQ-136.b can be held', () => { for (const car of Object.keys(DRIVE)) expect(hold(car, true), car).toBeLessThan(1.1); expect(hold('van', false)).toBeGreaterThan(hold('astral', false) * 1.2); expect(hold('sedan', false)).toBeGreaterThan(.2); });
});
it('EC-1 calm in a tunnel', () => { expect(Math.abs(gust(3, H.wind)) + Math.abs(gust(7, H.wind)) + Math.abs(gust(11, H.wind))).toBeGreaterThan(0); for (let t = 0; t < 30; t += .1) expect(gust(t, H.wind, true)).toBe(0); });
it('EC-2 no push in other weather', () => { expect(Object.keys(WEATHER)).toContain('hurricane'); for (const [id, w] of Object.entries(WEATHER)) if (id !== 'hurricane') for (let t = 0; t < 30; t += .1) expect(gust(t, w.wind), id).toBe(0); });
