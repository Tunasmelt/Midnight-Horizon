// The Music tab: stations, the player's own links and files, and YouTube's own player next to the game.
import { read, readList, sortFiles, tube, Audius } from './music.js';
import { STATIONS } from './audio.js';
const $ = id => document.getElementById(id),
  el = (t, c, s) => {
    const e = document.createElement(t);
    if (c) e.className = c;
    if (s !== undefined) e.textContent = s;
    return e;
  };

export class Jukebox {
  constructor(game) {
    this.g = game;
    this.audius = new Audius();
    this.asked = 0;
    const g = game;
    for (const S of STATIONS) {
      const b = el('button', 0, S.name);
      b.dataset.station = S.id;
      b.title = S.tag;
      b.append(el('em', 0, S.tag));
      b.onclick = () => {
        this.quiet();
        g.audio.start();
        g.audio.find(S.id);
        g.audio.on = true;
        g.audio.tune(g.audio.st);
        g.set.station = S.id;
        g.save();
        this.sync();
      };
      $('mStations').append(b);
    }
    $('mForm').onsubmit = e => {
      e.preventDefault();
      this.open($('mLink').value);
    };
    $('mPopular').onclick = () => this.find('');
    $('mLast').onclick = () => this.open(g.set.music?.link);
    for (const id of ['mFiles', 'mFolder'])
      $(id).onchange = () => {
        this.files($(id).files);
        $(id).value = '';
      };
    addEventListener('dragover', e => {
      if ([...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault();
    });
    addEventListener('drop', e => {
      if (!e.dataTransfer?.files?.length) return;
      e.preventDefault();
      this.files(e.dataTransfer.files);
    });
    $('tubeNext').onclick = () => this.tell('nextVideo');
    $('tubeFold').onclick = () => this.fold(!this.folded);
    $('tubeOff').onclick = () => {
      this.quiet();
      g.audio.tune(g.audio.st);
    };
    addEventListener('message', e => this.heard(e));
    // YouTube may not play where nobody can see it.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.tell('pauseVideo');
    });
    // A click on the player takes the keyboard away from the car.
    addEventListener('blur', () =>
      setTimeout(() => {
        if (this.frame && document.activeElement === this.frame && document.body.dataset.ui === 'game') {
          this.frame.blur();
          focus();
        }
      }, 350),
    );
    this.sync();
  }
  say(text) {
    $('mNote').textContent = text;
    if (document.body.dataset.ui === 'game') this.g.ui.toast(text, 3);
  }
  sync() {
    const g = this.g,
      own = g.audio.info.freq === 'MINE',
      S = STATIONS[g.audio.st],
      last = g.set.music;
    for (const b of $('mStations').children) b.setAttribute('aria-pressed', !own && g.audio.on && b.dataset.station === S?.id);
    $('mLast').hidden = !last?.link;
    if (last?.link) $('mLast').textContent = `Play again: ${last.name}`;
  }
  keep(link, name) {
    this.g.set.music = { link: String(link).slice(0, 500), name: String(name).slice(0, 60) };
    this.g.save();
    this.sync();
  }

