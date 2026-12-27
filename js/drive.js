// How each player car drives. Pure numbers: no graphics, no page, so it can be tested on its own.
// Units are metres, seconds and radians. Right is positive for lat, yaw, steer and turn rate.
import { CLASSIC_DRIVE } from './classics.js';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));

// Tyres hold nearly twice as much as real ones, so lane changes feel quick at cruising speed (ADR-007).
const HOLD = 16;
// How eagerly steering help follows the heading, the turn rate and the push. Tuned together: see docs/DECISIONS.md, ADR-008.
const AIM = 3.04,
  CHASE = 0.197,
  CATCH = -0.166,
  SMOOTH = 20.4,
  TURN = 1.32;
// What a car's `answer` does to its aim, and what the driven wheels do to its line under full throttle.
const EAGER = 0.6,
  PUSH = 1,
  TUCK = 0.3;
const LOCK = 0.6;
/** Reverse gear: how fast it goes, how hard it pulls, and how long the brake is held at a standstill before it engages. */
export const REVERSE = { top: 12, pull: 4.4, wait: 0.45 };
// The push of NOS, m/s². It comes from the bottle, so a slow car gains as much as a fast one.
const NOS = 9;

/**
 * What a player may change, with its range. `power` is watts per kilogram.
 * `balance` is the share of tyre grip at the front: low runs wide, high swings the tail out.
 */
export const SETUP = {
  power: { name: 'Engine power', low: 'Gentle', high: 'Strong', min: 20, max: 300, step: 2 },
  top: { name: 'Top speed', low: 'Slow', high: 'Fast', min: 25, max: 80, step: 1 },
  brakes: { name: 'Brakes', low: 'Soft', high: 'Sharp', min: 5, max: 14, step: 0.25 },
  grip: { name: 'Tyre grip', low: 'Slides', high: 'Sticks', min: 0.6, max: 1.4, step: 0.02 },
  steering: { name: 'Steering speed', low: 'Relaxed', high: 'Quick', min: 0.4, max: 2, step: 0.05 },
  balance: { name: 'Balance', low: 'Runs wide', high: 'Tail happy', min: 0.42, max: 0.58, step: 0.005 },
  springs: { name: 'Suspension', low: 'Floaty', high: 'Firm', min: 0.4, max: 2, step: 0.05 },
  coast: { name: 'Engine braking', low: 'Rolls on', high: 'Slows down', min: 0, max: 2, step: 0.05 },
};

/**
 * Each car's own values. `base` is the wheelbase, `front` the share of weight on the front wheels,
 * `tall` the height of its weight above the road: a tall car dips and leans more.
 * `answer` is how eagerly it follows the wheel, `swing` how much weight sits out at its ends and has to be turned,
 * `rock` how quickly its body stops moving, `bite` how stiff its tyres are.
 */
