// More places music comes from: internet radio from all over the world, the Internet Archive, and the player's own channels on the dial. No sound here, only lists.
const text = (v, n) =>
    String(Array.isArray(v) ? v[0] : (v ?? ''))
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, n),
  json = url =>
    fetch(url, { signal: AbortSignal.timeout?.(9000) }).then(r => {
      if (!r.ok) throw new Error(`${new URL(url).hostname} ${r.status}`);
      return r.json();
    });
/** Kinds of music for one press. The word is what both directories are asked for. */
export const KINDS = {
  synthwave: 'Synthwave',
  lofi: 'Lo-fi',
  jazz: 'Jazz',
  'hip hop': 'Hip-hop',
  house: 'House',
  rnb: 'R&B',
  pop: 'Pop',
  rock: 'Rock',
  classical: 'Classical',
  ambient: 'Ambient',
};

// ---------- internet radio ----------
/** The Radio Browser directory is run by volunteers on several servers. When one does not answer the next one is asked. */
export const SERVERS = ['de1', 'fi1', 'nl1', 'at1'].map(s => `https://${s}.api.radio-browser.info`);
export class WorldRadio {
  constructor(get = json) {
    this.get = get;
    this.at = 0;
  }
  async ask(path) {
    let why = null;
    for (let k = 0; k < SERVERS.length; k++)
      try {
        return await this.get(SERVERS[this.at] + path);
      } catch (e) {
        why = e;
        this.at = (this.at + 1) % SERVERS.length;
      }
    throw why;
  }
  /** Stations for some words, the best liked first. Only those a secure page may play. by: 'tag' for a kind of music, else the name. */
  async find(words = '', by = 'name') {
    const q = new URLSearchParams({ hidebroken: 'true', is_https: 'true', order: 'votes', reverse: 'true', limit: '40' });
    if (words) q.set(by, words);
    const seen = new Set(),
      out = [];
    for (const s of (await this.ask(`/json/stations/search?${q}`)) || []) {
      const url = String(s?.url_resolved || s?.url || ''),
        name = text(s?.name, 60);
      if (!/^https:\/\//i.test(url) || !name || s.lastcheckok === 0 || seen.has(url) || seen.has(name.toLowerCase())) continue;
      seen.add(url).add(name.toLowerCase());
      out.push({ id: text(s.stationuuid, 40), name, url, by: [text(s.country, 30), s.bitrate > 0 ? `${s.bitrate} kbit/s` : ''].filter(Boolean).join(', ') });
      if (out.length === 12) break;
    }
    return out;
  }
  /** The directory counts who listens to what; it asks players to say so. */
  heard(id) {
    if (!/^[\w-]{8,40}$/.test(id || '')) return Promise.resolve();
    return this.ask(`/json/url/${id}`).catch(() => {});
  }
}

// ---------- the Internet Archive ----------
const ARCHIVE = 'https://archive.org',
  ID = /^[\w.-]{2,100}$/;
/** The name of an item in a link to it, or ''. */
export const itemOf = url => {
  try {
    const u = new URL(url),
      m = /(^|\.)archive\.org$/.test(u.hostname) && u.pathname.match(/^\/(?:details|download|embed)\/([^/]+)/);
    return m && ID.test(m[1]) ? m[1] : '';
  } catch {
    return '';
  }
};
export class Archive {
  constructor(get = json) {
    this.get = get;
  }
  /** Albums of net labels and recorded concerts that fit some words, the most played first. */
  async find(words = '') {
    const w = String(words)
        .replace(/[^\p{L}\p{N} ]/gu, ' ')
        .trim(),
      q = new URLSearchParams({
        q: `${w ? `(${w}) AND ` : ''}mediatype:audio AND collection:(netlabels OR etree)`,
        rows: '12',
        output: 'json',
      });
    for (const f of ['identifier', 'title', 'creator']) q.append('fl[]', f);
    q.append('sort[]', 'downloads desc');
    return ((await this.get(`${ARCHIVE}/advancedsearch.php?${q}`))?.response?.docs || [])
      .filter(d => ID.test(d?.identifier || ''))
      .map(d => ({ id: d.identifier, name: text(d.title, 60) || d.identifier, by: text(d.creator, 40) || 'Internet Archive' }));
  }
  /** The tracks of one item, each song once, in order. */
  async open(id) {
    if (!ID.test(id)) throw new Error('no such item');
    const d = await this.get(`${ARCHIVE}/metadata/${id}`),
      by = text(d?.metadata?.creator, 60),
      page = `${ARCHIVE}/details/${id}`,
      songs = (d?.files || []).filter(f => /\.(mp3|ogg|m4a)$/i.test(f?.name || '')),
      kind = ['mp3', 'ogg', 'm4a'].find(k => songs.some(f => f.name.toLowerCase().endsWith(k))),
      no = f => parseInt(f.track, 10) || 1e3;
    return {
      name: text(d?.metadata?.title, 60) || id,
      tracks: songs
        .filter(f => f.name.toLowerCase().endsWith(kind) && !/_(64kb|sample)\./i.test(f.name))
        .sort((a, b) => no(a) - no(b) || a.name.localeCompare(b.name, undefined, { numeric: true }))
        .slice(0, 200)
        .map(f => ({
          title:
            text(f.title, 80) ||
            f.name
              .split('/')
              .pop()
              .replace(/\.[^.]+$/, ''),
          by,
          url: `${ARCHIVE}/download/${id}/${f.name.split('/').map(encodeURIComponent).join('/')}`,
          page,
        })),
    };
  }
}

// ---------- the player's own channels ----------
export const ROOM = 12;
const isLink = v => typeof v === 'string' && v.length <= 500 && /^https:\/\/[^\s"<>]+$/i.test(v);
/** Saved channels can be old or damaged: [{ name, link }]. */
export function cleanChannels(saved) {
  const out = [];
  for (const c of Array.isArray(saved) ? saved : [])
    if (isLink(c?.link) && !out.some(q => q.link === c.link) && out.length < ROOM)
      out.push({ name: text(c.name, 40) || new URL(c.link).hostname, link: c.link });
  return out;
}
/** Puts a channel on the dial. Gives 'kept', 'there' when it is on it already, 'full', or 'no'. */
export function keep(list, name, link) {
  if (!isLink(link)) return 'no';
  if (list.some(c => c.link === link)) return 'there';
  if (list.length >= ROOM) return 'full';
  list.push({ name: text(name, 40) || new URL(link).hostname, link });
  return 'kept';
}
/** Where the dial goes next: first the stations, then the player's channels, then round again. at: index of what plays now. */
export const turn = (at, by, stations, own) => (((at + by) % (stations + own)) + stations + own) % (stations + own);
/** All channels as a playlist file that this game and any player can read. */
export const toFile = list => `#EXTM3U\n${list.map(c => `#EXTINF:-1,${c.name}\n${c.link}\n`).join('')}`;
