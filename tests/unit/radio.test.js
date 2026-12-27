// What the review of FEAT-020 found, kept from coming back. The real radio on a pretend sound system.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Playlist } from '../../js/playlist.js';
import { Audio, STATIONS } from '../../js/audio.js';

const songs = (id, n) => Array.from({ length: n }, (_, i) => ({ file: `${id}${i}`, title: `${id} ${i}`, by: 'Maker' }));
const param = () => new Proxy({ value: 0 }, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
const node = () => ({ gain: param(), connect() {}, start() {}, stop() {} });
let a, asked, decoded, online;
beforeEach(() => {
  vi.useFakeTimers(); asked = []; decoded = 0; online = true; STATIONS.splice(0, 99, ...['x', 'y', 'z'].map(id => ({ id, name: id, freq: '1', tag: id, bpm: 90, loud: 1, tracks: songs(id, 5) })));
  vi.stubGlobal('window', {}); vi.stubGlobal('fetch', async f => { asked.push(f); await new Promise(r => setTimeout(r, 100)); if (!online) throw new Error('offline'); return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) }; });
  a = new Audio(); a.ok = true; const t0 = Date.now(); a.c = { state: 'running', get currentTime() { return (Date.now() - t0) / 1000; }, createGain: node, createBufferSource: node, decodeAudioData: async () => { decoded++; return { duration: 200, length: 1 }; } };
  a.mix = a.verb = a.dl = {}; a.stat = node(); a.an = { getByteTimeDomainData() {} }; a.ab = []; a.play = () => {};
  a.timer = setInterval(() => a.sched(), 60);
});
afterEach(() => { clearInterval(a.timer); vi.useRealTimers(); vi.unstubAllGlobals(); });
const run = ms => vi.advanceTimersByTimeAsync(ms), all = async n => { const seen = new Set; for (let k = 0; k < n; k++) { a.nextTrack(); await run(500); seen.add(a.title); } return seen; };

describe('a lost connection', () => {
  it('a list can bring back what failed', () => { const p = new Playlist(songs('q', 3)); p.next(); p.failed(); p.failed(); expect(p.failed()).toBeNull(); p.revive(); expect(new Set([p.next(), p.next(), p.next()]).size).toBe(3); });
  it('does not empty the station for good', async () => {
    a.tune(0, true); await run(1000); online = false; a.nextTrack(); await run(3000); online = true; await run(40000); expect((await all(5)).size).toBe(5);
  });
  it('starts by itself again when everything had failed', async () => { online = false; a.tune(0, true); await run(3000); expect(a.real).toBeNull(); online = true; await run(40000); expect(a.real).toBe('on'); });
});
describe('skipping', () => {
  it('near the end takes one track, not two', async () => {
    a.tune(0, true); await run(1000); a.src.end = a.c.currentTime + 2.62; a.nextTrack(); const chosen = a.coming; await run(3000); expect(chosen).toContain(a.title); expect(a.by).toContain('Maker');
  });
});
describe('flicking through stations', () => {
  it('loads only what is kept', async () => { for (let k = 0; k < 12; k++) { a.tune(k); await run(80); } await run(3000); expect(asked.length).toBeLessThanOrEqual(2); expect(decoded).toBeLessThanOrEqual(2); expect(a.real).toBe('on'); });
});