export const DRIVE = {
  sedan: {
    drive: 'Rear',
    base: 2.61,
    front: 0.55,
    tall: 0.55,
    answer: 1,
    swing: 1.05,
    rock: 0.9,
    bite: 1,
    gears: 4,
    power: 72,
    top: 48,
    brakes: 9.2,
    grip: 1,
    steering: 1,
    balance: 0.492,
    springs: 0.8,
    coast: 0.7,
  },
  wagon: {
    drive: 'Rear',
    base: 2.61,
    front: 0.52,
    tall: 0.6,
    answer: 0.82,
    swing: 1.25,
    rock: 0.8,
    bite: 0.95,
    gears: 4,
    power: 64,
    top: 46,
    brakes: 8.8,
    grip: 0.97,
    steering: 0.92,
    balance: 0.488,
    springs: 0.72,
    coast: 0.75,
  },
  muscle: {
    drive: 'Rear',
    base: 2.68,
    front: 0.56,
    tall: 0.52,
    answer: 0.92,
    swing: 1.2,
    rock: 1,
    bite: 1,
    gears: 4,
    power: 150,
    top: 60,
    brakes: 8.6,
    grip: 0.96,
    steering: 0.95,
    balance: 0.505,
    springs: 0.95,
    coast: 0.95,
  },
  touring: {
    drive: 'Front',
    base: 2.61,
    front: 0.6,
    tall: 0.47,
    answer: 1.5,
    swing: 0.92,
    rock: 1.15,
    bite: 1.25,
    gears: 5,
    power: 100,
    top: 55,
    brakes: 10.2,
    grip: 1.08,
    steering: 1.2,
    balance: 0.494,
    springs: 1.2,
    coast: 0.8,
  },
  compact: {
    drive: 'Front',
    base: 2.48,
    front: 0.62,
    tall: 0.55,
    answer: 1.1,
    swing: 0.98,
    rock: 1.05,
    bite: 1.1,
    gears: 5,
    power: 64,
    top: 44,
    brakes: 9.6,
    grip: 1.02,
    steering: 1.25,
    balance: 0.486,
    springs: 1,
    coast: 0.8,
  },
  cab: {
    drive: 'Rear',
    base: 3,
    front: 0.54,
    tall: 0.72,
    answer: 0.64,
    swing: 1.05,
    rock: 0.52,
    bite: 1.1,
    gears: 3,
    power: 52,
    top: 41,
    brakes: 7.8,
    grip: 0.9,
    steering: 0.75,
    balance: 0.486,
    springs: 0.55,
    coast: 0.6,
  },
  hauler: {
    drive: 'Rear',
    base: 3.55,
    front: 0.48,
    tall: 1.05,
    answer: 0.5,
    swing: 1.5,
    rock: 0.55,
    bite: 0.85,
    gears: 5,
    power: 36,
    top: 35,
    brakes: 6.6,
    grip: 0.84,
    steering: 0.62,
    balance: 0.47,
    springs: 0.65,
    coast: 1.1,
  },
  concept: {
    drive: 'All',
    base: 2.96,
    front: 0.47,
    tall: 0.38,
    answer: 2.6,
    swing: 0.72,
    rock: 1.3,
    bite: 1.7,
    gears: 1,
    power: 235,
    top: 72,
    brakes: 12,
    grip: 1.2,
    steering: 1.4,
    balance: 0.5,
    springs: 1.6,
    coast: 1,
  },
  bantam: {
    drive: 'Front',
    base: 2.16,
    front: 0.62,
    tall: 0.5,
    answer: 1.6,
    swing: 0.8,
    rock: 1.3,
    bite: 1.35,
    gears: 4,
    power: 54,
    top: 42,
    brakes: 9.4,
    grip: 1.05,
    steering: 1.38,
    balance: 0.488,
    springs: 1.3,
    coast: 0.85,
  },
  rally: {
    drive: 'All',
    base: 2.51,
    front: 0.57,
    tall: 0.5,
    answer: 1.9,
    swing: 1.0,
    rock: 1.1,
    bite: 1.4,
    gears: 5,
    power: 128,
    top: 57,
    brakes: 10.8,
    grip: 1.14,
    steering: 1.28,
    balance: 0.498,
    springs: 1.1,
    coast: 0.9,
  },
  drover: {
    drive: 'Rear',
    base: 3.09,
    front: 0.58,
    tall: 0.86,
    answer: 0.72,
    swing: 1.4,
    rock: 0.68,
    bite: 0.9,
    gears: 4,
    power: 78,
    top: 43,
    brakes: 7.8,
    grip: 0.92,
    steering: 0.8,
    balance: 0.482,
    springs: 0.7,
    coast: 0.95,
  },
  trail: {
    drive: 'All',
    base: 3.17,
    front: 0.52,
    tall: 0.95,
    answer: 0.66,
    swing: 1.2,
    rock: 0.6,
    bite: 1.05,
    gears: 5,
    power: 66,
    top: 40,
    brakes: 7.9,
    grip: 0.98,
    steering: 0.78,
    balance: 0.48,
    springs: 0.6,
    coast: 1,
  },
  van: {
    drive: 'Front',
    base: 3.33,
    front: 0.59,
    tall: 1.02,
    answer: 0.74,
    swing: 1,
    rock: 0.62,
    bite: 1,
    gears: 5,
    power: 44,
    top: 41,
    brakes: 7.9,
    grip: 0.93,
    steering: 0.82,
    balance: 0.478,
    springs: 0.78,
    coast: 0.9,
  },
  rod: {
    drive: 'Rear',
    base: 2.95,
    front: 0.48,
    tall: 0.5,
    answer: 1.05,
    swing: 1.45,
    rock: 1.25,
    bite: 1.05,
    gears: 3,
    power: 165,
    top: 55,
    brakes: 8,
    grip: 0.94,
    steering: 1.02,
    balance: 0.508,
    springs: 1.15,
    coast: 1.05,
  },
  medic: {
    drive: 'Rear',
    base: 3.35,
    front: 0.52,
    tall: 0.98,
    answer: 0.82,
    swing: 1.1,
    rock: 0.66,
    bite: 1.15,
    gears: 4,
    power: 92,
    top: 48,
    brakes: 8.8,
    grip: 0.95,
    steering: 0.86,
    balance: 0.482,
    springs: 0.85,
    coast: 0.8,
  },
  patrol: {
    drive: 'Rear',
    base: 2.58,
    front: 0.55,
    tall: 0.64,
    answer: 1.3,
    swing: 0.98,
    rock: 1,
    bite: 1.25,
    gears: 4,
    power: 118,
    top: 58,
    brakes: 10,
    grip: 1.05,
    steering: 1.12,
    balance: 0.496,
    springs: 0.85,
    coast: 0.8,
  },
  astral: {
    drive: 'Rear',
    base: 2.71,
    front: 0.42,
    tall: 0.4,
    answer: 2.2,
    swing: 0.88,
    rock: 1.4,
    bite: 1.5,
    gears: 6,
    power: 255,
    top: 78,
    brakes: 12.4,
    grip: 1.18,
    steering: 1.32,
    balance: 0.503,
    springs: 1.45,
    coast: 1,
  },
  ...CLASSIC_DRIVE,
};
const KEYS = Object.keys(SETUP);
const isTable = v => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

