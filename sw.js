// Keeps the game's files on the player's device. files.json says which files belong to the newest version and what is in them.
// A file is stored under what it contains, so an update fetches only what has changed, and old and new never mix.
const FILES = 'mx-files', LIST = 'mx-list', SONGS = 12, WAIT = 2500, SONG = /^assets\/radio\/.+\.mp3$/;
let now = null;
const pathOf = url => { const u = new URL(url), root = new URL('./', self.location.href); return u.origin === root.origin && u.pathname.startsWith(root.pathname) ? decodeURIComponent(u.pathname.slice(root.pathname.length)) || 'index.html' : null; };
const keyOf = (path, print) => new URL(`${path}?v=${print}`, self.location.href).href;
const printOf = async data => [...new Uint8Array(await crypto.subtle.digest('SHA-256', data))].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('');

/** The list from the last visit. */
async function saved() { if (!now) { const r = await (await caches.open(LIST)).match('files.json'); if (r) now = await r.json(); } return now; }
/** The newest list, or the last one when the network is slow or away. */
async function news() {
  try {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), WAIT), r = await fetch('files.json', { cache: 'no-store', signal: stop.signal }), list = r.ok ? await r.json() : null; clearTimeout(t);
    if (list && typeof list.files === 'object') { const changed = list.version !== (await saved())?.version; now = list; if (changed) { await (await caches.open(LIST)).put('files.json', new Response(JSON.stringify(list))); await tidy(); } }
  } catch { /* the last list will do */ }
  return saved();
}
/** Out with files that no version needs any more. */
async function tidy() { const c = await caches.open(FILES); for (const q of await c.keys()) { const path = pathOf(q.url); if (keyOf(path, now.files[path]) !== q.url) await c.delete(q); } }
/** Stores an answer, if it really is the file of this version: a new version can go live between the list and the file. */
async function store(path, print, answer) {
  const type = answer.headers.get('content-type'), data = await answer.arrayBuffer(); if (await printOf(data) !== print) return;
  const c = await caches.open(FILES); if (SONG.test(path)) { const songs = (await c.keys()).filter(q => SONG.test(pathOf(q.url))); for (const q of songs.slice(0, Math.max(0, songs.length - SONGS + 1))) await c.delete(q); }
  await c.put(keyOf(path, print), new Response(data, { headers: { 'content-type': type || 'application/octet-stream' } }));
}
/** Pages keep the rules they were sent with, also when they come from here. */
const dressed = (r, path, list) => (path === 'index.html' && list.page ? new Response(r.body, { headers: { 'content-type': 'text/html; charset=utf-8', ...list.page } }) : r);
async function answer(e, path) {
  const page = e.request.mode === 'navigate', list = page ? await news() : await saved(), print = list && Object.hasOwn(list.files, path) ? list.files[path] : null; if (!print) return fetch(e.request);
  const had = await (await caches.open(FILES)).match(keyOf(path, print)); if (had) return dressed(had, path, list);
  const r = await fetch(page ? e.request : new Request(e.request, { cache: 'no-cache' })); if (r.status === 200 && r.type === 'basic') e.waitUntil(store(path, print, r.clone()).catch(() => {})); return r;
}
async function keep(urls) {
  const list = await news(); if (!list) return; const c = await caches.open(FILES);
  for (const url of new Set(urls)) { const path = pathOf(url), print = path && Object.hasOwn(list.files, path) && list.files[path]; if (!print || SONG.test(path) || await c.match(keyOf(path, print))) continue; try { const r = await fetch(path, { cache: 'no-cache' }); if (r.status === 200) await store(path, print, r); } catch { return; } }
}

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('message', e => { if (Array.isArray(e.data?.keep)) e.waitUntil(keep(e.data.keep.filter(u => typeof u === 'string'))); });
self.addEventListener('fetch', e => {
  const path = pathOf(e.request.url); if (e.request.method !== 'GET' || path === null || path.startsWith('api/') || path === 'files.json' || path === 'sw.js' || e.request.headers.has('range')) return;
  e.respondWith(answer(e, path).catch(() => fetch(e.request)));
});
