// The events in the city and who is winning. Pure numbers.
import { BLOCK } from './map.js';
export const EVENTS = {
  cruise: {
    name: 'Cruise',
    line: 'The whole city, no clock. Jump the broken bridge, or just look around.',
    room: 'The whole city, together. No clock and nobody wins.',
  },
  blitz: {
    name: 'Blitz',
    line: 'Three gates and a finish, in order, before the clock runs out.',
    room: 'The same gates in the same order. Beat the clock, and each other.',
  },
  checkpoint: {
    name: 'Checkpoint',
    line: 'Reach every gate in any order, then the finish. Five rivals want to be first.',
    room: 'Reach every gate in any order, then the finish.',
  },
  circuit: { name: 'Circuit', line: 'Three laps round the same gates against five rivals.', room: 'Three laps round the same gates.' },
  robbers: {
    name: 'Cops and Robbers',
    line: 'Two sides, one load of gold. Get it to the hideout, or ram it loose and bring it back.',
    room: 'Two sides, one load of gold. Ram whoever has it.',
  },
};
/** What the player can choose for Downtown, apart from the event. */
export const CHOICES = {
  cars: { name: 'Cars', list: { earn: 'Earn them', all: 'All open' } },
  custom: { name: 'Parts and looks', list: { earn: 'Earn them', all: 'All open, free' } },
  cityHour: { name: 'Time', list: { auto: 'Usual', day: 'Day', golden: 'Sunset', night: 'Night' } },
  cityWeather: { name: 'Weather', list: { auto: 'Usual', rain: 'Rain', fog: 'Fog', snow: 'Snow', hurricane: 'Hurricane' } },
  skill: { name: 'Rivals', first: 'usual', list: { easy: 'Easy', usual: 'Usual', hard: 'Hard' } },
  side: { name: 'Side', list: { robbers: 'Robber', cops: 'Cop' } },
  damage: { name: 'Damage', list: { full: 'Until it’s wrecked', looks: 'Dents only', off: 'Off' } },
  police: { name: 'Police', list: { on: 'On patrol', off: 'Off' } },
  people: { name: 'People', list: { gore: 'Run over, with gore', tumble: 'Tumble', safe: 'They get away' } },
};
/** What the skill makes of a rival. */
export const SKILL = { easy: 0.8, usual: 1, hard: 1.13 };
/** Where the game is hosted. Rooms need its server. */
export const LIVE = 'midnight-express-one.vercel.app';
export const COURSES = {
  blitz: [
    {
      name: 'Market run',
      start: [1, 1],
      gates: [
        [4, 2],
        [8, 3],
        [9, 1],
        [8, 0],
      ],
      time: 100,
    },
    {
      name: 'Over the water',
      start: [2, 2],
      gates: [
        [3, 4],
        [5, 6],
        [8, 7],
        [10, 5],
      ],
      time: 105,
    },
    {
      name: 'Tower dash',
      start: [8, 8],
      gates: [
        [6, 8],
        [4, 9],
        [3, 7],
        [2, 4],
      ],
      time: 95,
    },
    {
      name: 'Shoreline',
      start: [5, 0],
      gates: [
        [8, 1],
        [10, 3],
        [10, 6],
        [8, 9],
      ],
      time: 105,
    },
  ],
  checkpoint: [
    {
      name: 'Both banks',
      start: [5, 1],
      gates: [
        [2, 2],
        [8, 3],
        [3, 6],
        [8, 7],
        [5, 9],
      ],
    },
    {
      name: 'Around the park',
      start: [3, 0],
      gates: [
        [6, 0],
        [8, 2],
        [6, 3],
        [9, 4],
        [10, 1],
      ],
    },
    {
      name: 'Rooftop shadows',
      start: [2, 6],
      gates: [
        [4, 8],
        [6, 6],
        [7, 9],
        [9, 7],
        [5, 7],
      ],
    },
    {
      name: 'End to end',
      start: [0, 0],
      gates: [
        [3, 3],
        [0, 8],
        [6, 7],
        [9, 3],
        [10, 9],
      ],
    },
  ],
  circuit: [
    {
      name: 'Park ring',
      start: [6, 0],
      gates: [
        [8, 1],
        [8, 3],
        [6, 3],
        [6, 1],
      ],
    },
    {
      name: 'Bridge loop',
      start: [3, 3],
      gates: [
        [3, 5],
        [4, 6],
        [5, 5],
        [5, 4],
        [4, 3],
      ],
    },
    {
      name: 'Downtown square',
      start: [3, 7],
      gates: [
        [5, 7],
        [7, 7],
        [7, 9],
        [5, 9],
        [3, 9],
      ],
    },
    {
      name: 'Lake run',
      start: [8, 4],
      gates: [
        [10, 4],
        [10, 7],
        [8, 7],
        [8, 5],
      ],
    },
  ],
  // The first gate is the bank, the second the hideout.
  robbers: [
    {
      name: 'Lantern Square Bank',
      start: [3, 6],
      gates: [
        [5, 7],
        [1, 3],
      ],
    },
    {
      name: 'Lakeside Savings',
      start: [8, 2],
      gates: [
        [10, 4],
        [2, 1],
      ],
    },
    {
      name: 'Glass Heights Trust',
      start: [6, 7],
      gates: [
        [6, 9],
        [8, 2],
      ],
    },
    {
      name: 'Orchard Rows Post Office',
      start: [3, 1],
      gates: [
        [2, 2],
        [7, 7],
      ],
    },
  ],
};
export const LAPS = 3,
  REACH = 13,
  COUNT = 3;
