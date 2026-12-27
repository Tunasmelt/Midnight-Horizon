// How much to draw, and how often. Pure decisions: no graphics here, so they can be tested on pretend machines.

/**
 * draw: pixels = share of the screen's size, sharp = most screen pixels per CSS pixel, out = the same for the picture after it has been drawn up to size, smooth = edge samples,
 * shadow = shadow picture size, view = 160 m stretches ahead, mirrored = size of the wet-road picture (0 is none),
 * mirror = share of frames that refresh the rear-view mirror, rain and plants = share kept,
 * shades = share of pictures in which Downtown's shadows are worked out again, detail = how far out cars keep their full shape, gauges = redraws a second,
 * blur = samples along the smear at speed (0 is none), air = steps through lit fog (0 is none), shade = soft dark in corners and under things.
 */
export const GRAPHICS = {
  performance: {
    name: 'Performance',
    note: 'For laptops without a graphics card',
    cost: 0.32,
    draw: {
      pixels: 0.65,
      sharp: 1,
      out: 1.5,
      smooth: 0,
      shadow: 1024,
      view: 6,
      mirrored: 0,
      mirror: 0.34,
      rain: 0.4,
      plants: 0.55,
      detail: 0.5,
      shades: 0.34,
      gauges: 30,
      blur: 0,
      air: 0,
      shade: 0,
    },
  },
  balanced: {
    name: 'Balanced',
    note: 'Reflections and shadows, a little softer',
    cost: 0.58,
    draw: {
      pixels: 0.72,
      sharp: 1.25,
      out: 1.75,
      smooth: 2,
      shadow: 1024,
      view: 8,
      mirrored: 0.35,
      mirror: 0.5,
      rain: 0.7,
      plants: 0.8,
      detail: 0.7,
      shades: 0.5,
      gauges: 60,
      blur: 5,
      air: 0,
      shade: 0,
    },
  },
  quality: {
    name: 'Quality',
    note: 'The look the game was made for',
    cost: 1,
    draw: {
      pixels: 1,
      sharp: 1.5,
      out: 2,
      smooth: 4,
      shadow: 2048,
      view: 10,
      mirrored: 0.5,
      mirror: 0.5,
      rain: 1,
      plants: 1,
      detail: 1,
      shades: 1,
      gauges: 60,
      blur: 9,
      air: 14,
      shade: 1,
    },
  },
  ultra: {
    name: 'Ultra',
    note: 'Sharper everything, for a strong graphics card',
    cost: 1.8,
    draw: {
      pixels: 1,
      sharp: 2,
      out: 2,
      smooth: 4,
      shadow: 4096,
      view: 12,
      mirrored: 0.75,
      mirror: 1,
      rain: 1,
      plants: 1,
      detail: 2,
      shades: 1,
      gauges: 60,
      blur: 13,
      air: 22,
      shade: 1,
    },
  },
};
const OLD = { low: 'performance', medium: 'balanced', high: 'quality' };

/** A saved graphics mode, or automatic when it isn't one. */
export function cleanMode(mode) {
  if (typeof mode !== 'string') return 'auto';
  const now = OLD[mode] || mode;
  return Object.hasOwn(GRAPHICS, now) ? now : 'auto';
}

const level = id => ({ id, ...GRAPHICS[id] });
// What automatic may pick, lightest first. Two sit between or below the modes, so the steps are small.
const LADDER = [
  { ...level('performance'), id: 'lowest', name: 'Lowest', cost: 0.2, draw: { ...GRAPHICS.performance.draw, pixels: 0.5, view: 5, plants: 0.4 } },
  level('performance'),
  level('balanced'),
  {
    ...level('quality'),
    id: 'quality-light',
    name: 'Quality, lighter',
    cost: 0.78,
    draw: { ...GRAPHICS.quality.draw, pixels: 0.77, sharp: 1.25, out: 2, smooth: 2, air: 10, shade: 0 },
  },
  level('quality'),
];

