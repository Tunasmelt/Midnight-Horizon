// FEAT-030. How the game starts and what stays on the device. sw.js runs here with a pretend network and pretend caches.
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import * as core from '../../js/core.js';
import { listFiles } from '../../server/files.mjs';
import { modules } from '../../scripts/make-first.mjs';
import { GRAPHICS } from '../../js/quality.js';

const SITE = 'https://game.test/', print = t => crypto.createHash('sha256').update(t).digest('hex').slice(0, 16);
/** A device with sw.js on it, and a server with some files. */
function device(files) {
  const asked = [], stores = new Map, on = {}, web = { files: { ...files }, list: null, up: true };
  const list = () => web.list || { version: print(JSON.stringify(web.files)), files: Object.fromEntries(Object.entries(web.files).map(([k, v]) => [k, print(v)])) };
  const fetch = async q => { const u = new URL(typeof q === 'string' ? q : q.url, SITE), name = u.pathname.slice(1) || 'index.html'; asked.push(u.origin === new URL(SITE).origin ? name : u.href); if (!web.up) throw new TypeError('offline'); const body = name === 'files.json' ? JSON.stringify(list()) : web.files[name], r = new Response(body ?? 'none', { status: body === undefined ? 404 : 200, headers: { 'content-type': 'text/plain' } }); Object.defineProperty(r, 'type', { value: 'basic' }); const clone = r.clone.bind(r); r.clone = () => clone(); return r; };
  const open = async n => { if (!stores.has(n)) stores.set(n, new Map); const m = stores.get(n), key = k => new URL(typeof k === 'string' ? k : k.url, SITE).href; return { match: async k => m.get(key(k))?.clone(), put: async (k, r) => { m.set(key(k), r); }, delete: async k => m.delete(key(k)), keys: async () => [...m.keys()].map(url => ({ url })) }; };
  const self = { location: { href: `${SITE}sw.js` }, addEventListener: (t, f) => { on[t] = f; }, skipWaiting() {}, clients: { claim() {} } };
  class Request { constructor(q, o) { Object.assign(this, { url: q.url, method: 'GET', headers: new Headers, ...o }); } }
  vm.runInNewContext(fs.readFileSync('sw.js', 'utf8'), { self, caches: { open }, fetch, Request, Response, URL, Uint8Array, AbortController, setTimeout, clearTimeout, crypto: crypto.webcrypto, console });
  const event = async (type, e) => { const wait = []; let said; on[type]({ ...e, waitUntil: p => wait.push(p), respondWith: p => { said = p; } }); const r = await said; for (let i = 0; i < wait.length; i++) await wait[i]; return r; };
  return { web, asked, stores, get: async (path, mode = 'cors') => { const r = await event('fetch', { request: { url: new URL(path, SITE).href, method: 'GET', mode, headers: new Headers } }); return r && r.text(); }, keep: paths => event('message', { data: { keep: paths.map(p => new URL(p, SITE).href) } }) };
}
const GAME = { 'index.html': 'page 1', 'js/main.js': 'code 1', 'assets/sedan.glb': 'car' }, visit = async d => { const out = [await d.get('', 'navigate')]; for (const f of ['js/main.js', 'assets/sedan.glb']) out.push(await d.get(f)); return out; };

