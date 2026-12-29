// The player's own music: what a pasted link is, how a playlist file is read, and where to get the tracks. No sound here, only lists.
import { itemOf } from './channels.js';
const AUDIUS = 'https://api.audius.co/v1',
  APP = 'app_name=MidnightExpress';
/** Services that allow no game to play them. They run in their own app, next to the game. */
const ALONG = [
  [/(^|\.)spotify\.com$/, 'Spotify'],
  [/(^|\.)music\.apple\.com$/, 'Apple Music'],
  [/(^|\.)deezer\.com$/, 'Deezer'],
  [/(^|\.)tidal\.com$/, 'Tidal'],
  [/(^|\.)soundcloud\.com$/, 'SoundCloud'],
  [/(^|\.)music\.amazon\.[a-z.]+$/, 'Amazon Music'],
];
/** The name of a file in a link. Some links carry broken codes; those stay as they are. */
const nameOf = u => {
  const t = u.pathname.split('/').pop() || '';
  let s = t;
  try {
    s = decodeURIComponent(t);
  } catch {
    /* keep it */
  }
  return s.replace(/\.[^.]+$/, '') || u.hostname;
};
const ID = /^[\w-]{6,64}$/;

/** What a pasted text is: { kind: 'audius' | 'youtube' | 'list' | 'stream' | 'along' | 'words' | 'no', ... }. */
export function read(text) {
  const t = String(text ?? '').trim();
  if (!t) return { kind: 'no', why: 'Paste a link, or type what you feel like' };
  if (/^spotify:/i.test(t)) return { kind: 'along', name: 'Spotify' };
  // Several links at once make a list.
  const many = t.split(/\s+/);
  if (many.length > 1 && many.every(q => /^https:\/\/\S+$/i.test(q))) return { kind: 'several', links: many.slice(0, 100) };
  let u = null;
  if (/^[a-z][a-z\d+.-]*:/i.test(t) || /^[\w-]+(\.[\w-]+)+\/\S*$/.test(t))
    try {
      u = new URL(/^[a-z][a-z\d+.-]*:/i.test(t) ? t : `https://${t}`);
    } catch {
      return { kind: 'no', why: 'That link is not complete' };
    }
  if (!u) return { kind: 'words', words: t.slice(0, 80) };
  if ((u.protocol !== 'https:' && u.protocol !== 'http:') || u.username) return { kind: 'no', why: 'That is not a web link' };
  const host = u.hostname.toLowerCase(),
    along = ALONG.find(([r]) => r.test(host));
  if (along) return { kind: 'along', name: along[1] };
  if (/(^|\.)audius\.co$/.test(host))
    return u.pathname.split('/').filter(Boolean).length >= 2
      ? { kind: 'audius', url: `https://audius.co${u.pathname.replace(/\/$/, '')}` }
      : { kind: 'no', why: 'Open a playlist or a track on Audius and copy its link' };
  if (/(^|\.)(youtube\.com|youtube-nocookie\.com)$/.test(host) || host === 'youtu.be') {
    const list = u.searchParams.get('list'),
      video = host === 'youtu.be' ? u.pathname.slice(1) : u.searchParams.get('v') || (u.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]+)/) || [])[1];
    const out = { kind: 'youtube' };
    if (list && ID.test(list)) out.list = list;
    if (video && ID.test(video)) out.video = video;
    // Mixes and "watch later" belong to one account and cannot be shown elsewhere.
    if (/^(RD|WL$|LL$)/.test(out.list || '')) delete out.list;
    return out.list || out.video ? out : { kind: 'no', why: 'Copy the link of a playlist or a video' };
  }
  if (/(^|\.)archive\.org$/.test(host)) {
    const id = itemOf(u.href);
    if (id && !/\.(mp3|ogg|m4a)$/i.test(u.pathname)) return { kind: 'archive', id };
    if (!id) return { kind: 'no', why: 'Open an album on the Internet Archive and copy its link' };
  }
  if (u.protocol === 'http:') return { kind: 'no', why: 'Browsers only play stations with a link that starts with https' };
  return /\.(m3u|pls|xspf)$/i.test(u.pathname) ? { kind: 'list', url: u.href } : { kind: 'stream', url: u.href, title: nameOf(u).slice(0, 80) };
}

