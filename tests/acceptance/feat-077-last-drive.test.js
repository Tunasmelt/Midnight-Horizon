// FEAT-077: the last drive, and the story in short texts.
import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import { CLASSICS } from '../../js/classics.js';
import { MODES } from '../../js/modes.js';
import { loadDrive } from '../../js/controls.js';
import * as Sound from '../../js/audio.js';
const mods = import.meta.glob('../../js/*.js');
const load = async name => (mods[`../../js/${name}.js`] ? mods[`../../js/${name}.js`]() : {});
const L = await load('tale'), T = await load('tape'), S = await load('song');
const IDS = Object.keys(CLASSICS), none = { cars: {}, aired: false }, full = { cars: Object.fromEntries(IDS.map(id => [id, 3])), aired: false };
const dial = [['a', '88.1'], ['b', '104.9'], ['c', '107.3']].map(([id, freq]) => ({ id, freq, name: id, tag: id, bpm: 90, loud: 1, tracks: [] }));
const page = fs.readFileSync('index.html', 'utf8');

describe('REQ-229 the last drive', () => {
  beforeEach(() => Sound.STATIONS.splice(0, 99, ...dial));
  it('REQ-229.a opens when all five are restored, not before', () => {
    expect(L.mayDrive(none)).toBe(false); expect(L.mayDrive(full)).toBe(true);
    for (const id of IDS) expect(L.mayDrive({ ...full, cars: { ...full.cars, [id]: 2 } }), id).toBe(false);
  });
  it('REQ-229.b all six places once, one more stem in each, the whole song in the sixth', () => {
    expect([...L.LAST.seq].sort()).toEqual([0, 1, 2, 3, 4, 5]);
    const at = k => L.stemsAt((k + 0.5) * L.LAST.len);
    for (let k = 0; k < 5; k++) { expect(at(k).length).toBe(k + 1); for (const s of k ? at(k - 1) : []) expect(at(k)).toContain(s); }
    expect([...at(5)].sort()).toEqual([...S.STEMS].sort());
  });
  it('REQ-229.c kept and resumed it is still the last drive', () => {
    const d = { mode: 'journey', car: 'pony', s: 9000, lane: 2, km: 9 }, o = { modes: ['journey'], cars: ['pony'] };
    expect(loadDrive({ ...d, last: true }, o)).toEqual({ ...d, last: true });
    expect(loadDrive({ ...d, last: 'x' }, o)).toEqual(d); expect(loadDrive(d, o)).toEqual(d);
    expect(L.LAST.clock).toBeUndefined();
  });
  it('REQ-229.d at the end the song is a station, in its place on the dial, and the radio stays where it was', () => {
    const end = 6 * L.LAST.len;
    expect(L.isOver(end - 1)).toBe(false); expect(L.isOver(end)).toBe(true);
    const a = new Sound.Audio(); a.st = 2; a.airTape();
    expect(Sound.STATIONS.map(s => s.id)).toEqual(['a', 'b', 'lasttape', 'c']);
    expect(Sound.STATIONS[a.st].id).toBe('c');
    a.airTape(); expect(Sound.STATIONS.length).toBe(4);
    a.find('lasttape'); expect(a.info.name).toBe('The Last Tape');
    expect(T.cleanTapes({ ...full, aired: true }).aired).toBe(true);
  });
});

describe('REQ-230 the story', () => {
  it('REQ-230.a an opening, a text for each tape and an ending, each when it is earned', () => {
    const keys = t => L.toRead(t).map(q => q.id);
    expect(keys(none)).toEqual(['open']);
    expect(keys({ cars: { pony: 0 }, aired: false })).toEqual(['open', 'pony']);
    expect(keys(full).length).toBe(6); expect(keys(full)).not.toContain('end');
    expect(keys({ ...full, aired: true })).toEqual([...keys(full), 'end']);
    for (const q of L.toRead({ ...full, aired: true })) { expect(q.title.length).toBeGreaterThan(3); expect(q.text.length).toBeGreaterThan(40); }
  });
  it('REQ-230.b the menu and the pause page lead to the tapes', () => {
    const part = (from, to) => page.slice(page.indexOf(from), page.indexOf(to));
    expect(part('<main', '</main>')).toMatch(/id="tapesBtn"/);
    expect(part('<section id="pause"', '<div id="pNow"')).toMatch(/id="pTapes"/);
    expect(page).toMatch(/<section id="tapes"/);
  });
});

describe('edge cases', () => {
  it('EC-1 who ignores the story has the same Journey and the same stations', () => {
    expect(MODES.journey.seq).toEqual([0, 1, 3, 5, 4, 2]); expect(MODES.journey.len).toBe(5200);
    expect(Object.keys(MODES)).toEqual(['journey', 'arcade', 'town', 'trance']);
    expect(JSON.parse(fs.readFileSync('assets/radio/tracks.json', 'utf8')).stations.some(s => s.id === 'lasttape')).toBe(false);
    const t = T.cleanTapes(null);
    expect(L.mayDrive(t)).toBe(false); expect(L.finish(t, 99 * L.LAST.len)).toBe(false); expect(t.aired).toBe(false);
  });
  it('EC-2 driving on does not end it twice', () => {
    const t = structuredClone(full), end = 6 * L.LAST.len;
    expect(L.finish(t, end - 1)).toBe(false); expect(L.finish(t, end + 1)).toBe(true); expect(t.aired).toBe(true);
    expect(L.finish(t, end + 2)).toBe(false); expect(L.finish(t, end * 3)).toBe(false);
  });
});
