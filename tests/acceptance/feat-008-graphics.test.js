// FEAT-008. Graphics modes, the automatic choice and frame pacing, tried on pretend machines.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { GRAPHICS, cleanMode, Governor, Pacer } from '../../js/quality.js';
import { TYPES } from '../../js/traffic.js';

const ORDER = ['performance', 'balanced', 'quality', 'ultra'];
/** A machine: how long one frame takes at a level. The screen never shows more than its refresh rate. */
const machine = (power, hz = 60) => level => Math.max(1000 / hz, level.cost / power);
function play(gov, ms, seconds) {
  let t = 0, changes = 0, last = gov.level.id;
  const seen = [];
  while (t < seconds * 1000) {
    const f = ms(gov.level, t);
    gov.frame(f);
    t += f;
    if (gov.level.id !== last) { changes++; last = gov.level.id; }
    seen.push([t, gov.level]);
  }
  return { changes, seen };
}
const start = mode => { const g = new Governor({ mode, target: 60 }); expect(g.level).toBeTruthy(); return g; };

describe('REQ-026 graphics modes', () => {
  it('REQ-026.a has four modes that each ask for more', () => {
    expect(Object.keys(GRAPHICS)).toEqual(ORDER);
    for (let i = 1; i < 4; i++) {
      const a = GRAPHICS[ORDER[i - 1]].draw, b = GRAPHICS[ORDER[i]].draw;
      expect(Object.keys(b)).toEqual(Object.keys(a));
      for (const k of Object.keys(b)) expect(b[k], `${ORDER[i]} ${k}`).toBeGreaterThanOrEqual(a[k]);
      expect(Object.keys(b).filter(k => b[k] > a[k]).length).toBeGreaterThanOrEqual(3);
    }
  });
  it('REQ-026.b gives a slow machine less to draw, soon, and enough', () => {
    const probe = start('auto'), first = probe.level.cost;
    const slow = start('auto'), ms = machine(first / 30);
    const { seen } = play(slow, ms, 40);
    expect(seen.find(([, l]) => l.cost < first)[0]).toBeLessThan(3000);
    expect(ms(slow.level)).toBeLessThanOrEqual(1000 / 60 * 1.12);
  });
  it('REQ-026.c climbs back after a slow moment, and does not keep switching', () => {
    const strong = start('auto'), best = strong.level.cost;
    play(strong, () => 40, 4);
    expect(strong.level.cost).toBeLessThan(best);
    play(strong, machine(1e9), 60);
    expect(strong.level.cost).toBeGreaterThanOrEqual(best);
    const edge = start('auto');
    play(edge, machine(edge.level.cost / 17.9), 30);
    expect(play(edge, machine(best / 17.9), 120).changes).toBeLessThanOrEqual(6);
  });
  it('REQ-026.d leaves a chosen mode alone', () => {
    for (const mode of ORDER) for (const ms of [2, 16, 60, 300]) {
      const g = start(mode), id = g.level.id;
      expect(play(g, () => ms, 20).changes).toBe(0);
      expect(g.level.id).toBe(id);
    }
  });
});

describe('REQ-027 frame rate', () => {
  it('REQ-027.a holds the rate evenly', () => {
    for (const [hz, want] of [[144, 60], [60, 30], [165, 60], [60, 60]]) {
      const pacer = new Pacer(want), refresh = 1000 / hz, shown = [];
      for (let i = 0; i < hz * 20; i++) if (pacer.due(i * refresh)) shown.push(i * refresh);
      const waits = shown.slice(5).map((t, i, a) => (i ? t - a[i - 1] : null)).slice(1);
      expect(Math.max(...waits) - Math.min(...waits), `${hz} to ${want}`).toBeLessThanOrEqual(refresh * 1.001);
      const mean = waits.reduce((a, b) => a + b) / waits.length;
      expect(Math.abs(1000 / mean / want - 1), `${hz} to ${want}`).toBeLessThan(0.02);
    }
  });
});

describe('REQ-028 distant traffic', () => {
  it('REQ-028.a has light versions of every traffic car', () => {
    const file = new URL('../../assets/lod.json', import.meta.url);
    expect(fs.existsSync(file)).toBe(true);
    const lods = JSON.parse(fs.readFileSync(file, 'utf8'));
    for (const { id } of TYPES) {
      expect(lods[id].full, id).toBeGreaterThan(1000);
      expect(lods[id].middle / lods[id].full, id).toBeLessThanOrEqual(0.4);
      expect(lods[id].far / lods[id].full, id).toBeLessThanOrEqual(0.15);
      expect(lods[id].far, id).toBeGreaterThan(50);
    }
  });
});

describe('edge cases', () => {
  it('EC-1 ignores a hidden tab', () => {
    const g = start('auto'), id = g.level.id;
    play(g, machine(1e9), 5);
    g.frame(60000);
    play(g, machine(1e9), 5);
    expect(g.level.id).toBe(id);
  });
  it('EC-2 understands old and unknown names', () => {
    expect(['low', 'medium', 'high'].map(cleanMode)).toEqual(['performance', 'balanced', 'quality']);
    for (const bad of ['best', null, 7, undefined, {}]) expect(cleanMode(bad)).toBe('auto');
    for (const m of ORDER) expect(cleanMode(m)).toBe(m);
  });
});
