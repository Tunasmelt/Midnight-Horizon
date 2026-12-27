// FEAT-043. NOS: a strong push from a tank that fills again.
import { describe, it, expect } from 'vitest';
import { newTank, burn } from '../../js/nitro.js';
import { DRIVE, newDrive, stepDrive, setupFor } from '../../js/drive.js';
import { ACTIONS, LAYOUTS, actionFor } from '../../js/controls.js';
import { layout } from '../../js/touch.js';

const DT = 1 / 120, world = { grip: 1, curve: 0, slope: 0, cruise: true }, assists = { steerHelp: 1, curveHelp: 1 };
const drive = (car, v, s, nos, steer = () => 0, each = () => {}) => { const d = newDrive(car, v), setup = setupFor(car), tank = newTank(); for (let i = 0; i < s / DT; i++) { const input = { thr: 1, brk: 0, steer: 0, hand: false, ...steer(i * DT, d) }; input.boost = burn(tank, { want: nos, thr: input.thr, brk: input.brk, v: d.v }, DT); stepDrive(d, input, world, setup, assists, DT); each(d); } return d; };
describe('REQ-130 a push', () => {
  it('REQ-130.a every car', () => { for (const car of Object.keys(DRIVE)) { const own = setupFor(car).top, from = Math.min(100 / 3.6, own * .8), a = drive(car, from, 3, false).v - from, b = drive(car, from, 3, true).v - from; expect(b, car).toBeGreaterThan(a * 4 / 3); const top = drive(car, own, 4, true).v; expect(top, car).toBeGreaterThanOrEqual(own * 1.2); expect(top, car).toBeLessThan(115); } });
  it('REQ-130.b the tank', () => {
    const t = newTank(), go = { want: true, thr: 1, brk: 0, v: 30 }, rest = { ...go, want: false }; let s = 0; while (burn(t, go, DT) > 0 && s < 30) s += DT; expect(s).toBeGreaterThanOrEqual(4); expect(s).toBeLessThanOrEqual(6); expect(t.left).toBeLessThan(.02);
    let wait = 0; while (!(burn(t, go, DT) > 0) && wait < 30) wait += DT; expect(wait).toBeGreaterThan(.5); expect(t.left).toBeGreaterThanOrEqual(.09); while (burn(t, go, DT) > 0); let full = 0; while (t.left < .999 && full < 60) { burn(t, rest, DT); full += DT; } expect(full).toBeGreaterThanOrEqual(10); expect(full).toBeLessThanOrEqual(20);
  });
  it('REQ-130.c it can be steered', () => { expect(newTank()).toBeTruthy(); for (const car of Object.keys(DRIVE)) { let most = 0; const d = drive(car, 28, 5, true, (t, q) => (t < .3 ? {} : { steer: 0, aim: Math.max(-.075, Math.min(.075, (3.5 - q.lat) * .75 / q.v)) }), q => { most = Math.max(most, Math.abs(q.yaw)); }); expect(Math.abs(d.lat - 3.5), car).toBeLessThan(.6); expect(most, car).toBeLessThan(.3); } });
});
describe('REQ-131 at hand', () => {
  it('REQ-131.a keys and touch', () => {
    expect(ACTIONS.nos).toBeTruthy(); for (const [id, l] of Object.entries(LAYOUTS)) expect(actionFor(l.keys, l.keys.nos), id).toBe('nos');
    for (const [w, h] of [[320, 480], [390, 844], [480, 320], [568, 320], [844, 390], [932, 430], [768, 1024], [1180, 820]]) for (const safe of [{ l: 0, r: 0, t: 0, b: 0 }, { l: 47, r: 47, t: 0, b: 21 }]) for (const pedals of ['left', 'right', 'swap']) { const { boxes, speed } = layout({ w, h, safe, pedals }), n = boxes.nos, name = `${w}x${h} ${pedals}`; expect(n, name).toBeTruthy(); expect(Math.min(n.w, n.h), name).toBeGreaterThanOrEqual(44); expect(n.x, name).toBeGreaterThanOrEqual(safe.l); expect(n.x + n.w, name).toBeLessThanOrEqual(w - safe.r); expect(n.y + n.h, name).toBeLessThanOrEqual(h - safe.b); for (const [k, b] of [...Object.entries(boxes), ['speed', speed]]) if (k !== 'nos') expect(n.x + n.w <= b.x || b.x + b.w <= n.x || n.y + n.h <= b.y || b.y + b.h <= n.y, `${name} over ${k}`).toBe(true); }
  });
});
it('EC-1 not when it makes no sense', () => { const t = newTank(); expect(burn(t, { want: true, thr: 1, brk: 0, v: 20 }, DT)).toBeGreaterThan(0); for (const o of [{ brk: 1, thr: 0, v: 20 }, { thr: 0, brk: 0, v: 0 }, { thr: 1, brk: 0, v: -3 }, { thr: 1, brk: 0, v: 20, dead: true }]) expect(burn(newTank(), { want: true, ...o }, DT), JSON.stringify(o)).toBe(0); });
it('EC-2 tapping gives no more', () => { const sum = want => { const t = newTank(); let n = 0; for (let i = 0; i < 20 / DT; i++) n += burn(t, { want: want(i * DT), thr: 1, brk: 0, v: 30 }, DT) * DT; return n; }, held = sum(() => true); expect(held).toBeGreaterThan(3); expect(sum(t => t % .2 < .1)).toBeLessThanOrEqual(held * 1.1); });
