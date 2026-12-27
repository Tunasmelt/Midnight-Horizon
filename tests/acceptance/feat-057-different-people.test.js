// FEAT-057. People keep apart from each other and from things, and look different.
import { describe, it, expect } from 'vitest';
import { People } from '../../js/city/people.js';
import { wearOf, HANGS } from '../../js/city/wear.js';
import { light } from '../../js/city/streets.js';
import { buildCity, BLOCK, half } from '../../js/city/map.js';

const city = buildCity(), crowd = (x, s) => { const p = new People(city); p.rule = 'gore'; p.alive = true; p.light = light; for (let k = 0; k < 10; k++) p.fill(x, s, 110, { clear: 0, far: 100 }); return p; };
const onRoad = q => { const i = Math.round(q.x / BLOCK), j = Math.round(q.s / BLOCK); return Math.abs(q.x - i * BLOCK) < half(i) - .2 || Math.abs(q.s - j * BLOCK) < half(j) - .2; };
const watch = (x, s, secs = 90) => {
  const p = crowd(x, s); let checks = 0, inside = 0, through = 0, road = 0;
  for (let i = 0; i < 60 * secs; i++) {
    p.time = i / 60; if (i % 24 === 0) p.fill(x, s, 110, { clear: 45, far: 105 }); p.step(1 / 60, []); if (i < 600 || i % 20) continue; checks += p.list.length;
    p.list.forEach((a, n) => { for (let m = n + 1; m < p.list.length; m++) { const b = p.list[m]; if (Math.hypot(a.x - b.x, a.s - b.s) < .35) inside++; } if (!a.cross && a.act?.type !== 'cross' && onRoad(a)) road++; if (!a.act?.prop) for (const q of city.props) if (!q.fly && Math.abs(q.x - a.x) < .3 && Math.abs(q.s - a.s) < .3 && Math.hypot(q.x - a.x, q.s - a.s) < .3) through++; });
  }
  return { checks, inside, through, road, p };
};
describe('REQ-169 room', () => {
  const all = [[450, 250], [250, 350], [550, 750]].map(a => watch(...a));
  it('REQ-169.a nobody inside anybody', () => { for (const a of all) { expect(a.checks).toBeGreaterThan(20000); expect(a.inside / a.checks).toBeLessThanOrEqual(.001); } });
  it('REQ-169.b nobody through a thing', () => { for (const a of all) expect(a.through / a.checks).toBeLessThanOrEqual(.001); });
  it('EC-2 still on the pavement', () => { for (const a of all) expect(a.road).toBe(0);
    const p = crowd(450, 250), [a] = p.list.filter(q => !q.idle && !q.act), b = { ...a, look: 1 }; p.list = [a, b]; for (let i = 0; i < 180; i++) { p.step(1 / 60, []); for (const q of p.list) if (!q.act) expect(onRoad(q)).toBe(false); } expect(Math.hypot(a.x - b.x, a.s - b.s)).toBeGreaterThan(.4); });
});
it('REQ-170.a a hundred people', () => {
  const p = crowd(450, 250).list.slice(0, 100); expect(p.length).toBe(100); const look = q => JSON.stringify([q.look, q.wear.hat, q.wear.bag, q.wear.tall > 1, q.wear.wide > 1]); expect(new Set(p.map(look)).size).toBeGreaterThanOrEqual(40);
  for (const q of p) { expect(q.tall).toBeGreaterThan(.8); expect(q.tall).toBeLessThan(1.15); expect(wearOf(q.tint)).toEqual(q.wear); for (const k of [q.wear.hat, q.wear.bag]) if (k) expect(HANGS[k]).toHaveLength(4); }
});
it('EC-1 where a thing was knocked over', () => { const p = crowd(450, 250), q = p.list.find(a => !a.idle && !a.act), [x, s, yaw] = People.at(q.loop, q.t + q.way), prop = { kind: 'bin', x, s, yaw: 0 }; p.city = { ...city, props: [prop] }; p.solid_ = null; q.side = q.lane = 0; p.list = [q]; expect(Math.abs(p.free(q))).toBeGreaterThan(.4); prop.fly = { t: 0 }; expect(p.free(q)).toBe(0); expect(yaw).toBeDefined(); });
