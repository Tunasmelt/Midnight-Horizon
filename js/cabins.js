// The inside of every player car: its colours, its kind of dials, and where everything goes. Pure numbers: drawn by js/car/cockpit.js.
// Metres in the car's own space: x to the right, y up, forward is -z.
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// Colours are light thrown back, 0..1, not screen values.
const BLACK = [0.028, 0.027, 0.028],
  COAL = [0.05, 0.05, 0.054],
  TAN = [0.2, 0.128, 0.076],
  CREAM = [0.52, 0.43, 0.31],
  BROWN = [0.075, 0.044, 0.028],
  OXBLOOD = [0.1, 0.014, 0.015],
  GREY = [0.13, 0.13, 0.135],
  BLUE = [0.026, 0.04, 0.066],
  GREEN = [0.034, 0.052, 0.04],
  SAND = [0.34, 0.27, 0.18];

/**
 * dash, low, seat, door: colours of the padded top, the lower half, the seats and the door cards.
 * trim: the strip across the dashboard. cluster: which dials. hood: what shades them. wheel, vents, shift, chair: which kind.
 */
export const CABINS = {
  sedan: {
    dash: BROWN,
    low: TAN,
    seat: TAN,
    door: TAN,
    trim: 'wood',
    cluster: 'twin',
    hood: 'brow',
    wheel: 'two',
    vents: 'square',
    shift: 'auto',
    chair: 'pleat',
    script: 'Meridian',
  },
  wagon: {
    dash: GREEN,
    low: SAND,
    seat: SAND,
    door: SAND,
    trim: 'wood',
    cluster: 'solo',
    hood: 'brow',
    wheel: 'two',
    vents: 'square',
    shift: 'auto',
    chair: 'pleat',
    script: 'Overland',
  },
  muscle: {
    dash: BLACK,
    low: BLACK,
    seat: BLACK,
    door: BLACK,
    trim: 'walnut',
    cluster: 'twin',
    hood: 'pods',
    wheel: 'wood3',
    vents: 'round',
    shift: 'gate',
    chair: 'pleat',
    script: 'Carrow',
  },
  touring: {
    dash: COAL,
    low: GREY,
    seat: GREY,
    door: GREY,
    trim: 'dark',
    cluster: 'vfd',
    hood: 'arch',
    wheel: 'three',
    vents: 'square',
    shift: 'stick',
    chair: 'sport',
    script: 'Kaido',
  },
  compact: {
    dash: COAL,
    low: BLUE,
    seat: BLUE,
    door: COAL,
    trim: 'dark',
    cluster: 'solo',
    hood: 'arch',
    wheel: 'three',
    vents: 'round',
    shift: 'stick',
    chair: 'cloth',
    script: 'Pico',
  },
  cab: {
    dash: BLACK,
    low: OXBLOOD,
    seat: OXBLOOD,
    door: OXBLOOD,
    trim: 'chrome',
    cluster: 'solo',
    hood: 'pods',
    wheel: 'thin',
    vents: 'round',
    shift: 'column',
    chair: 'bench',
    script: 'Nightline',
  },
  hauler: {
    dash: COAL,
    low: GREY,
    seat: BLUE,
    door: GREY,
    trim: 'dark',
    cluster: 'truck',
    hood: 'brow',
    wheel: 'four',
    vents: 'square',
    shift: 'stick',
    chair: 'cloth',
    script: 'Boxer',
  },
  concept: {
    dash: COAL,
    low: BLACK,
    seat: CREAM,
    door: BLACK,
    trim: 'alu',
    cluster: 'glass',
    hood: 'arch',
    wheel: 'flat',
    vents: 'slot',
    shift: 'none',
    chair: 'sport',
    script: 'Halcyon',
  },
  bantam: {
    dash: BLACK,
    low: CREAM,
    seat: OXBLOOD,
    door: OXBLOOD,
    trim: 'paint',
    cluster: 'solo',
    hood: 'pods',
    wheel: 'thin',
    vents: 'round',
    shift: 'stick',
    chair: 'pleat',
    script: 'Bantam',
  },
  rally: {
    dash: COAL,
    low: COAL,
    seat: BLACK,
    door: COAL,
    trim: 'carbon',
    cluster: 'pods',
    hood: 'arch',
    wheel: 'sport',
    vents: 'square',
    shift: 'stick',
    chair: 'sport',
    script: 'Corso',
  },
  drover: {
    dash: BROWN,
    low: SAND,
    seat: BROWN,
    door: SAND,
    trim: 'wood',
    cluster: 'truck',
    hood: 'brow',
    wheel: 'three',
    vents: 'square',
    shift: 'column',
    chair: 'bench',
    script: 'Drover',
  },
  trail: {
    dash: COAL,
    low: SAND,
    seat: SAND,
    door: GREY,
    trim: 'dark',
    cluster: 'truck',
    hood: 'arch',
    wheel: 'four',
    vents: 'square',
    shift: 'stick',
    chair: 'cloth',
    script: 'Mesa',
  },
  van: {
    dash: GREY,
    low: COAL,
    seat: COAL,
    door: GREY,
    trim: 'dark',
    cluster: 'twin',
    hood: 'arch',
    wheel: 'four',
    vents: 'square',
    shift: 'stick',
    chair: 'cloth',
    script: 'Harbour',
  },
  rod: {
    dash: BLACK,
    low: BLACK,
    seat: OXBLOOD,
    door: OXBLOOD,
    trim: 'alu',
    cluster: 'pods',
    hood: 'pods',
    wheel: 'wood3',
    vents: 'none',
    shift: 'gate',
    chair: 'pleat',
    script: 'Ember',
  },
  medic: {
    dash: COAL,
    low: GREY,
    seat: BLACK,
    door: GREY,
    trim: 'dark',
    cluster: 'vfd',
    hood: 'brow',
    wheel: 'four',
    vents: 'square',
    shift: 'auto',
    chair: 'cloth',
    script: 'Medic',
  },
  patrol: {
    dash: BLACK,
    low: BLUE,
    seat: COAL,
    door: BLUE,
    trim: 'dark',
    cluster: 'vfd',
    hood: 'brow',
    wheel: 'two',
    vents: 'square',
    shift: 'column',
    chair: 'cloth',
    script: 'Riverside',
  },
  astral: {
    dash: BLACK,
    low: BLACK,
    seat: TAN,
    door: TAN,
    trim: 'carbon',
    cluster: 'five',
    hood: 'arch',
    wheel: 'sport',
    vents: 'slot',
    shift: 'gate',
    chair: 'sport',
    script: 'Astral',
  },
  pony: {
    dash: BLACK,
    low: BLACK,
    seat: BLUE,
    door: BLACK,
    trim: 'alu',
    cluster: 'twin',
    hood: 'pods',
    wheel: 'wood3',
    vents: 'round',
    shift: 'stick',
    chair: 'pleat',
    script: 'Palomino',
  },
  raijin: {
    dash: COAL,
    low: COAL,
    seat: COAL,
    door: COAL,
    trim: 'dark',
    cluster: 'pods',
    hood: 'arch',
    wheel: 'sport',
    vents: 'square',
    shift: 'stick',
    chair: 'sport',
    script: 'Raijin',
  },
  hoshi: {
    dash: BLACK,
    low: BLACK,
    seat: BLACK,
    door: BLACK,
    trim: 'black',
    cluster: 'pods',
    hood: 'pods',
    wheel: 'wood3',
    vents: 'round',
    shift: 'stick',
    chair: 'pleat',
    script: 'Hoshi',
  },
  elster: {
    dash: BLACK,
    low: OXBLOOD,
    seat: OXBLOOD,
    door: OXBLOOD,
    trim: 'black',
    cluster: 'five',
    hood: 'arch',
    wheel: 'three',
    vents: 'slot',
    shift: 'stick',
    chair: 'sport',
    script: 'Elster',
  },
  marquise: {
    dash: CREAM,
    low: TAN,
    seat: CREAM,
    door: CREAM,
    trim: 'engine',
    cluster: 'five',
    hood: 'pods',
    wheel: 'sport',
    vents: 'round',
    shift: 'gate',
    chair: 'sport',
    script: 'Marquise',
  },
};
export const cabinOf = id => (Object.hasOwn(CABINS, id) ? CABINS[id] : CABINS.sedan);

