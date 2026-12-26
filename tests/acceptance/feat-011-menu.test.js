// FEAT-011. The menu's choices and the logo files.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { stops, startAt, Rest } from '../../js/menu.js';
import { Route, TUN } from '../../js/world.js';

const seq = [0, 1, 3, 5, 4, 2], len = 5200;

describe('REQ-038 the scene behind the menu', () => {
  it('REQ-038.a waits until a choice has rested', () => {
    const r = new Rest(), loaded = [];
    r.shown = 'journey';
    for (const id of ['arcade', 'trance', 'arcade', 'trance']) for (let i = 0; i < 6; i++) { const s = r.look(id, 1 / 60); if (s) loaded.push(s); }
    expect(loaded).toEqual([]);
    for (let i = 0; i < 90; i++) { const s = r.look('arcade', 1 / 60); if (s) loaded.push(s); }
    expect(loaded).toEqual(['arcade']);
    expect(r.shown).toBe('arcade');
  });
  it('REQ-038.b does nothing when the player goes back in time', () => {
    const r = new Rest(); r.shown = 'journey';
    for (let i = 0; i < 6; i++) expect(r.look('trance', 1 / 60)).toBeNull();
    for (let i = 0; i < 120; i++) expect(r.look('journey', 1 / 60)).toBeNull();
    for (let i = 0; i < 6; i++) expect(r.look('trance', 1 / 60)).toBeNull();
    let late = null; for (let i = 0; i < 90; i++) late = r.look('trance', 1 / 60) || late;
    expect(late).toBe('trance');
  });
});

describe('REQ-039 the route line', () => {
  it('REQ-039.a lists places in driving order, or the fixed one', () => {
    expect(stops(seq, -1)).toEqual(seq);
    expect(stops(seq, 4)).toEqual([4]);
  });
  it('REQ-039.b starts in the chosen place, clear of the tunnel', () => {
    const route = new Route(seq, len, 7);
    seq.forEach((place, i) => {
      const s = startAt(i, { count: seq.length, len, tunnel: TUN });
      expect(route.id(s)).toBe(place);
      expect(route.inTunnel(s)).toBe(false);
    });
  });
  it('REQ-039.c always starts Sunset Run at its first stage', () => {
    const at = i => startAt(i, { count: 5, len: 2900, tunnel: TUN, choose: false });
    expect(at(0)).toBeGreaterThan(TUN / 2);
    expect(at(3)).toBe(at(0));
  });
});

describe('REQ-040 logo and mark', () => {
  it('REQ-040.a are self-contained, titled and readable on any ground', () => {
    for (const name of ['logo', 'mark']) {
      const file = new URL(`../../assets/${name}.svg`, import.meta.url);
      expect(fs.existsSync(file), name).toBe(true);
      const svg = fs.readFileSync(file, 'utf8');
      expect(svg).toMatch(/<title>[^<]*Midnight Express[^<]*<\/title>/);
      expect(svg).not.toMatch(/<text|font-family|<image|@import|(href|url\()\s*=?\s*["']?(https?:|data:)/);
      const first = svg.replace(/<defs>.*?<\/defs>/s, '').match(/<(?:path|rect)[^>]*fill="#([0-9a-f]{6})"/);
      expect(first, `${name} starts with its ground`).toBeTruthy();
      const light = [0, 2, 4].reduce((n, i) => n + parseInt(first[1].slice(i, i + 2), 16), 0) / 765;
      expect(light, `${name} ground is dark`).toBeLessThan(0.25);
    }
  });
});

describe('edge cases', () => {
  it('EC-1 starts from the beginning when the stop does not exist', () => {
    const o = { count: 6, len, tunnel: TUN };
    for (const bad of [-1, 6, 99, NaN, undefined, 'x']) expect(startAt(bad, o)).toBe(startAt(0, o));
    expect(startAt(0, o)).toBeGreaterThan(TUN / 2);
  });
});