/** The tracks in an M3U, PLS or XSPF file: [{ title, url }]. Anything that is not an https link is left out. */
export function readList(text) {
  const out = [],
    add = (url, title) => {
      try {
        const u = new URL(url);
        if (u.protocol === 'https:' && !u.username) out.push({ url: u.href, title: (title || nameOf(u)).slice(0, 80) });
      } catch {
        /* a file on somebody else's disk */
      }
    };
  const lines = String(text ?? '')
    .replace(/^\uFEFF/, '')
    .split(/\r\n|\r|\n/)
    .map(l => l.trim());
  if (/^\[playlist\]/i.test(lines.find(Boolean) || '')) {
    const at = {};
    for (const l of lines) {
      const m = l.match(/^(File|Title)(\d+)\s*=\s*(.*)$/i);
      if (m) (at[m[2]] ??= {})[m[1].toLowerCase()] = m[3];
    }
    for (const k of Object.keys(at).sort((a, b) => a - b)) if (at[k].file) add(at[k].file, at[k].title);
    return out.slice(0, 500);
  }
  // XSPF: a list in tags.
  if (lines.some(l => /<playlist[\s>]/i.test(l))) {
    const plain = s =>
        s
          .replace(/<!\[CDATA\[(.*?)\]\]>/gs, '$1')
          .replace(/&(lt|gt|quot|apos|amp);/g, (_, k) => ({ lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' })[k])
          .trim(),
      tag = (s, k) => plain(s.match(new RegExp(`<${k}[^>]*>([\\s\\S]*?)</${k}>`, 'i'))?.[1] || '');
    for (const m of lines.join('\n').matchAll(/<track[\s>][\s\S]*?<\/track>/gi)) add(tag(m[0], 'location'), tag(m[0], 'title'));
    return out.slice(0, 500);
  }
  let title = '';
  for (const l of lines) {
    if (/^#EXTINF:/i.test(l)) title = l.slice(l.indexOf(',') + 1).trim();
    else if (l && !l.startsWith('#')) {
      add(l, title);
      title = '';
    }
  }
  return out.slice(0, 500);
}

const track = t => ({
  title: String(t.title || 'Untitled').slice(0, 80),
  by: String(t.user?.name || '').slice(0, 60),
  url: `${AUDIUS}/tracks/${encodeURIComponent(t.id)}/stream?${APP}`,
  page: t.permalink ? `https://audius.co${t.permalink}` : '',
});
const playable = t => t && t.id && !t.is_delete && !t.is_stream_gated && t.is_streamable !== false && t.access?.stream !== false;
/** Gets lists from Audius, a free music service that lets other programs play it. get(url) gives parsed JSON. */
export class Audius {
  constructor(
    get = url =>
      fetch(url).then(r => {
        if (!r.ok) throw new Error(`Audius ${r.status}`);
        return r.json();
      }),
  ) {
    this.get = get;
  }
  async open(url) {
    let d = (await this.get(`${AUDIUS}/resolve?url=${encodeURIComponent(url)}&${APP}`)).data;
    if (Array.isArray(d)) d = d[0];
    if (!d) throw new Error('nothing there');
    if (d.playlist_name !== undefined) return this.list(d.id, d.playlist_name);
    return { name: d.title, tracks: playable(d) ? [track(d)] : [] };
  }
  async list(id, name) {
    const d = (await this.get(`${AUDIUS}/playlists/${encodeURIComponent(id)}/tracks?${APP}`)).data || [];
    return { name, tracks: d.filter(playable).map(track) };
  }
  /** Playlists that fit some words, or what is popular now. */
  async find(words) {
    const d =
      (await this.get(words ? `${AUDIUS}/playlists/search?query=${encodeURIComponent(words)}&${APP}` : `${AUDIUS}/playlists/trending?${APP}`)).data || [];
    return d
      .filter(p => p && p.id && !p.is_private && (p.track_count ?? 1) > 0)
      .slice(0, 8)
      .map(p => ({
        id: p.id,
        name: String(p.playlist_name).slice(0, 60),
        by: String(p.user?.name || '').slice(0, 40),
        count: p.track_count || 0,
        link: p.permalink ? `https://audius.co${p.permalink}` : '',
      }));
  }
}

/** Sound files among whatever was chosen or dropped, in the order of their names; playlist files apart. */
export function sortFiles(files) {
  const all = [...files],
    lists = all.filter(f => /\.(m3u8?|pls|xspf)$/i.test(f.name)),
    songs = all.filter(f => !lists.includes(f) && (/^audio\//.test(f.type) || /\.(mp3|m4a|aac|ogg|oga|opus|flac|wav|weba|webm)$/i.test(f.name)));
  songs.sort((a, b) => (a.webkitRelativePath || a.name).localeCompare(b.webkitRelativePath || b.name, undefined, { numeric: true }));
  return { songs, lists };
}
/** The address of the YouTube player. */
export const tube = ({ list, video }, origin) =>
  `https://www.youtube-nocookie.com/embed/${video || 'videoseries'}?enablejsapi=1&playsinline=1&autoplay=1&rel=0${list ? `&list=${list}` : ''}&origin=${encodeURIComponent(origin)}`;
/** The smallest player YouTube allows. */
export const TUBE = { w: 266, h: 200 };