/** The dials of each kind of cluster: middle and radius in the panel, and the panel's size. `flat` ones are drawn on a screen. */
const CLUSTERS = {
  twin: {
    w: 0.3,
    h: 0.124,
    dials: [
      ['speed', -0.085, 0, 0.054],
      ['rev', 0.085, 0, 0.054],
      ['fuel', 0, 0.0295, 0.0265],
      ['temp', 0, -0.0295, 0.0265],
    ],
  },
  solo: {
    w: 0.3,
    h: 0.124,
    dials: [
      ['speed', -0.012, 0, 0.058],
      ['rev', 0.096, 0, 0.044],
      ['fuel', -0.107, 0.0285, 0.026],
      ['temp', -0.107, -0.0285, 0.026],
    ],
  },
  pods: {
    w: 0.37,
    h: 0.124,
    dials: [
      ['speed', 0.062, 0, 0.057],
      ['rev', -0.062, 0, 0.057],
      ['fuel', 0.152, -0.012, 0.028],
      ['temp', -0.152, -0.012, 0.028],
    ],
  },
  five: {
    w: 0.43,
    h: 0.12,
    dials: [
      ['speed', 0.1, 0, 0.047],
      ['rev', 0, 0, 0.052],
      ['temp', -0.1, 0, 0.046],
      ['fuel', -0.18, -0.006, 0.033],
      ['clock', 0.181, -0.006, 0.033],
    ],
  },
  truck: {
    w: 0.39,
    h: 0.124,
    dials: [
      ['speed', -0.131, 0, 0.056],
      ['rev', -0.014, 0, 0.056],
      ['fuel', 0.077, 0.029, 0.026],
      ['temp', 0.077, -0.029, 0.026],
      ['oil', 0.138, 0.029, 0.026],
      ['volt', 0.138, -0.029, 0.026],
    ],
  },
  vfd: {
    w: 0.32,
    h: 0.115,
    flat: true,
    dials: [
      ['speed', -0.095, 0, 0.05],
      ['rev', 0.02, 0, 0.05],
      ['fuel', 0.12, 0.027, 0.024],
      ['temp', 0.12, -0.027, 0.024],
    ],
  },
  glass: {
    w: 0.3,
    h: 0.115,
    flat: true,
    dials: [
      ['speed', 0, 0, 0.055],
      ['rev', -0.1, 0, 0.04],
      ['fuel', 0.1, 0.027, 0.024],
      ['temp', 0.1, -0.027, 0.024],
    ],
  },
};
export const clusterOf = cabin => CLUSTERS[cabin.cluster] || CLUSTERS.twin;

