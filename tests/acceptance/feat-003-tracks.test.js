// FEAT-003. The radio's order of play, without sound.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { Playlist, stationsWith } from '../../js/playlist.js';

const dir = new URL('../../assets/radio/', import.meta.url);
const list = JSON.parse(fs.readFileSync(new URL('tracks.json', dir), 'utf8'));
const songs = n => Array.from({ length: n }, (_, i) => ({ file: `f${i}`, title: `Song ${i}` }));
const rnd = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

describe('REQ-009 many tracks', () => {
  it('REQ-009.a lists every sound file once, with a title', () => {
    const tracks = list.stations.flatMap(s => s.tracks);
    expect(tracks.length).toBeGreaterThan(5);
    for (const t of tracks) {
      expect(t.title.trim().length, t.file).toBeGreaterThan(1);
      expect(fs.existsSync(new URL(`${t.file}.mp3`, dir)), t.file).toBe(true);
    }
    const files = fs.readdirSync(dir).filter(f => f.endsWith('.mp3')).map(f => f.slice(0, -4)).sort();
    expect(tracks.map(t => t.file).sort()).toEqual(files);
  });
  it('REQ-009.b leaves out a station with no tracks', () => {
    const all = [{ name: 'A', tracks: songs(1) }, { name: 'B', tracks: [] }, { name: 'C', tracks: songs(2) }];
    expect(stationsWith(all).map(s => s.name)).toEqual(['A', 'C']);
  });
});

describe('REQ-010 order of play', () => {
  it('REQ-010.a never plays a track twice in a row', () => {
    for (let n = 2; n < 7; n++) {
      const p = new Playlist(songs(n), rnd(n + 3));
      let last = p.next();
      expect(last).toBeTruthy();
      for (let i = 0; i < 200; i++) { const now = p.next(); expect(now.file).not.toBe(last.file); last = now; }
    }
  });
  it('REQ-010.b plays all of them before any comes back', () => {
    for (let n = 1; n < 7; n++) {
      const p = new Playlist(songs(n), rnd(n + 9));
      for (let round = 0; round < 20; round++) expect(new Set(Array.from({ length: n }, () => p.next()?.file)).size).toBe(n);
    }
  });
});

describe('REQ-011 title', () => {
  it('REQ-011.a names the track that is playing', () => {
    const p = new Playlist(songs(4), rnd(5));
    for (let i = 0; i < 12; i++) { const t = p.next(); expect(p.title).toBe(t.title); expect(t.title.slice(5)).toBe(t.file.slice(1)); }
  });
});

describe('edge cases', () => {
  it('EC-1 moves on when a track cannot load', () => {
    const p = new Playlist(songs(3), rnd(2)), bad = p.next().file;
    expect(p.failed().file).not.toBe(bad);
    for (let i = 0; i < 20; i++) expect(p.next().file).not.toBe(bad);
  });
  it('EC-2 has nothing to play when none can load', () => {
    const p = new Playlist(songs(2), rnd(2));
    expect(p.next()).toBeTruthy();
    expect(p.failed()).toBeTruthy();
    expect(p.failed()).toBeNull();
    expect(p.next()).toBeNull();
  });
});
