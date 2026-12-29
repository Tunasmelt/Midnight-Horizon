// FEAT-073. More places music comes from, and the player's own channels on the dial.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import * as S from '../../js/settings.js';
import { read, readList } from '../../js/music.js';
const js = import.meta.glob('../../js/*.js'), C = (await js['../../js/channels.js']?.()) ?? {}, page = fs.readFileSync('index.html', 'utf8');
const station = (name, url, more) => ({ stationuuid: 'abcdef12-0000', name, url_resolved: url, country: 'Japan', bitrate: 128, lastcheckok: 1, ...more });
describe('REQ-221 internet radio and free albums', () => {
  it('REQ-221.a stations are found by word or kind; only those a secure page may play', async () => { const asked = [], R = new C.WorldRadio(async u => (asked.push(u), [station('A', 'https://a.example/x'), station('Old', 'http://b.example/x'), station('A', 'https://c.example/x'), station('Off', 'https://d.example/x', { lastcheckok: 0 }), station('', 'https://e.example')])); expect((await R.find('jazz', 'tag')).map(s => s.name)).toEqual(['A']); expect(asked[0]).toContain('tag=jazz'); });
  it('REQ-221.b when one server of the directory is silent the next one is asked', async () => { let n = 0; const R = new C.WorldRadio(async () => { if (n++ < 2) throw new Error('down'); return [station('A', 'https://a.example/x')]; }); expect((await R.find('x')).length).toBe(1); expect(n).toBe(3); });
  it('REQ-221.c an album of the Internet Archive plays each song once, in order', async () => { const A = new C.Archive(async () => ({ metadata: { title: 'Slow', creator: 'Them' }, files: [{ name: '10.mp3', track: '10', title: 'Ten' }, { name: '2.mp3', track: '2', title: 'Two' }, { name: '2.ogg', track: '2' }, { name: 'cover.jpg' }] })), got = await A.open('slow-album'); expect(got.name).toBe('Slow'); expect(got.tracks.map(t => t.title)).toEqual(['Two', 'Ten']); expect(got.tracks[0].url).toBe('https://archive.org/download/slow-album/2.mp3'); });
});
describe('REQ-222 my channels', () => {
  it('REQ-222.a the dial runs through the stations, then through the player\'s channels, and round', () => { expect(C.turn(10, 1, 11, 2)).toBe(11); expect(C.turn(12, 1, 11, 2)).toBe(0); expect(C.turn(0, -1, 11, 2)).toBe(12); expect(C.turn(0, -1, 11, 0)).toBe(10); });
  it('REQ-222.b a channel is kept once, on the device', () => { const l = []; expect(C.keep(l, 'A', 'https://a.example/x')).toBe('kept'); expect(C.keep(l, 'A', 'https://a.example/x')).toBe('there'); expect(C.keep(l, 'B', 'javascript:1')).toBe('no'); expect(l.length).toBe(1); expect(S.KEPT).toContain('channels'); });
  it('REQ-222.c they can be saved as a file that the game reads again', () => { const l = [{ name: 'A', link: 'https://a.example/x' }, { name: 'B', link: 'https://b.example/y' }]; expect(readList(C.toFile(l))).toEqual([{ title: 'A', url: l[0].link }, { title: 'B', url: l[1].link }]); });
});
describe('REQ-223 more kinds of links', () => {
  it('REQ-223.a album links, several links at once and XSPF lists work', () => { expect(read('https://archive.org/details/slow-album')).toEqual({ kind: 'archive', id: 'slow-album' }); expect(read('https://a.example/x https://b.example/y')).toMatchObject({ kind: 'several', links: ['https://a.example/x', 'https://b.example/y'] }); expect(readList('<?xml version="1.0"?><playlist version="1"><trackList><track><location>https://a.example/x?a=1&amp;b=2</location><title>One &amp; two</title></track><track><location>http://b.example</location></track></trackList></playlist>')).toEqual([{ title: 'One & two', url: 'https://a.example/x?a=1&b=2' }]); });
  it('REQ-223.b the page has places to look in, kinds of music and my channels', () => { for (const id of ['mWhere', 'mKinds', 'mOwn', 'mKeep', 'mSave']) expect(page, id).toContain(`id="${id}"`); });
});
it('EC-1 a full dial says so', () => { const l = Array.from({ length: C.ROOM }, (_, i) => ({ name: 'c' + i, link: 'https://a.example/' + i })); expect(C.keep(l, 'Z', 'https://z.example')).toBe('full'); });
it('EC-2 damaged channels are cleaned', () => { expect(C.cleanChannels([{ name: 'A', link: 'https://a.example/x' }, { name: 'B', link: 'http://b' }, 5, null])).toEqual([{ name: 'A', link: 'https://a.example/x' }]); expect(C.cleanChannels('x')).toEqual([]); });