/** Where the big parts go in this car, from its measurements. `seat` is how far the driver's eye sits from the wheel. */
export function fit(M, cabin, seat = [0, 0.285, 0.5]) {
  const [sx, sy, sz] = M.steer,
    W = M.windshield,
    D = M.dash,
    I = M.int,
    truck = M.dim[1] > 2.6;
  const eye = [sx + seat[0], Math.min(sy + seat[1], W.hi[1] - 0.02), sz + seat[2]];
  const wheel = { x: sx, y: sy, z: sz, r: truck ? 0.215 : cabin.wheel === 'sport' ? 0.172 : cabin.wheel === 'thin' ? 0.192 : 0.18 };
  // Dials need room behind the wheel, and the dashboard room in front of the glass.
  const face = Math.max(Math.min(sz - 0.16, D.hi[2] + 0.03), sz - 0.28, W.lo[2] + 0.08);
  const C = clusterOf(cabin),
    front = face + 0.04,
    k = (wheel.z - eye[2]) / (front - eye[2]);
  const panel = { x: sx, y: eye[1] + (wheel.y + wheel.r * 0.55 - eye[1]) / k, z: front, w: C.w, h: C.h };
  const half = Math.min(I.hi[0], M.dim[0] / 2 - 0.05, Math.max(-D.lo[0], D.hi[0]) + 0.05);
  const top = Math.min(D.hi[1], W.lo[1] + 0.03, panel.y + panel.h / 2 + 0.015);
  const floor = M.seats ? Math.min(M.seats.lo[1], I.lo[1] + 0.06) : I.lo[1] + 0.02;
  // The middle of the car, a little nearer the driver when the cab is wide.
  const reach = clamp(sx + 0.36, -0.3, 0),
    size = truck ? 1.15 : clamp((top - floor) / 0.55, 0.8, 1);
  return {
    eye,
    wheel,
    face,
    panel,
    half,
    top,
    floor,
    back: eye[2] + 0.12,
    stack: { x: cabin.shift === 'none' ? 0.31 : reach, w: 0.19 * size, h: 0.21 * size },
    tilt: Math.atan2(eye[1] - panel.y, eye[2] - face) * 0.55,
  };
}

