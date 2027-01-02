// The Music tab: stations, the player's own links and files, and YouTube's own player next to the game.
import { read, readList, sortFiles, tube, Audius } from './music.js';
import { STATIONS } from './audio.js';
import { WorldRadio, Archive, KINDS, keep, turn, toFile } from './channels.js';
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
    this.world = new WorldRadio();
    this.archive = new Archive();
    /** Where words are looked for. */
    this.where = 'radio';
    this.asked = 0;
    const g = game;
    this.fill();
    for (const [id, name] of [
      ['radio', 'World radio'],
      ['archive', 'Internet Archive'],
      ['audius', 'Audius'],
    ]) {
      const b = el('button', 0, name);
      b.type = 'button';
      b.dataset.where = id;
      $('mWhere').append(b);
      b.onclick = () => {
        this.where = id;
        this.sync();
        const w = $('mLink').value.trim();
        if (w && read(w).kind === 'words') this.find(w);
      };
    }
    for (const [word, name] of Object.entries(KINDS)) {
      const b = el('button', 0, name);
      b.type = 'button';
      b.onclick = () => this.find(word, true);
      $('mKinds').append(b);
    }
    $('mKeep').onclick = () => this.now && this.store(this.now.name, this.now.link);
    $('mSave').onclick = () => {
      const a = el('a');
      a.href = URL.createObjectURL(new Blob([toFile(this.own)], { type: 'audio/x-mpegurl' }));
      a.download = 'my-channels.m3u';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    };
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
  /** A button for every station on the dial. Once more when one was added. */
  fill() {
    const g = this.g,
      list = [];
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
      list.push(b);
    }
    $('mStations').replaceChildren(...list);
  }
  sync() {
    const g = this.g,
      own = g.audio.info.freq === 'MINE',
      S = STATIONS[g.audio.st],
      last = g.set.music;
    for (const b of $('mStations').children) b.setAttribute('aria-pressed', !own && g.audio.on && b.dataset.station === S?.id);
    for (const b of $('mWhere').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.where === this.where);
    if (!own) this.now = null;
    this.rows();
    $('mKeep').hidden = !this.now?.link || this.own.some(c => c.link === this.now.link);
    if (!$('mKeep').hidden) $('mKeep').textContent = `Put ${this.now.name.slice(0, 28)} on my dial`;
    $('mSave').hidden = !this.own.length;
    $('mLast').hidden = !last?.link;
    if (last?.link) $('mLast').textContent = `Play again: ${last.name}`;
  }
  /** The player's channels, right behind the stations. */
  get own() {
    return (this.g.set.channels ||= []);
  }
  rows() {
    const box = $('mOwn'),
      say = JSON.stringify([this.own, this.now?.link]);
    box.hidden = $('mOwnHead').hidden = !this.own.length;
    if (this.drawn === say) return;
    this.drawn = say;
    box.replaceChildren(
      ...this.own.map(c => {
        const row = el('div', 'kept'),
          b = el('button', 0, c.name),
          x = el('button', 'off', '×');
        b.append(el('em', 0, new URL(c.link).hostname.replace(/^www\./, '')));
        b.setAttribute('aria-pressed', this.now?.link === c.link);
        b.onclick = () => this.open(c.link, c.name);
        x.setAttribute('aria-label', `Take ${c.name} off the dial`);
        x.onclick = () => {
          this.g.set.channels = this.own.filter(q => q !== c);
          this.g.save();
          this.sync();
          this.say(`${c.name} is off the dial`);
        };
        row.append(b, x);
        return row;
      }),
    );
  }
  store(name, link) {
    const said = keep(this.own, name, link);
    if (said === 'kept') this.g.save();
    this.sync();
    this.say(
      {
        kept: `${name} is on your dial, behind the stations`,
        there: 'It is on your dial already',
        full: 'The dial is full. Take one off first',
        no: 'Only links can go on the dial',
      }[said],
    );
  }
  /** The next or the previous channel on the dial. Gives its name. */
  dial(by) {
    const n = STATIONS.length,
      mine = this.now ? this.own.findIndex(c => c.link === this.now.link) : -1,
      at = turn(mine >= 0 ? n + mine : this.g.audio.st, by, n, this.own.length);
    if (at < n) {
      this.quiet();
      this.now = null;
      this.g.audio.tune(at);
      this.sync();
      return `${STATIONS[at].freq}  ${STATIONS[at].name}`;
    }
    const c = this.own[at - n];
    this.now = { name: c.name, link: c.link };
    this.open(c.link, c.name);
    return c.name;
  }
  keep(link, name) {
    this.now = { name: String(name).slice(0, 60), link: String(link).slice(0, 500) };
    this.g.set.music = { link: String(link).slice(0, 500), name: String(name).slice(0, 60) };
    this.g.save();
    this.sync();
  }

  /** A pasted link, or some words to look for. */
  async open(text, called) {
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
    if (what.kind === 'several') {
      this.start(
        what.links.map(url => ({ title: decodeURIComponent(url.split('/').pop() || url).slice(0, 80), url })),
        'Your links',
      );
      return;
    }
    if (what.kind === 'youtube') {
      this.show(what);
      this.keep(text, called || (what.list ? 'YouTube playlist' : 'YouTube video'));
      return;
    }
    if (what.kind === 'stream') {
      this.start([{ title: called || what.title, url: what.url, live: true }], called || what.title);
      this.keep(what.url, called || what.title);
      return;
    }
    this.say('One moment');
    let got = null;
    try {
      got =
        what.kind === 'audius'
          ? await this.audius.open(what.url)
          : what.kind === 'archive'
            ? await this.archive.open(what.id)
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
    if (!got?.tracks.length)
      return this.say(
        got
          ? 'Nothing in there may be played here'
          : what.kind === 'list'
            ? 'That server does not let other pages read its list. Save the file and choose it below instead'
            : 'That did not open. Check the link, or your connection',
      );
    this.start(got.tracks, called || got.name);
    this.keep(text, called || got.name);
  }
  /** Looks for some words in the place that is chosen. kind: the words are a kind of music. */
  async find(words, kind = false) {
    const mine = ++this.asked,
      box = $('mFound'),
      [name, look, play] = {
        radio: [
          'the world radio directory',
          () => this.world.find(words, kind ? 'tag' : 'name').then(async l => (l.length || kind || !words ? l : this.world.find(words, 'tag'))),
          p => {
            this.world.heard(p.id);
            this.start([{ title: p.name, url: p.url, live: true }], p.name);
            this.keep(p.url, p.name);
          },
        ],
        archive: ['the Internet Archive', () => this.archive.find(words), p => this.open(`https://archive.org/details/${p.id}`, p.name)],
        audius: [
          'Audius',
          () => this.audius.find(words).then(l => l.map(p => ({ ...p, by: `${p.by}, ${p.count} tracks` }))),
          async p => {
            const now = ++this.asked;
            this.say('One moment');
            try {
              const got = await this.audius.list(p.id, p.name);
              if (now !== this.asked) return;
              if (!got.tracks.length) return this.say('Nothing in there may be played here');
              this.start(got.tracks, got.name);
              if (p.link) this.keep(p.link, p.name);
            } catch {
              this.say('That playlist did not open');
            }
          },
        ],
      }[this.where];
    box.replaceChildren();
    this.say(`Looking in ${name}`);
    let list = null;
    try {
      list = await look();
    } catch {
      /* said below */
    }
    if (mine !== this.asked) return;
    if (!list) return this.say(`${name[0].toUpperCase()}${name.slice(1)} did not answer. Try one of the other two`);
    if (!list.length) return this.say('Nothing found. Try another word, or another place to look');
    this.say(words ? `${KINDS[words] || `“${words}”`}, from ${name}` : `Popular now, from ${name}`);
    for (const p of list) {
      const li = el('li'),
        b = el('button', 0, p.name);
      b.append(el('em', 0, p.by));
      b.onclick = () => play(p);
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
    this.now = null;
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
