// The radio's order of play: every track once, in a fresh order each round, never the same one twice running.
export const stationsWith = stations => stations.filter(s => s.tracks?.length);

export class Playlist {
  constructor(tracks, random = Math.random) {
    this.all = [...tracks];
    this.good = [...tracks];
    this.random = random;
    this.queue = [];
    this.now = null;
  }
  get title() {
    return this.now?.title || '';
  }
  next() {
    if (!this.good.length) return (this.now = null);
    if (!this.queue.length) this.deal();
    return (this.now = this.queue.shift());
  }
  deal() {
    const pack = [...this.good];
    for (let i = pack.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [pack[i], pack[j]] = [pack[j], pack[i]];
    }
    // A new round may not start with the track that has just ended.
    if (pack.length > 1 && pack[0] === this.now) pack.push(pack.shift());
    this.queue = pack;
  }
  /** Tracks that failed get another chance: the connection may be back. */
  revive() {
    this.good = [...this.all];
  }
  /** The present track wouldn't load. Drops it and gives the next one, or null when nothing is left. */
  failed() {
    const bad = this.now;
    this.good = this.good.filter(t => t !== bad);
    this.queue = this.queue.filter(t => t !== bad);
    return this.next();
  }
}

/** What the radio display says about a track: its title and, when somebody else made it, who. */
export const nowPlaying = track => (track ? track.title + (track.by ? `, ${track.by}` : '') : '');

/** Keeps the tracks used last ready to play. The one not used for longest makes room. */
export class Shelf {
  constructor(load, most = 2) {
    this.load = load;
    this.most = most;
    this.kept = new Map();
  }
  get size() {
    return this.kept.size;
  }
  get(file) {
    const sound = this.kept.get(file) || this.load(file);
    this.kept.delete(file);
    this.kept.set(file, sound);
    if (this.kept.size > this.most) this.kept.delete(this.kept.keys().next().value);
    // One that failed is forgotten, so it can be asked for again.
    Promise.resolve(sound).catch(() => {
      if (this.kept.get(file) === sound) this.kept.delete(file);
    });
    return sound;
  }
}