/** How far the steering wheel has to come towards the driver, in metres, so that nothing stands in its way.
 * points: x, y, z of everything around it, in the wheel's own axes with z towards the driver. r: the wheel, rim: half its thickness, eye: how far away the eye is. */
export function wheelRoom(points, { r, rim, eye }) {
  let top = -Infinity;
  for (let i = 0; i + 2 < points.length; i += 3) {
    const x = points[i],
      y = points[i + 1],
      z = points[i + 2];
    if (z > top && x * x + y * y < (r + rim) ** 2) top = z;
  }
  return top === -Infinity ? 0 : clamp(top + rim + 0.0105, 0, Math.max(0, Math.min(0.09, eye - 0.25)));
}

/** Every dial with its place in the panel. */
export const dialsOf = cabin => clusterOf(cabin).dials.map(([kind, x, y, r]) => ({ kind, x, y, r, flat: Boolean(clusterOf(cabin).flat) }));

/** The angle of a needle in radians: three quarters of a turn, clockwise as the value rises. Zero points to the right. */
export function sweep(value, lo, hi) {
  const k = clamp(((Number.isFinite(value) ? value : lo) - lo) / (hi - lo));
  return Math.PI * (1.25 - 1.5 * k);
}

/** The keys on the middle of the dashboard, as shares of its face; y runs down. `knob` ones are halves of a round knob. */
export function keysOf() {
  const K = [],
    put = (id, x, y, w, h, more = {}) => K.push({ id, x, y, w, h, ...more });
  put('vol-', 0.035, 0.075, 0.075, 0.13, { knob: 'vol' });
  put('vol+', 0.11, 0.075, 0.075, 0.13, { knob: 'vol' });
  put('power', 0.23, 0.2, 0.16, 0.062);
  put('prev', 0.42, 0.2, 0.16, 0.062);
  put('next', 0.61, 0.2, 0.16, 0.062);
  for (const [i, k] of ['temp', 'fan'].entries()) {
    const x = 0.06 + i * 0.325;
    put(k + '-', x, 0.355, 0.115, 0.21, { knob: k });
    put(k + '+', x + 0.115, 0.355, 0.115, 0.21, { knob: k });
  }
  put('mode', 0.71, 0.355, 0.23, 0.21, { knob: 'mode' });
  put('ac', 0.06, 0.625, 0.26, 0.068);
  put('defog', 0.37, 0.625, 0.26, 0.068);
  put('unit', 0.68, 0.625, 0.26, 0.068);
  put('lights', 0.06, 0.745, 0.26, 0.085);
  put('hazard', 0.37, 0.745, 0.26, 0.085);
  put('dome', 0.68, 0.745, 0.26, 0.085);
  for (let i = 0; i < 5; i++) put('wip' + i, 0.06 + i * 0.18, 0.885, 0.16, 0.075);
  return K;
}
