// FEAT-020. Tracks by real artists: who is named where, and how many are kept ready.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { nowPlaying, Shelf } from '../../js/playlist.js';

const read = f => fs.readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
const { stations } = JSON.parse(read('assets/radio/tracks.json')), tracks = stations.flatMap(s => s.tracks);
/** Made for this game, so there is nobody else to name. */
const OURS = ['lowlight', 'chrome', 'salt', 'meridian', 'blue', 'velvet-1'], theirs = tracks.filter(t => !OURS.includes(t.file));

describe('REQ-068 makers', () => {
  it('REQ-068.a are on every track, with page and licence', () => {
    expect(theirs.length).toBeGreaterThan(10);
    for (const t of theirs) {
      expect(typeof t.by === 'string' && t.by.trim().length, t.file).toBeGreaterThan(1);
      expect(t.page, t.file).toMatch(/^https:\/\/\S+\/\S+$/);
      expect(t.licence, t.file).toMatch(/^https:\/\/creativecommons\.org\/licenses\/by\/\d\.\d\/$/);
    }
  });
  it('REQ-068.b are credited in both places', () => {
    expect(theirs.length).toBeGreaterThan(10);
    const page = read('index.html').split('id="tab-credits"')[1], file = read('CREDITS.md');
    for (const t of theirs) for (const [where, text] of [['credits page', page], ['CREDITS.md', file]]) { expect(text.includes(t.page), `${t.file}, page, ${where}`).toBe(true); expect(text.includes(t.by), `${t.file}, maker, ${where}`).toBe(true); }
    expect(page).toContain('https://creativecommons.org/licenses/by/3.0/');
  });
  it('REQ-068.c are on the radio display', () => {
    const line = nowPlaying({ title: 'Some Title', by: 'Some Maker' });
    expect(line).toContain('Some Title'); expect(line).toContain('Some Maker'); expect(line.indexOf('Some Title')).toBeLessThan(line.indexOf('Some Maker'));
  });
});

describe('REQ-069 stations', () => {
  it('REQ-069.a have enough to play', () => { for (const id of ['velvet', 'block', 'warehouse', 'parade', 'gold']) expect(stations.find(s => s.id === id).tracks.length, id).toBeGreaterThanOrEqual(3); });
});

describe('REQ-070 memory', () => {
  it('REQ-070.a keeps two at most and loads each once', async () => {
    const asked = [], shelf = new Shelf(async f => { asked.push(f); return `sound of ${f}`; });
    expect(await Promise.all([shelf.get('a'), shelf.get('a'), shelf.get('b')])).toEqual(['sound of a', 'sound of a', 'sound of b']); expect(asked).toEqual(['a', 'b']);
    await shelf.get('a'); await shelf.get('c'); expect(shelf.size).toBe(2);
    await shelf.get('a'); expect(asked).toEqual(['a', 'b', 'c']); // b was the one not used for longest
    await shelf.get('b'); expect(asked).toEqual(['a', 'b', 'c', 'b']); expect(shelf.size).toBe(2);
  });
});

describe('edge cases', () => {
  it('EC-1 a track without a maker', () => { expect(nowPlaying({ title: 'Alone' })).toBe('Alone'); expect(nowPlaying(null)).toBe(''); });
  it('EC-2 a failed track can be tried again', async () => {
    let n = 0; const shelf = new Shelf(async f => { if (!n++) throw new Error('offline'); return f; });
    await expect(shelf.get('a')).rejects.toThrow('offline'); expect(await shelf.get('a')).toBe('a');
  });
});