/** Keeps only known cars, known values and real numbers from saved data. */
export function cleanSetup(saved) {
  const out = {};
  if (!isTable(saved)) return out;
  for (const car of Object.keys(DRIVE)) {
    if (!isTable(saved[car])) continue;
    const good = KEYS.filter(k => Number.isFinite(saved[car][k])).map(k => [k, saved[car][k]]);
    if (good.length) out[car] = Object.fromEntries(good);
  }
  return out;
}

/** The car's own values, with the player's changes on top, kept inside their ranges. */
export function setupFor(car, saved = {}) {
  const own = DRIVE[car] || DRIVE.sedan;
  const mine = saved?.[car] || {};
  const setup = {};
  for (const k of KEYS) setup[k] = clamp(Number.isFinite(mine[k]) ? mine[k] : own[k], SETUP[k].min, SETUP[k].max);
  return setup;
}

export function newDrive(car = 'sedan', v = 0) {
  return {
    car,
    s: 0,
    lat: 0,
    v,
    vy: 0,
    yaw: 0,
    rate: 0,
    steer: 0,
    wheel: 0,
    thr: 0,
    brk: 0,
    ax: 0,
    ay: 0,
    slip: 0,
    gear: 1,
    rpm: 0.15,
    shift: 0,
    held: v,
    stopped: false,
    still: 0,
    treadF: v,
    treadR: v,
    slideF: 0,
    slideR: 0,
    turning: 0,
    rush: 0,
    blown: 0,
    load: 0,
    pitch: 0,
    pitching: 0,
    roll: 0,
    rolling: 0,
    heave: 0,
    heaving: 0,
  };
}

/** The heading the driver asks for at full steering. It narrows with speed, so a tap stays gentle on the motorway. */
const yawAt = v => clamp(0.52 - 0.0088 * Math.abs(v), 0.1, 0.52);

// Rear tyres are a little stiffer than the front, so a car settles instead of spinning.
const tyre = (angle, hold, stiff) => hold * Math.tanh((angle * stiff * 9.8) / Math.max(hold, 0.1));

/**
 * One step.
 * input: thr, brk 0..1, steer -1..1, hand; optionally `aim`, a heading in radians for lane assist and the self-driver.
 * `boost` is NOS, 0..1.
 * assists: steerHelp and curveHelp 0..1; `catch` 0..1 keeps a slide inside `tail` radians; `loose` 0..0.6 frees the rear tyres under power.
 * world: grip 0..1, curve (1/m), slope (rise per metre), cruise (hold speed when the throttle is released), side (m/s the wind carries the car to the right).
 */