const spot = g => ({ x: g[0] * BLOCK, s: g[1] * BLOCK });

export class Race {
  constructor(kind, course = 0) {
    this.kind = EVENTS[kind] ? kind : 'cruise';
    const list = COURSES[this.kind];
    this.course = list ? list[((course % list.length) + list.length) % list.length] : null;
    this.gates = (this.course?.gates || []).map(spot);
    this.racers = new Map();
    this.time = 0;
    this.wait = this.kind === 'cruise' ? 0 : COUNT;
    this.left = this.course?.time ?? null;
    this.over = false;
  }
  get going() {
    return this.wait <= 0;
  }
  add(id, name = id) {
    const r = { id, name, done: new Set(), lap: 0, next: 0, at: null, x: 0, s: 0 };
    this.racers.set(id, r);
    return r;
  }
  drop(id) {
    this.racers.delete(id);
  }
  get goal() {
    return this.kind === 'circuit' ? this.gates.length * LAPS : this.gates.length;
  }
  /** Gates this racer may take now. In Checkpoint the last one counts only when all the others are done. */
  open(id) {
    const r = this.racers.get(id);
    if (!r || r.at !== null || !this.gates.length) return [];
    if (this.kind !== 'checkpoint') return [r.next % this.gates.length];
    const last = this.gates.length - 1,
      left = this.gates.map((_, i) => i).filter(i => i < last && !r.done.has(i));
    return left.length ? left : [last];
  }
  count(id) {
    const r = this.racers.get(id);
    return r ? (this.kind === 'checkpoint' ? r.done.size : r.next) : 0;
  }
  /** Where everyone is: [{ id, x, s }]. Gives back what happened. */
  step(dt, places) {
    const news = [];
    if (this.kind === 'cruise' || this.over) return news;
    if (this.wait > 0) {
      this.wait -= dt;
      const now = Math.max(0, Math.ceil(this.wait));
      if (this.wait <= 0) {
        this.time = -this.wait;
        if (this.left !== null) this.left = Math.max(0, this.left + this.wait);
      }
      if (now !== this.said && (this.said = now) < COUNT + 1) news.push(now > 0 ? { type: 'count', n: now } : { type: 'go' });
      return news;
    }
    this.time += dt;
    for (const { id, x, s } of places) {
      const r = this.racers.get(id);
      if (!r) continue;
      r.x = x;
      r.s = s;
      for (const g of this.open(id))
        if (Math.hypot(x - this.gates[g].x, s - this.gates[g].s) < REACH) {
          if (this.kind === 'checkpoint') r.done.add(g);
          else r.next++;
          const n = this.count(id);
          if (n >= this.goal) {
            r.at = this.time;
            news.push({ type: 'finish', id, place: this.rank().findIndex(q => q.id === id) + 1 });
          } else news.push({ type: 'gate', id, gate: g, n, lap: this.kind === 'circuit' && r.next % this.gates.length === 0 ? r.next / this.gates.length : 0 });
          break;
        }
    }
    if (this.left !== null) {
      this.left = Math.max(0, this.left - dt);
      if (!this.left && [...this.racers.values()].some(r => r.at === null)) {
        this.over = true;
        news.push({ type: 'late' });
      }
    }
    return news;
  }
  /** What a friend in a room says about their own race. */
  tell(id, { gate, n }) {
    const r = this.racers.get(id);
    if (!r || r.at !== null || !(gate >= 0 && gate < this.gates.length) || !(n > 0 && n <= this.goal)) return;
    if (this.kind === 'checkpoint') r.done.add(gate);
    else r.next = Math.max(r.next, n);
  }
  end(id, at) {
    const r = this.racers.get(id);
    if (!r || r.at !== null || !this.gates.length || !(at > 0)) return 0;
    r.at = at;
    if (this.kind === 'checkpoint') this.gates.forEach((_, i) => r.done.add(i));
    else r.next = this.goal;
    return this.rank().indexOf(r) + 1;
  }
  /** First to last: finished ones by time, then by gates taken, then by how near the next gate is. */
  rank() {
    const far = r => Math.min(...this.open(r.id).map(g => Math.hypot(r.x - this.gates[g].x, r.s - this.gates[g].s)), 1e6);
    return [...this.racers.values()].sort((a, b) => (a.at ?? 1e9) - (b.at ?? 1e9) || this.count(b.id) - this.count(a.id) || far(a) - far(b));
  }
}
/** Places on the starting grid behind the start junction, facing the first gate. */
export function grid(course, n) {
  const [i, j] = course.start,
    g = course.gates[0],
    north = Math.abs(g[1] - j) >= Math.abs(g[0] - i) || g[0] === i,
    dir = north ? Math.sign(g[1] - j) || 1 : Math.sign(g[0] - i) || 1,
    yaw = north ? (dir > 0 ? 0 : Math.PI) : (dir * Math.PI) / 2;
  return Array.from({ length: n }, (_, k) => {
    const back = 2 - Math.floor(k / 2) * 6.4,
      side = k % 2 ? 2.3 : -2.3;
    return { x: i * BLOCK + Math.sin(yaw) * back + Math.cos(yaw) * side, s: j * BLOCK + Math.cos(yaw) * back - Math.sin(yaw) * side, yaw };
  });
}