describe('REQ-100 little to fetch', () => {
  it('REQ-100.a modules side by side, nothing from elsewhere', () => {
    const page = fs.readFileSync('index.html', 'utf8'), named = [...page.matchAll(/rel="modulepreload" href="([^"]+)"/g)].map(m => m[1]);
    expect(modules().length).toBeGreaterThan(50); expect(named).toEqual(modules()); expect(page.split('<body')[0]).not.toMatch(/(src|href)="https?:/); expect(fs.readFileSync('style.css', 'utf8')).not.toMatch(/https?:/);
  });
  it('REQ-100.b small first pictures', () => {
    const big = fs.readdirSync('assets').filter(f => f.endsWith('.webp') && fs.statSync(`assets/${f}`).size > 50000), small = fs.existsSync('assets/first') ? fs.readdirSync('assets/first') : [];
    expect(big.length).toBeGreaterThan(8); for (const f of big) expect(small).toContain(f); expect(small.reduce((a, f) => a + fs.statSync(`assets/first/${f}`).size, 0)).toBeLessThan(250000);
  });
});

const pictures = missing => vi.spyOn(THREE.TextureLoader.prototype, 'load').mockImplementation((url, ok, _, no) => { if (missing && url.includes('first/')) return no(new Error('gone')); const t = new THREE.Texture({ url, width: 4, height: 4 }); queueMicrotask(() => ok(t)); return t; });
it('REQ-101.a the full picture takes over', async () => {
  const spy = pictures(); try { core.start.quick = true; core.start.late.length = 0; const t = await core.tex('road_d.webp', { late: true }); expect(t.image.url).toBe('assets/first/road_d.webp'); expect(core.start.late).toEqual([t.full]); const was = t.version; await t.full(); expect(t.image.url).toBe('assets/road_d.webp'); expect(t.version).toBeGreaterThan(was); } finally { core.start.quick = false; spy.mockRestore(); }
});

describe('REQ-102 kept on the device', () => {
  it('REQ-102.a a later visit fetches nothing but the list', async () => { const d = device(GAME); await visit(d); d.asked.length = 0; expect(await visit(d)).toEqual(['page 1', 'code 1', 'car']); expect(d.asked).toEqual(['files.json']); });
  it('REQ-102.b an update fetches only what changed', async () => {
    const d = device(GAME); await visit(d); d.web.files = { ...GAME, 'js/main.js': 'code 2' }; d.asked.length = 0; expect(await visit(d)).toEqual(['page 1', 'code 2', 'car']); expect(d.asked).toEqual(['files.json', 'js/main.js']); expect(d.stores.get('mx-files').size).toBe(3);
  });
  it('REQ-102.c without a connection', async () => { const d = device(GAME); await d.keep(['', 'js/main.js', 'assets/sedan.glb']); d.web.up = false; expect(await visit(d)).toEqual(['page 1', 'code 1', 'car']); });
  it('EC-1 a file of another version is used but not kept', async () => { const d = device(GAME); const old = Object.fromEntries(Object.entries(GAME).map(([k, v]) => [k, print(v)])); d.web.list = { version: 'a', files: old }; await d.get('', 'navigate'); d.web.files['js/main.js'] = 'code 9'; expect(await d.get('js/main.js')).toBe('code 9'); expect([...d.stores.get('mx-files').keys()].some(k => k.includes('main.js'))).toBe(false); });
  it('EC-2 twelve songs at most', async () => { const songs = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`assets/radio/s-${i}.mp3`, `song ${i}`])), d = device({ ...GAME, ...songs }); await d.get('', 'navigate'); for (const s of Object.keys(songs)) await d.get(s); const kept = [...d.stores.get('mx-files').keys()].filter(k => k.includes('.mp3')); expect(kept.length).toBe(12); expect(kept.at(-1)).toContain('s-19'); });
  it('EC-3 rooms and other sites pass by', async () => { const d = device(GAME); await visit(d); expect(await d.get('api/ws')).toBeUndefined(); expect(await d.get('https://api.audius.co/v1/x')).toBeUndefined(); const list = listFiles(process.cwd()); expect(Object.keys(list.files)).toEqual(expect.arrayContaining(['index.html', 'js/main.js', 'assets/first/trees.webp'])); expect(Object.keys(list.files).filter(f => /^(api|server|tests|docs|node_modules)\//.test(f))).toEqual([]); });
});
it('EC-4 no first copy, then the full one at once', async () => { const spy = pictures(true); try { core.start.quick = true; const t = await core.tex('new.webp', { late: true }); expect(t.image.url).toBe('assets/new.webp'); expect(t.full).toBeUndefined(); expect(core.start.late).toBeDefined(); } finally { core.start.quick = false; spy.mockRestore(); } });

it('REQ-103.a fewer points, made up to size', () => {
  for (const id of ['performance', 'balanced']) { const d = GRAPHICS[id].draw; expect(d.out).toBeGreaterThanOrEqual(d.sharp); expect(d.pixels ** 2, id).toBeLessThan(.67); }
  for (const id of ['quality', 'ultra']) { const d = GRAPHICS[id].draw; expect(d.pixels).toBe(1); expect(d.out).toBe(2); }
});