export function stepDrive(d, input, world, setup, assists, dt) {
  const car = DRIVE[d.car] || DRIVE.sedan;
  const grip = world.grip * setup.grip;
  // Steering help smooths the turn itself. Without it, the hands on the wheel must do that.
  const eased = clamp(assists.steerHelp ?? 1);
  d.steer = ease(
    d.steer,
    input.steer,
    (Math.abs(input.steer) < Math.abs(d.steer) || input.steer * d.steer < 0 ? lerp(20, 12.2, eased) : lerp(15, 60, eased)) * setup.steering,
    dt,
  );
  d.thr = ease(d.thr, input.thr, input.thr > d.thr ? 14 : 18, dt);
  d.brk = ease(d.brk, input.brk, 20, dt);
  // NOS lifts the top speed at once; afterwards the extra speed bleeds away slowly.
  const boost = clamp(input.boost ?? 0);
  d.rush = ease(d.rush || 0, boost, boost > d.rush ? 8 : 0.4, dt);
  if (d.rush < 0.001) d.rush = 0;
  if (d.rush) setup = { ...setup, top: setup.top * (1 + 0.36 * d.rush) };
  const before = d.v;
  pull(d, input, world, setup, car, grip, dt);
  turn(d, input, world, setup, assists, car, grip, dt);
  treads(d, input, setup, car, grip, dt);
  d.s += (d.v * Math.cos(d.yaw) - d.vy * Math.sin(d.yaw)) * dt;
  d.blown = ease(d.blown || 0, world.side || 0, 3, dt);
  d.lat += (d.v * Math.sin(d.yaw) + d.vy * Math.cos(d.yaw) + d.blown) * dt;
  d.ax = (d.v - before) / dt;
  gearbox(d, setup, car.gears, dt);
  body(d, world, setup, car, dt);
}

function pull(d, input, world, setup, car, grip, dt) {
  const { thr, brk, hand } = input;
  const speed = Math.abs(d.v);
  let a = 0;
  if (d.thr > 0.01 && d.v > -0.3) {
    // Power gives less push the faster you go; the tyres limit it when slow. Air drag sets the top speed.
    const traction = HOLD * grip * (car.drive === 'All' ? 0.8 : car.drive === 'Front' ? 0.5 : 0.56);
    const push = Math.min(setup.power / Math.max(speed, 6), traction) * (d.shift > 0 ? 0.55 : 1);
    a += d.thr * push * (1 - (Math.max(d.v, 0) / setup.top) ** 3);
  }
  if (input.boost > 0 && d.v > -0.3) a += input.boost * NOS * clamp(grip * 1.3) * (1 - (Math.max(d.v, 0) / setup.top) ** 3);
  if (d.v > setup.top) a -= (d.v - setup.top) * 0.8;
  const slowing = brk > 0.02 || hand;
  // Braking to a stop keeps the car stopped. Pressing the pedal again puts it in reverse; so does holding it for a moment, where `goBack` allows that.
  d.still = input.goBack && d.stopped && brk > 0.4 && thr < 0.1 && !hand ? (d.still || 0) + dt : 0;
  if (brk < 0.1 || d.still > REVERSE.wait) d.stopped = false;
  const reversing = brk > 0.4 && thr < 0.1 && !hand && !d.stopped;
  if (d.brk > 0.01 && d.v > 0) a -= Math.min(setup.brakes, HOLD * 0.75 * setup.grip) * world.grip * d.brk;
  else if (reversing && d.v <= 0.05) a -= REVERSE.pull * Math.min(1, 0.45 + grip * 0.6) * Math.max(0, 1 + d.v / REVERSE.top) ** 0.7;
  if (hand) a -= 5.5 * world.grip * Math.sign(d.v);
  if (d.v < 0 && !reversing && !hand) a += thr > 0.02 ? 7 : 3;
  if (thr > 0.02 || slowing) d.held = Math.max(0, d.v);
  else if (d.v > 0) a += world.cruise && d.v > 5 ? clamp((d.held - d.v) * 0.9, -0.8, 0.9) : -(0.25 + d.v * 0.012) * (0.4 + setup.coast);
  a -= (world.slope || 0) * 1.6;
  if (d.stopped && !d.v && thr < 0.02) a = 0;
  const was = d.v;
  d.v += a * dt;
  // Coming to rest means staying there: only the throttle or a firm brake sets the car moving again.
  const crossed = was * d.v < 0 || Math.abs(was) < 0.01;
  if (crossed && thr < 0.02 && (!reversing || was > 0)) {
    d.v = 0;
    if (was > 0 && brk > 0.1) d.stopped = true;
  }
  d.v = clamp(d.v, -REVERSE.top, 100);
}