// The big or rare ones a phone does without.
const SPARED = ['t_bus', 't_hauler', 't_luxe', 't_modern', 't_wagon'];
/** Which traffic cars to load. */
/** Traffic cars that come after the game has started: on a computer one by one, on a phone only when a friend drives one. */
export const LATER = ['t_van', 't_trail', 't_drover', 't_bantam', 't_touring', 't_muscle', 't_rally', 't_medic', 't_rod', 't_astral', 't_concept'];
/** The few that are there when the menu opens. */
export const SOON = ['t_sedan', 't_hatch', 't_compact'];
export const trafficFor = (ids, phone) => (phone ? ids.filter(id => !SPARED.includes(id) && !LATER.includes(id)) : [...ids]);

const LONG = 500;
const NOTICE = 0.8;
const SLOW = 1.12;
const PATIENCE = 8;

/** Watches frame times. On automatic it moves to a lighter level when frames are late, and tries a heavier one after a calm while. */
export class Governor {
  constructor({ mode = 'auto', target = 60, phone = false } = {}) {
    this.first = phone ? LADDER.findIndex(l => l.id === 'balanced') : LADDER.length - 1;
    this.set(mode);
    this.want(target);
  }
  set(mode) {
    this.mode = cleanMode(mode);
    this.level = this.mode === 'auto' ? LADDER[this.first] : level(this.mode);
    this.patience = PATIENCE;
    this.tried = 0;
    this.fresh();
  }
  want(target) {
    this.target = target || 60;
    this.limit();
  }
  /** The screen's own refresh time in ms. No machine can beat it, so a 50 Hz screen is not a slow machine. */
  screen(refresh) {
    this.refresh = Math.min(22, Math.max(4, refresh));
    this.limit();
  }
  limit() {
    this.late = Math.max(1000 / this.target, this.refresh || 0) * SLOW;
    this.fresh();
  }
  fresh() {
    this.times = [];
    this.spent = 0;
    this.calm = 0;
    this.stuck = 0;
  }

  /** One frame's time in milliseconds. */
  frame(ms) {
    // One very long frame is a hidden tab. Several in a row are a machine that needs less to draw.
    if (ms >= LONG) {
      if (++this.stuck >= 4) this.lighter(ms);
      return;
    }
    this.stuck = 0;
    this.times.push(ms);
    this.spent += ms / 1000;
    if (this.spent < NOTICE || this.times.length < 8) return;
    // The average without the odd ones out: a held rate mixes shorter and longer waits, and one hitch is not a slow machine.
    const cut = Math.ceil(this.times.length / 10),
      kept = this.times.sort((a, b) => a - b).slice(cut, -cut),
      spent = this.spent;
    const usual = kept.reduce((a, b) => a + b, 0) / kept.length;
    this.ms = usual;
    this.times = [];
    this.spent = 0;
    if (usual > this.late) this.lighter(usual);
    else this.calmFor(spent);
  }
  lighter(ms) {
    const i = LADDER.indexOf(this.level);
    // A step up that didn't work out makes the next try wait much longer.
    if (this.tried > 0) this.patience = Math.min(600, this.patience * 3);
    if (i > 0) {
      const fits = (this.level.cost * this.late) / ms;
      let to = i - 1;
      while (to > 0 && LADDER[to].cost > fits) to--;
      this.level = LADDER[to];
    }
    this.tried = 0;
    this.fresh();
  }
  calmFor(seconds) {
    this.calm += seconds;
    this.tried = Math.max(0, this.tried - seconds);
    const i = LADDER.indexOf(this.level);
    if (i < 0 || i === LADDER.length - 1 || this.calm < this.patience) return;
    this.level = LADDER[i + 1];
    this.fresh();
    this.tried = 6;
  }
}

/** Decides which screen refreshes get a new frame, so a held frame rate is even. 0 means every refresh. */
export class Pacer {
  constructor(rate = 0) {
    this.rate = rate;
    this.next = null;
  }
  due(now) {
    if (!this.rate) return true;
    const wait = 1000 / this.rate;
    if (this.next === null || now - this.next > wait * 3) {
      this.next = now + wait;
      return true;
    }
    if (now < this.next - 2) return false;
    this.next += wait;
    return true;
  }
}
