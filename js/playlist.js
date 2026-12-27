// The radio's order of play: every track once, in a fresh order each round, never the same one twice running.
export const stationsWith = stations => stations.filter(s => s.tracks?.length);

export class Playlist {
  constructor(tracks, random = Math.random) {
    this.good = [...tracks];
    this.random = random;
    this.queue = [];
    this.now = null;
  }
  get title() { return this.now?.title || ''; }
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
  /** The present track wouldn't load. Drops it and gives the next one, or null when nothing is left. */
  failed() {
    const bad = this.now;
    this.good = this.good.filter(t => t !== bad);
    this.queue = this.queue.filter(t => t !== bad);
    return this.next();
  }
}

// Stub.
export const nowPlaying = () => '';
export class Shelf { get() { return Promise.resolve(null); } }