  /** A pasted link, or some words to look for. */
  async open(text) {
    const what = read(text),
      mine = ++this.asked;
    $('mFound').replaceChildren();
    if (what.kind === 'no') return this.say(what.why);
    if (what.kind === 'words') return this.find(what.words);
    if (what.kind === 'along') {
      this.quiet();
      this.g.audio.guest(what.name);
      try {
        if (navigator.audioSession) navigator.audioSession.type = 'ambient';
      } catch {
        /* only on iPhones */
      }
      this.sync();
      return this.say(`${what.name} does not allow games to play it. Start it in its own app: the radio here is off now, engine and road stay on.`);
    }
    if (what.kind === 'youtube') {
      this.show(what);
      this.keep(text, what.list ? 'YouTube playlist' : 'YouTube video');
      return;
    }
    if (what.kind === 'stream') {
      this.start([{ title: what.title, url: what.url, live: true }], what.title);
      this.keep(text, what.title);
      return;
    }
    this.say('One moment');
    let got = null;
    try {
      got =
        what.kind === 'audius'
          ? await this.audius.open(what.url)
          : {
              name: 'Playlist',
              tracks: readList(
                await fetch(what.url).then(r => {
                  if (!r.ok) throw new Error(r.status);
                  return r.text();
                }),
              ),
            };
    } catch {
      /* said below */
    }
    if (mine !== this.asked) return;
    if (!got?.tracks.length) return this.say(got ? 'Nothing in there may be played here' : 'That did not open. Check the link, or your connection');
    this.start(got.tracks, got.name);
    this.keep(text, got.name);
  }
  async find(words) {
    const mine = ++this.asked,
      box = $('mFound');
    box.replaceChildren();
    this.say('Looking on Audius');
    let list = null;
    try {
      list = await this.audius.find(words);
    } catch {
      /* said below */
    }
    if (mine !== this.asked) return;
    if (!list) return this.say('Audius did not answer. Check your connection');
    if (!list.length) return this.say('Nothing found. Try another word');
    this.say(words ? `Playlists for “${words}”` : 'Popular on Audius now');
    for (const p of list) {
      const li = el('li'),
        b = el('button', 0, p.name);
      b.append(el('em', 0, `${p.by}, ${p.count} tracks`));
      b.onclick = async () => {
        const now = ++this.asked;
        this.say('One moment');
        try {
          const got = await this.audius.list(p.id, p.name);
          if (now !== this.asked) return;
          if (!got.tracks.length) return this.say('Nothing in there may be played here');
          this.start(got.tracks, got.name);
        } catch {
          this.say('That playlist did not open');
        }
      };
      li.append(b);
      box.append(li);
    }
  }
  start(tracks, name) {
    this.quiet();
    this.g.audio.playList(tracks, name);
    this.sync();
    this.say(`Playing ${name}${tracks.length > 1 ? `, ${tracks.length} tracks` : ''}`);
  }
  async files(list) {
    const { songs, lists } = sortFiles(list),
      tracks = songs.map(f => ({ title: f.name.replace(/\.[^.]+$/, ''), file: f }));
    for (const f of lists) tracks.push(...readList(await f.text()));
    if (!tracks.length) return this.say(lists.length ? 'That playlist only points at files on a disk. Choose the files themselves' : 'No music in there');
    this.start(tracks, songs.length === 1 && tracks.length === 1 ? tracks[0].title : 'Your files');
  }
  /** Everything that is not a station stops. */
  quiet() {
    this.asked++;
    if (this.frame) {
      this.frame.remove();
      this.frame = null;
    }
    $('tube').hidden = true;
    this.folded = false;
    $('tube').classList.remove('folded');
    clearTimeout(this.wait);
    this.g.audio.stopOwn();
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'auto';
    } catch {
      /* only on iPhones */
    }
  }

  // ---------- YouTube ----------
  show(what) {
    this.quiet();
    const f = (this.frame = el('iframe'));
    f.src = tube(what, location.origin);
    f.allow = 'autoplay; encrypted-media; picture-in-picture';
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    f.title = 'YouTube player';
    f.onload = () => this.post({ event: 'listening', id: 1 });
    $('tubeBox').replaceChildren(f);
    $('tube').hidden = false;
    $('tubeName').textContent = '';
    this.met = false;
    this.g.audio.guest('YouTube', {
      next: () => this.tell('nextVideo'),
      power: on => {
        if (on) this.fold(false);
        this.tell(on ? 'playVideo' : 'pauseVideo');
      },
    });
    this.sync();
    this.say('YouTube plays in its own window. Press play there if it waits for you');
    this.wait = setTimeout(() => {
      if (!this.met && this.frame === f) this.say('YouTube did not answer here. Try it on the game’s own web page');
    }, 9000);
  }
  /** Folded away it has to stop: YouTube does not allow a player nobody sees. */
  fold(on) {
    this.folded = on;
    $('tube').classList.toggle('folded', on);
    $('tubeFold').textContent = on ? 'Show' : 'Hide';
    this.tell(on ? 'pauseVideo' : 'playVideo');
  }
  post(m) {
    this.frame?.contentWindow?.postMessage(JSON.stringify(m), 'https://www.youtube-nocookie.com');
  }
  tell(func, args = []) {
    this.post({ event: 'command', func, args });
  }
  heard(e) {
    if (!this.frame || e.source !== this.frame.contentWindow || e.origin !== 'https://www.youtube-nocookie.com') return;
    let m = null;
    try {
      m = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
    } catch {
      return;
    }
    this.met = true;
    if (m?.event === 'onError')
      this.say([101, 150, 153].includes(m.info) ? 'The owner of that video does not let it play here' : 'YouTube cannot play that one');
    const t = m?.info?.videoData?.title;
    if (t && t !== this.title) {
      this.title = t;
      $('tubeName').textContent = String(t).slice(0, 80);
      this.g.audio.guestNow = String(t).slice(0, 40);
    }
    if (this.folded && m?.info?.playerState === 1) this.tell('pauseVideo');
  }
}
