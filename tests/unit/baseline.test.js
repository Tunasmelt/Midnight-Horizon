// Baseline: facts about the game as built. Physics and rendering are covered by `npm run test:game`.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { ROAD, rng, pathX, curvature } from '../../js/core.js';
import { BIOMES, Route, buildChunk, heightAt } from '../../js/world.js';
import { CARS } from '../../js/car.js';
import { TYPES } from '../../js/traffic.js';
import { STYLES } from '../../js/post.js';
import { SKIES, WEATHER } from '../../js/sky.js';

describe('road', () => {
  it('has nine lanes each way, 3.5 m wide', () => { expect(ROAD.n).toBe(9); expect(ROAD.lane).toBe(3.5); });
  it('keeps lane centres one lane apart and inside the barrier', () => {
    for (let i = 1; i < ROAD.n; i++) expect(ROAD.laneX(i) - ROAD.laneX(i - 1)).toBeCloseTo(3.5);
    expect(ROAD.laneX(ROAD.n - 1) + ROAD.lane / 2).toBeLessThan(ROAD.half);
  });
  it('only bends gently', () => { for (let s = 0; s < 20000; s += 50) { expect(Number.isFinite(pathX(s))).toBe(true); expect(1 / Math.abs(curvature(s))).toBeGreaterThan(400); } });
});

describe('world', () => {
  it('has six places, each with a known sky and weather', () => {
    expect(BIOMES.map(b => b.id)).toEqual(['neon', 'harbour', 'mesa', 'coast', 'alpine', 'forest']);
    for (const b of BIOMES) { expect(SKIES[b.sky]).toBeTruthy(); expect(WEATHER[b.weather]).toBeTruthy(); }
  });
  it('builds the same chunk twice from one seed', () => { const r = new Route([0, 1, 2, 3, 4, 5], 3000, 7); expect(buildChunk(r, 12, 7)).toEqual(buildChunk(r, 12, 7)); });
  it('gives different seeds different numbers', () => { expect(rng(1)()).not.toBe(rng(2)()); });
  it('has finite ground everywhere it is sampled', () => { for (let b = 0; b < 6; b++) { const r = new Route([b], 1e9, 1); for (let i = 0; i < 200; i++) expect(Number.isFinite(heightAt(r, ROAD.half + i * 7, i * 97))).toBe(true); } });
});

describe('content', () => {
  const file = p => fs.existsSync(new URL(`../../${p}`, import.meta.url));
  it('has seventeen player cars and twenty-three traffic types, all with models', () => {
    expect(Object.keys(CARS)).toHaveLength(17);
    expect(TYPES).toHaveLength(23);
    for (const id of [...Object.keys(CARS), ...TYPES.map(t => t.id)]) expect(file(`assets/${id}.glb`), id).toBe(true);
  });
  it('keeps the first five stations, each with a recorded track', () => { const all = JSON.parse(fs.readFileSync(new URL('../../assets/radio/tracks.json', import.meta.url), 'utf8')).stations; for (const id of ['lowlight', 'chrome', 'salt', 'meridian', 'blue']) expect(all.find(s => s.id === id)?.tracks.length, id).toBeGreaterThan(0); });
  it('has four art styles', () => { expect(Object.keys(STYLES)).toEqual(['modern', 'soft', 'ps2', 'sixteen']); });
});
