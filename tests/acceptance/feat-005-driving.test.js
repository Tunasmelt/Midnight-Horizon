// FEAT-005. Drives the pure model in js/drive.js at 120 steps a second, as the game does.
import { describe, it, expect } from 'vitest';
import { DRIVE, SETUP, setupFor, cleanSetup, newDrive, stepDrive, axleTurn, wheelTurn } from '../../js/drive.js';

const DT = 1 / 120, KMH = 1 / 3.6, LANE = 3.5, DRY = 1, SNOW = 0.68;
const HELP = { steerHelp: 1, curveHelp: 1 };
const CARS = ['sedan', 'wagon', 'muscle', 'touring', 'compact', 'cab', 'hauler', 'concept'];
const idle = { thr: 0, brk: 0, steer: 0, hand: false };

function drive(car, kmh, input, seconds, { grip = DRY, setup = setupFor(car), assists = HELP, stop } = {}) {
  const d = newDrive(car, kmh * KMH);
  let t = 0;
  for (; t < seconds; t += DT) {
    stepDrive(d, { ...idle, ...(typeof input === 'function' ? input(t, d) : input) }, { grip, curve: 0, slope: 0 }, setup, assists, DT);
    if (stop && stop(d)) break;
  }
  return { d, t };
}
const sprint = (car, o) => drive(car, 0, { thr: 1 }, 60, { ...o, stop: d => d.v >= 80 * KMH }).t;
const stopping = (car, o) => drive(car, 100, { brk: 1 }, 30, { ...o, stop: d => d.v <= 0.1 }).d.s;
const laneChange = (car, o) => drive(car, 100, { steer: 1 }, 10, { ...o, stop: d => d.lat >= LANE }).t;
const turnIn = (car, o) => drive(car, 100, { steer: 1 }, 5, { ...o, stop: d => d.yaw >= 0.05 }).t;

describe('REQ-015 wheels', () => {
  it('REQ-015.a straightens a wheel modelled turned by up to 25 degrees', () => {
    for (const deg of [-25, -13, 0, 13, 25]) {
      const a = deg * Math.PI / 180, points = [];
      for (let i = 0; i < 48; i++) for (const x of [-0.09, 0.09]) {
        const q = i / 48 * Math.PI * 2, y = 0.29 * Math.cos(q), z = 0.29 * Math.sin(q);
        points.push(x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a));
      }
      const left = a + axleTurn(points);
      expect(Math.abs(left), `${deg} degrees`).toBeLessThan(0.5 * Math.PI / 180);
    }
  });
  it('REQ-015.b never appears to turn backwards up to 250 km/h', () => {
    for (const fps of [30, 60, 144]) for (let kmh = 5; kmh <= 250; kmh += 5) for (const spokes of [4, 5, 6, 8]) {
      const turn = wheelTurn(kmh * KMH, 0.29, 1 / fps);
      expect(turn).toBeGreaterThan(0);
      expect(turn, `${kmh} km/h at ${fps} fps, ${spokes} spokes`).toBeLessThan(Math.PI / spokes);
    }
  });
});

describe('REQ-016 response', () => {
  it('REQ-016.a crosses one lane within 0.9 s at 100 km/h', () => { expect(laneChange('sedan')).toBeLessThan(0.9); });
  it('REQ-016.b straightens within 0.9 s of letting go', () => {
    const { d } = drive('sedan', 100, t => ({ steer: t < 0.6 ? 1 : 0 }), 1.5);
    expect(d.lat).toBeGreaterThan(0.5);
    expect(Math.abs(d.yaw)).toBeLessThan(0.01);
  });
  it('REQ-016.c gives 90 percent of the pull within 0.25 s', () => {
    const early = drive('sedan', 50, { thr: 1 }, 0.25).d.ax, full = drive('sedan', 50, { thr: 1 }, 0.6).d.ax;
    expect(full).toBeGreaterThan(1);
    expect(early).toBeGreaterThanOrEqual(0.9 * full);
  });
});

