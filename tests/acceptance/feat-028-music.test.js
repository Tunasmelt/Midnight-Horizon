// FEAT-028. More stations and tracks, and the player's own music.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { read, readList, sortFiles, Audius, tube, TUBE } from '../../js/music.js';

const { stations } = JSON.parse(fs.readFileSync('assets/radio/tracks.json', 'utf8')), all = stations.flatMap(s => s.tracks);

describe('REQ-096 more to listen to', () => {
  it('REQ-096.a eleven stations, none with fewer than three tracks', () => { expect(stations.length).toBeGreaterThanOrEqual(11); for (const s of stations) expect(s.tracks.length, s.name).toBeGreaterThanOrEqual(3); expect(all.length).toBeGreaterThanOrEqual(45); expect(new Set(all.map(t => t.file)).size).toBe(all.length); for (const t of all) expect(fs.statSync(`assets/radio/${t.file}.mp3`).size, t.file).toBeLessThan(2.6e6); });
  it('REQ-096.b who made it is named, on the radio and in the credits', () => { const book = fs.readFileSync('CREDITS.md', 'utf8'), page = fs.readFileSync('index.html', 'utf8'); const theirs = all.filter(t => t.by); expect(theirs.length).toBeGreaterThanOrEqual(45); for (const t of theirs) { expect(t.licence, t.file).toMatch(/creativecommons\.org\/licenses\/by\//); expect(book, t.file).toContain(t.page); expect(page, t.file).toContain(t.page); } });
});

describe('REQ-097 a link is understood', () => {
  it('REQ-097.a Audius, YouTube, internet radio and playlist files', () => {
    expect(read('https://audius.co/someone/playlist/night-drive')).toEqual({ kind: 'audius', url: 'https://audius.co/someone/playlist/night-drive' }); expect(read(' audius.co/someone/a-song?x=1 ').kind).toBe('audius');
    for (const u of ['https://www.youtube.com/playlist?list=PLabc123DEF', 'https://youtu.be/dQw4w9WgXcQ?list=PLabc123DEF', 'https://music.youtube.com/watch?v=dQw4w9WgXcQ&list=PLabc123DEF']) expect(read(u)).toMatchObject({ kind: 'youtube', list: 'PLabc123DEF' }); expect(read('https://youtu.be/dQw4w9WgXcQ')).toEqual({ kind: 'youtube', video: 'dQw4w9WgXcQ' });
    expect(read('https://radio.example.org/live')).toMatchObject({ kind: 'stream', url: 'https://radio.example.org/live' }); expect(read('https://radio.example.org/live.pls').kind).toBe('list'); expect(read('rainy night').words).toBe('rainy night');
  });
  it('REQ-097.b services that allow no game to play them are not played', () => { for (const [u, name] of [['https://open.spotify.com/playlist/x', 'Spotify'], ['spotify:playlist:x', 'Spotify'], ['https://music.apple.com/us/playlist/x', 'Apple Music'], ['https://soundcloud.com/a/sets/b', 'SoundCloud']]) expect(read(u)).toEqual({ kind: 'along', name }); });
  it('REQ-097.c a list gives its https links with their names, whatever else is in it', () => {
    expect(readList('#EXTM3U\r\n#EXTINF:120,One Song\r\nhttps://a.example/1.mp3\r\nC:\\music\\2.mp3\r\nhttp://a.example/3.mp3\r\nhttps://a.example/four%20songs.ogg\r\n')).toEqual([{ url: 'https://a.example/1.mp3', title: 'One Song' }, { url: 'https://a.example/four%20songs.ogg', title: 'four songs' }]);
    expect(readList('[playlist]\nTitle2=Second\nFile2=https://b.example/2\nFile1=https://b.example/1.mp3\nTitle1=First\nNumberOfEntries=2').map(t => t.title)).toEqual(['First', 'Second']); expect(readList('')).toEqual([]); expect(readList('<html>')).toEqual([]);
  });
});

describe('REQ-098 where the music comes from', () => {
  const song = (id, more) => ({ id, title: `Song ${id}`, permalink: `/who/${id}`, is_streamable: true, access: { stream: true }, user: { name: 'Who' }, ...more });
  it('REQ-098.a an Audius playlist gives the tracks that may be played, with who made them', async () => {
    const asked = [], a = new Audius(async u => { asked.push(u); return { data: u.includes('/resolve') ? [{ id: 'P1', playlist_name: 'Night' }] : [song('a'), song('b', { is_stream_gated: true }), song('c', { is_delete: true }), song('d')] }; }), got = await a.open('https://audius.co/who/playlist/night');
    expect(got.name).toBe('Night'); expect(got.tracks.map(t => t.title)).toEqual(['Song a', 'Song d']); expect(got.tracks[0]).toMatchObject({ by: 'Who', page: 'https://audius.co/who/a' }); expect(asked.every(u => u.startsWith('https://api.audius.co/') && u.includes('app_name='))).toBe(true); expect(asked[0]).toContain(encodeURIComponent('https://audius.co/who/playlist/night'));
    const one = await new Audius(async () => ({ data: song('z') })).open('https://audius.co/who/z'); expect(one.tracks).toHaveLength(1);
  });
  it('REQ-098.b the player’s files play in order, whatever else is chosen with them', () => { const f = (name, type = '') => ({ name, type }), { songs, lists } = sortFiles([f('10 last.mp3'), f('2 mid.flac'), f('cover.jpg', 'image/jpeg'), f('1 first.weird', 'audio/x-weird'), f('mix.m3u', 'audio/x-mpegurl')]); expect(songs.map(s => s.name)).toEqual(['1 first.weird', '2 mid.flac', '10 last.mp3']); expect(lists.map(s => s.name)).toEqual(['mix.m3u']); });
  it('REQ-098.c YouTube’s player is as big as YouTube asks for', () => { expect(TUBE.w).toBeGreaterThanOrEqual(200); expect(TUBE.h).toBeGreaterThanOrEqual(200); const css = fs.readFileSync('style.css', 'utf8'); expect(css).toContain(`#tubeBox iframe{display:block;width:${TUBE.w}px;height:${TUBE.h}px`); const u = new URL(tube({ list: 'PL123456' }, 'https://game.example')); expect(u.hostname).toBe('www.youtube-nocookie.com'); expect(u.searchParams.get('list')).toBe('PL123456'); expect(u.searchParams.get('origin')).toBe('https://game.example'); });
});

it('EC-1 a link that cannot work says why', () => { for (const bad of ['', '   ', 'https://', 'http://radio.example.org/live', 'javascript:alert(1)', 'file:///etc/passwd', 'https://a:b@radio.example.org/', 'https://audius.co/', 'https://www.youtube.com/feed']) { const r = read(bad); expect(r.kind, bad).toBe('no'); expect(r.why.length).toBeGreaterThan(10); } expect(read(null).kind).toBe('no'); });
