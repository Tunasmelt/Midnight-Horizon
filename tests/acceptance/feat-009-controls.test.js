// FEAT-009. Layouts, driving presets, being put back on the road, the saved drive and touch steering.
import { describe, it, expect } from 'vitest';
import { ACTIONS, LAYOUTS, layoutOf, bindKey, loadDrive, dragSteer } from '../../js/controls.js';
import { PRESETS, cleanPreset, presetSetup } from '../../js/presets.js';
import { DRIVE, setupFor, newDrive, stepDrive, clearSpot } from '../../js/drive.js';

const DT = 1 / 120, V = 100 / 3.6, road = { grip: 1, curve: 0, slope: 0 };
const ids = Object.keys(PRESETS);
function swerve(car, id, hold, seconds) {
  const d = newDrive(car, V), setup = presetSetup(setupFor(car), id), help = PRESETS[id].assists, out = [];
  for (let i = 0; i < seconds * 120; i++) { stepDrive(d, { thr: 0.3, brk: 0, steer: i * DT < hold ? 1 : 0, hand: false }, road, setup, help, DT); out.push({ ...d }); }
  return out;
}

describe('REQ-030 layouts', () => {
  it('REQ-030.a gives every action its own key', () => {
    expect(Object.keys(LAYOUTS).length).toBeGreaterThanOrEqual(3);
    for (const [id, { name, keys }] of Object.entries(LAYOUTS)) {
      expect(name.length, id).toBeGreaterThan(2);
      expect(Object.keys(keys).sort(), id).toEqual(Object.keys(ACTIONS).sort());
      expect(new Set(Object.values(keys)).size, id).toBe(Object.keys(ACTIONS).length);
      expect(Object.values(keys).every(k => typeof k === 'string' && k), id).toBe(true);
    }
  });
  it('REQ-030.b knows which one is in use', () => {
    for (const [id, { keys }] of Object.entries(LAYOUTS)) expect(layoutOf({ ...keys })).toBe(id);
    expect(layoutOf(bindKey(Object.values(LAYOUTS)[0].keys, 'horn', 'F9'))).toBeNull();
  });
});

describe('REQ-031 presets', () => {
  it('REQ-031.a has five that all drive differently', () => {
    expect(ids.length).toBeGreaterThanOrEqual(5);
    const seen = ids.map(id => JSON.stringify([PRESETS[id].assists, presetSetup(setupFor('sedan'), id)]));
    expect(new Set(seen).size).toBe(ids.length);
    for (const id of ids) expect(PRESETS[id].name.length).toBeGreaterThan(2);
  });
  it('REQ-031.b makes Sport quicker and Drift looser', () => {
    const crossed = id => swerve('sedan', id, 9, 3).findIndex(d => d.lat >= 3.5);
    expect(crossed('sport')).toBeGreaterThan(0);
    expect(crossed('sport')).toBeLessThan(crossed('cruise'));
    const slide = id => Math.max(...swerve('sedan', id, 0.6, 3).map(d => Math.abs(d.vy)));
    expect(slide('drift')).toBeGreaterThanOrEqual(2 * slide('cruise'));
  });
  it('REQ-031.c keeps the player\'s own changes', () => {
    const mine = { sedan: { power: 120 } };
    for (const id of ids) {
      const plain = presetSetup(setupFor('sedan'), id), changed = presetSetup(setupFor('sedan', mine), id);
      expect(changed.power, id).toBeGreaterThan(plain.power);
    }
    expect(mine).toEqual({ sedan: { power: 120 } });
    expect(presetSetup(setupFor('sedan'), 'balanced')).toEqual(setupFor('sedan'));
  });
  it('REQ-031.d stays under control in every car', () => {
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) for (const car of Object.keys(DRIVE)) expect(Math.abs(swerve(car, id, 1, 4).at(-1).yaw), `${car}, ${id}`).toBeLessThan(0.05);
  });
});

describe('REQ-032 back on the road', () => {
  const lanes = [2, 5.5, 9, 12.5];
  it('REQ-032.a finds the nearest clear lane', () => {
    expect(clearSpot(5.9, 100, 4.9, lanes, [])).toEqual({ lat: 5.5, move: [] });
    expect(clearSpot(5.9, 100, 4.9, lanes, [{ s: 104, x: 5.5 }]).lat).toBe(9);
    expect(clearSpot(5.9, 100, 4.9, lanes, [{ s: 200, x: 5.5 }]).lat).toBe(5.5);
  });
});

describe('REQ-033 last drive', () => {
  const known = { modes: ['journey', 'trance'], cars: ['sedan', 'cab'] };
  it('REQ-033.a comes back whole, or not at all', () => {
    const drive = { mode: 'journey', car: 'cab', s: 8123.5, lane: 3, km: 4.2 };
    expect(loadDrive(JSON.parse(JSON.stringify(drive)), known)).toEqual(drive);
    for (const bad of [null, 'x', {}, { ...drive, mode: 'race' }, { ...drive, car: 'boat' }, { ...drive, s: NaN }, { ...drive, s: -5 }, { ...drive, lane: 'two' }]) expect(loadDrive(bad, known)).toBeNull();
  });
});

describe('REQ-034 touch', () => {
  it('REQ-034.a steers in proportion to the drag', () => {
    expect(dragSteer(0, 80)).toBe(0);
    expect(dragSteer(80, 80)).toBe(1);
    expect(dragSteer(-300, 80)).toBe(-1);
    let last = 0;
    for (let x = 0; x <= 80; x++) { const y = dragSteer(x, 80); expect(y).toBeGreaterThanOrEqual(last); expect(y - last).toBeLessThan(0.05); last = y; }
    expect(dragSteer(40, 80)).toBeGreaterThan(0.2);
    expect(dragSteer(40, 80)).toBeLessThan(0.6);
  });
});

describe('edge cases', () => {
  it('EC-1 turns an unknown preset into the player\'s own values', () => {
    for (const bad of ['turbo', null, 4, undefined]) expect(cleanPreset(bad)).toBe('own');
    for (const id of ids) expect(cleanPreset(id)).toBe(id);
    expect(presetSetup(setupFor('cab'), 'own')).toEqual(setupFor('cab'));
  });
  it('EC-2 makes room when every lane is full', () => {
    const lanes = [2, 5.5], cars = [{ s: 101, x: 2 }, { s: 98, x: 5.5 }, { s: 300, x: 5.5 }];
    const spot = clearSpot(5, 100, 4.9, lanes, cars);
    expect(spot.lat).toBe(5.5);
    expect(spot.move).toEqual([cars[1]]);
  });
});