describe('REQ-017 each car', () => {
  it('REQ-017.a orders the cars by pull', () => {
    const [concept, muscle, sedan, truck] = ['concept', 'muscle', 'sedan', 'hauler'].map(c => sprint(c));
    expect(concept).toBeLessThan(muscle);
    expect(muscle).toBeLessThan(sedan);
    expect(sedan).toBeLessThan(truck);
    expect(truck).toBeLessThan(60);
  });
  it('REQ-017.b makes the truck slower to stop and to change lane than the touring car', () => {
    expect(stopping('hauler')).toBeGreaterThan(stopping('touring'));
    expect(laneChange('hauler')).toBeGreaterThan(laneChange('touring'));
    expect(laneChange('hauler')).toBeLessThan(10);
  });
  it('REQ-017.c needs at least 30 percent more road on snow', () => {
    for (const c of CARS) expect(stopping(c, { grip: SNOW }), c).toBeGreaterThanOrEqual(1.3 * stopping(c));
  });
});

describe('REQ-018 setups', () => {
  const lowHigh = key => [SETUP[key].min, SETUP[key].max].map(v => ({ ...setupFor('sedan'), [key]: v }));
  it('REQ-018.a changes the drive in the direction the value says', () => {
    let [lo, hi] = lowHigh('power');
    expect(sprint('sedan', { setup: hi })).toBeLessThan(sprint('sedan', { setup: lo }));
    [lo, hi] = lowHigh('brakes');
    expect(stopping('sedan', { setup: hi })).toBeLessThan(stopping('sedan', { setup: lo }));
    [lo, hi] = lowHigh('grip');
    expect(laneChange('sedan', { setup: hi })).toBeLessThan(laneChange('sedan', { setup: lo }));
    [lo, hi] = lowHigh('steering');
    expect(turnIn('sedan', { setup: hi })).toBeLessThan(turnIn('sedan', { setup: lo }));
  });
  it('REQ-018.b keeps a change to one car, and reset brings back its own values', () => {
    const saved = { sedan: { power: SETUP.power.max } };
    expect(setupFor('sedan', saved).power).toBe(SETUP.power.max);
    expect(setupFor('wagon', saved)).toEqual(setupFor('wagon'));
    delete saved.sedan;
    expect(setupFor('sedan', saved)).toEqual(setupFor('sedan'));
    expect(setupFor('sedan').power).toBe(DRIVE.sedan.power);
  });
  it('REQ-018.c brings saved values back inside their range', () => {
    const s = setupFor('sedan', { sedan: { power: 1e9, grip: -5 } });
    expect(s.power).toBe(SETUP.power.max);
    expect(s.grip).toBe(SETUP.grip.min);
  });
});

describe('edge cases', () => {
  it('EC-1 stays finite and under 400 km/h for ten minutes at extreme setups', () => {
    for (const end of ['min', 'max']) {
      const setup = Object.fromEntries(Object.entries(SETUP).map(([k, v]) => [k, v[end]]));
      expect(Object.keys(setup).length).toBeGreaterThan(5);
      const d = newDrive('concept', 0);
      let seed = 7, inp = idle;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 600 * 120; i++) {
        if (i % 30 === 0) inp = { thr: rnd() < 0.7 ? 1 : 0, brk: rnd() < 0.2 ? 1 : 0, steer: rnd() * 2 - 1, hand: rnd() < 0.1 };
        stepDrive(d, inp, { grip: 0.55 + rnd() * 0.45, curve: 0.0005, slope: 0.02 }, setup, { steerHelp: 0, curveHelp: 0 }, DT);
        if (![d.v, d.s, d.lat, d.yaw, d.ax, d.rpm].every(Number.isFinite) || Math.abs(d.v) * 3.6 > 400) throw new Error(`broke at ${(i / 120).toFixed(1)} s: ${JSON.stringify(d)}`);
      }
    }
  });
  it('EC-2 ignores a damaged setup', () => {
    for (const bad of [null, 'x', [], { sedan: 'fast' }, { sedan: { power: 'lots', nonsense: 3, brakes: NaN } }])
      expect(setupFor('sedan', cleanSetup(bad))).toEqual(setupFor('sedan'));
    expect(setupFor('sedan').power).toBeGreaterThan(0);
  });
  it('EC-3 moves the back of the car right when reversing with right steering', () => {
    const { d } = drive('sedan', 0, { brk: 1, steer: 1 }, 3);
    expect(d.v).toBeLessThan(-1);
    expect(d.lat).toBeGreaterThan(0.1);
  });
});