function turn(d, input, world, setup, assists, car, grip, dt) {
  const v = d.v;
  const speed = Math.abs(v);
  const { base, front } = car;
  const a = base * (1 - front);
  const b = base * front;
  const hold = HOLD * grip;
  const help = clamp(assists.steerHelp ?? 1),
    grab = clamp(assists.catch ?? 0);
  const most = Math.min(LOCK, Math.atan((base * hold * 0.95) / Math.max(speed, 1) ** 2) + 0.03 + 0.07 * setup.steering);

  // Braking puts weight on the front tyres and throttle on the rear ones; a loaded tyre pushes harder.
  const moved = (d.load * car.tall) / (base * 9.8);
  const felt = 0.62 * (1 - help * 0.6);
  const loadF = clamp(1 - (moved / front) * felt, 0.6, 1.4);
  const loadR = clamp(1 + (moved / (1 - front)) * felt, 0.6, 1.4);

  // Without help the steering is the wheel angle. With help it is a heading, and the car finds the wheel angle.
  let wheel = d.steer * most;
  if (v > 1) {
    const guided = Number.isFinite(input.aim) && Math.abs(input.steer) < 0.04;
    const aim = guided ? input.aim : d.steer * yawAt(v) * clamp(0.5 + 0.5 * setup.steering * setup.grip, 0.5, 1.4);
    // `answer` belongs to the steering help; with less of it the car's weight and tyres speak for themselves.
    const answer = lerp(1, car.answer, help);
    const quick = Math.sqrt(setup.steering),
      u = Math.max(speed, 3);
    // How fast to turn, from how far the car still points away from the heading asked for.
    // Hard throttle pushes a front-drive car wide and tucks a rear-drive one in a little.
    const pull = clamp((d.thr * setup.power) / Math.max(speed, 6) / (hold * 0.5));
    const limit = ((hold * TURN) / Math.max(speed, 6)) * (car.drive === 'Front' ? 1 - PUSH * Math.min(pull, 0.42) : car.drive === 'Rear' ? 1 + TUCK * pull : 1);
    const rate = limit * Math.tanh(((aim - d.yaw) * AIM * quick * answer ** EAGER) / limit);
    // The wheel angle that holds this turn rate, plus a push to get there, minus what the car is already doing sideways.
    const push = clamp((v * rate) / hold, -0.93, 0.93);
    const holdsTurn = Math.atan((base * rate) / speed) + (((Math.atanh(push) * hold) / 9.8) * (1 / 18 - 1 / 24)) / car.bite;
    const steered = clamp(holdsTurn + (rate - d.rate) * CHASE * quick * Math.min(1, 16 / speed) + (d.vy / u) * CATCH, -most, most);
    d.turning = ease(d.turning, steered, SMOOTH * quick * answer, dt);
    wheel = lerp(wheel, d.turning, guided ? 1 : help);
    // Catching: let go, turn against the slide, or point further than you asked, and the hands of a good driver take over.
    if (!guided && grab) wheel = lerp(wheel, d.turning, grab * handsOn(d, aim));
  } else d.turning = d.wheel;
  d.wheel = ease(d.wheel, wheel, 38 * setup.steering, dt);

  // Balance moves grip between the axles. Hard throttle or the handbrake takes some from the rear.
  const spin = car.drive === 'Front' ? 0 : clamp((d.thr * Math.min(setup.power / Math.max(speed, 6), hold)) / hold, 0, 0.9) * (1 - help * 0.75);
  const holdFront = hold * 2 * setup.balance;
  const holdRear =
    hold *
    2 *
    (1 - setup.balance) *
    Math.sqrt(1 - spin * spin * 0.6) *
    (input.hand && speed > 8 ? 0.5 : 1) *
    (1 - clamp(assists.loose ?? 0, 0, 0.6) * Math.abs(d.steer) * d.thr);

  if (speed < 0.05) {
    d.vy = 0;
    d.rate = 0;
    d.ay = 0;
  } else {
    const steps = speed < 12 ? 4 : 2;
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      const u = Math.max(speed, 3);
      const pushF = tyre(d.wheel * Math.sign(v) - Math.atan((d.vy + a * d.rate) / u), holdFront, 18 * car.bite) * loadF;
      const pushR = tyre(-Math.atan((d.vy - b * d.rate) / u), holdRear, 24 * car.bite) * loadR;
      d.ay = pushF * front + pushR * (1 - front);
      d.vy += (d.ay - v * d.rate) * h;
      d.rate += ((a * front * pushF - b * (1 - front) * pushR) / (a * b * 1.15 * car.swing)) * h;
      d.slip = (Math.abs(d.vy - b * d.rate) / u) * 57;
    }
    // Rolling slowly, a car simply follows its front wheels.
    const rolling = clamp((7 - speed) / 4);
    const follow = (v * Math.tan(d.wheel)) / base;
    d.rate = lerp(d.rate, follow, rolling);
    d.vy = lerp(d.vy, follow * b, rolling);
    // A tyre that only rolls, or backs up, is turning and not sliding.
    d.slip *= v > 0 ? 1 - rolling : 0;
    d.ay = lerp(d.ay, v * d.rate, rolling);
    // Help also catches a slide.
    d.vy *= Math.exp(-dt * 3 * help);
    if (grab && v > 5) holdSlide(d, assists.tail ?? 0.2, grab, input.hand, dt);
    d.rate = clamp(d.rate, -2.2, 2.2);
  }
  // The road turning under the car. Curve help follows it for you.
  d.yaw += (d.rate - (world.curve || 0) * v * (1 - clamp(assists.curveHelp ?? 1))) * dt;
  if (Math.abs(d.yaw) > 0.9) {
    d.yaw = 0.9 * Math.sign(d.yaw);
    d.rate *= 0.5;
  }
}

/** How much a caught car steers itself, 0..1. Steering into a turn it has not finished is the driver's own. */
function handsOn(d, aim) {
  const past = d.yaw * d.steer > 0 ? clamp((Math.abs(d.yaw) - Math.abs(aim) * 0.7) / 0.12) : 0;
  return Math.max(clamp(1 - Math.abs(d.steer) * 1.6), past);
}

/** Lets the tail out as far as `tail` radians while the driver asks for it, and gathers it in again afterwards. */
function holdSlide(d, tail, grab, hand, dt) {
  // On the expressway a car that already points far off the road does not turn any further.
  const past = Math.abs(d.yaw) - yawAt(d.v) - tail * 0.5;
  if (past > 0 && d.rate * d.yaw > 0) d.rate *= Math.exp(-grab * dt * 60 * past);
  const u = Math.max(d.v, 3),
    out = Math.atan2(d.vy, u),
    size = Math.abs(out);
  const asked = clamp(Math.abs(d.steer) * (0.45 + d.thr)) * (hand ? 1 : 0.85);
  const over = size - lerp(0.04, tail, asked);
  if (over <= 0) return;
  const k = 1 - Math.exp(-grab * dt * (3 + 26 * over));
  d.vy -= ((d.vy * over) / size) * k;
  // Only a turn that opens the slide further is held back. Turning out of it is left alone.
  const opening = d.rate - d.ay / u;
  if (opening * out < 0) d.rate -= opening * k;
}

/** How fast each axle's tyres turn, in metres of tread a second. Rolling, it is the car's own speed. */
function treads(d, input, setup, car, grip, dt) {
  const speed = Math.abs(d.v),
    v = d.v;
  const share = car.drive === 'All' ? 0.8 : car.drive === 'Front' ? 0.5 : 0.56;
  // More engine than the tyres can hold spins them. The all-wheel-drive car keeps itself in check.
  const over = d.v > -0.3 && !input.hand ? clamp(setup.power / Math.max(speed, 6) / (HOLD * grip * share) - 1.25, 0, 2) * d.thr : 0;
  const spin = over * (car.drive === 'All' ? 1 : 4.5);
  // Stronger brakes than the tyres can hold stop them turning. The front ones carry more weight and hold longer.
  const drag = held => {
    const asked = (d.brk * setup.brakes) / (HOLD * held * Math.max(grip, 0.05)),
      k = clamp((asked - 1) / 0.6);
    return 1 - 0.05 * Math.min(asked, 1) - 0.85 * k * k * (3 - 2 * k);
  };
  const stop = v > 0 ? 1 : 0;
  const front = (stop ? v * drag(0.66) : v) + (car.drive === 'Rear' ? 0 : spin);
  const rear = input.hand ? 0 : (stop ? v * drag(0.6) : v) + (car.drive === 'Front' ? 0 : spin);
  const near = (now, to) => (Math.abs(to - now) < 0.02 ? to : ease(now, to, 18, dt));
  d.slideF = near(d.slideF, front - v);
  d.slideR = near(d.slideR, rear - v);
  d.treadF = v + d.slideF;
  d.treadR = v + d.slideR;
  if (v >= 0) {
    d.treadF = Math.max(0, d.treadF);
    d.treadR = Math.max(0, d.treadR);
  }
}

/** The body on its springs: it dips, squats, leans and settles. Nose up, right-turn lean and up are positive. */
function body(d, world, setup, car, dt) {
  const soft = 1 / (0.45 + 0.75 * setup.springs);
  const w = 5.2 + 4 * setup.springs,
    slow = 2 * w * (0.42 + 0.1 * setup.springs) * car.rock;
  const limit = (x, most) => most * Math.tanh(x / most);
  d.load = ease(d.load, clamp(d.ax, -14, 14), 16, dt);
  const speed = Math.abs(d.v);
  const pitch = limit(d.load * 0.0074 * car.tall * soft, 0.06);
  const roll = limit((d.ay - (d.blown || 0) * 2.4 + (world.curve || 0) * d.v * speed * 0.5) * 0.0115 * car.tall * soft, 0.1);
  // The road is never perfectly flat. The springs take the sharpness out of it.
  const bump = (Math.sin(d.s * 0.43) * 0.6 + Math.sin(d.s * 1.13 + 2) * 0.4) * 0.007 * clamp(speed / 16) * soft;
  d.pitching += ((pitch - d.pitch) * w * w - d.pitching * slow) * dt;
  d.pitch += d.pitching * dt;
  d.rolling += ((roll - d.roll) * w * w - d.rolling * slow) * dt;
  d.roll += d.rolling * dt;
  d.heaving += ((bump - d.heave) * w * w - d.heaving * slow) * dt;
  d.heave += d.heaving * dt;
}

function gearbox(d, setup, gears, dt) {
  const speed = Math.abs(d.v);
  d.shift = Math.max(0, d.shift - dt);
  if (gears === 1) {
    d.gear = 1;
    d.rpm = ease(d.rpm, clamp(0.1 + (speed / setup.top) * 0.9), 10, dt);
    return;
  }
  const topOf = g => setup.top * 1.04 * (g / gears) ** 1.25;
  if (d.gear < gears && speed > topOf(d.gear) * (0.62 + 0.34 * d.thr)) {
    d.gear++;
    d.shift = 0.16;
  } else if (d.gear > 1 && speed < topOf(d.gear - 1) * (0.42 + 0.34 * d.thr)) {
    d.gear--;
    d.shift = 0.1;
  }
  const want = speed < 1 ? 0.13 + d.thr * 0.35 : clamp(0.18 + (0.8 * speed) / topOf(d.gear), 0.15, 1);
  d.rpm = ease(d.rpm, want * (d.shift > 0 ? 0.85 : 1), 11, dt);
}

/** How far a modelled wheel must be turned about the vertical axis so its axle points straight across the car. */
export function axleTurn(points) {
  let xx = 0,
    zz = 0,
    xz = 0,
    mx = 0,
    mz = 0;
  const n = points.length / 3;
  for (let i = 0; i < points.length; i += 3) {
    mx += points[i] / n;
    mz += points[i + 2] / n;
  }
  for (let i = 0; i < points.length; i += 3) {
    const x = points[i] - mx,
      z = points[i + 2] - mz;
    xx += x * x;
    zz += z * z;
    xz += x * z;
  }
  // From above a wheel is a thin bar. The axle is the direction in which it is thinnest.
  return -0.5 * Math.atan2(2 * xz, zz - xx);
}

/** Drawn turn of a wheel in one frame. Capped, because past half a spoke gap a wheel looks as if it turns backwards. */
export function wheelTurn(v, radius, dt) {
  const turned = (v * dt) / radius;
  const most = (Math.PI / 8) * 0.9;
  return Math.abs(turned) <= most ? turned : most * Math.sign(turned);
}

/** The middle of the nearest lane with room for the car. When all are full, the nearest one, and which cars have to make way. */
export function clearSpot(lat, s, length, lanes, cars, v = 0) {
  const near = [...lanes].sort((a, b) => Math.abs(a - lat) - Math.abs(b - lat));
  // A faster car coming from behind needs room to slow down.
  const room = c => length + 7 + (c.s < s ? Math.max(0, (c.v || 0) - v) ** 2 / 9 : 0);
  const inWay = x => cars.filter(c => Math.abs(c.x - x) < 2.6 && Math.abs(c.s - s) < room(c));
  const free = near.find(x => !inWay(x).length);
  return free === undefined ? { lat: near[0], move: inWay(near[0]) } : { lat: free, move: [] };
}
