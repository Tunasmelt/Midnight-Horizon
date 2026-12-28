// FEAT-061. The cast, what they do, when they run, and blood.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { People } from '../../js/city/people.js';
import * as folk from '../../js/city/folk.js';
import { Bits } from '../../js/city/bits.js';
import { light } from '../../js/city/streets.js';
import { buildCity } from '../../js/city/map.js';
import * as THREE from 'three';

const city = buildCity(), meta = () => JSON.parse(fs.readFileSync('assets/cast/people.json', 'utf8'));
const crowd = (x, s, rule = 'gore', n = 110) => { const p = new People(city); p.rule = rule; p.alive = true; p.light = light; for (let k = 0; k < 10; k++) p.fill(x, s, n, { clear: 0, far: 100 }); return p; };
describe('REQ-180 many kinds', () => {
  it('REQ-180.a a mix for each place', () => { expect(folk.CAST.length).toBeGreaterThanOrEqual(20); expect(new Set(folk.CAST).size).toBeGreaterThanOrEqual(7); const share = (place, kind) => { let n = 0; for (let i = 0; i < 4000; i++) if (folk.CAST[folk.pick(place, (i % 200) / 200, Math.floor(i / 200) / 20)] === kind) n++; return n / 4000; }; expect(share('tower', 'office')).toBeGreaterThan(share('homes', 'office') * 3); expect(share('works', 'builder')).toBeGreaterThan(.3); expect(share('park', 'runner')).toBeGreaterThan(share('tower', 'runner') * 3); });
  it('REQ-180.b bodies and movements', () => { const m = meta(), size = fs.statSync('assets/cast/people.bin').size; expect(m.people.map(p => p.kind)).toEqual(folk.CAST); for (const p of m.people) { expect(p.i).toHaveLength(3); expect(p.i[0][1]).toBeGreaterThan(p.i[1][1]); expect(p.i[1][1]).toBeGreaterThan(p.i[2][1]); expect(p.tall).toBeGreaterThan(1.4); expect(p.tall).toBeLessThan(2.2); for (const [at, n] of p.i) expect(at + n * 2).toBeLessThanOrEqual(size); for (const c of Object.keys(folk.ROUND)) expect(m.clips[p.sex][c]?.[1], `${p.id} ${c}`).toBeGreaterThan(1); } });
});
describe('REQ-181 busy', () => {
  it('REQ-181.a movements and feet', () => { const p = crowd(450, 250), seen = new Set; let bad = 0, n = 0; for (let i = 0; i < 60 * 80; i++) { p.time = i / 60; const was = p.list.map(q => [q, q.x, q.s, q.step, q.clip]); p.step(1 / 60, []); for (const [q, x, s, step, clip] of was) { seen.add(q.clip); if (q.clip !== clip || !folk.GOES.has(q.clip) || q.act || q.back || q.dodge > 0) continue; const went = Math.hypot(q.x - x, q.s - s); if (went < .005 || went > .1) continue; n++; if (Math.abs((q.step - step) * folk.ROUND[q.clip] - went) > went * .6 + .004) bad++; } } expect(seen.size, [...seen].join()).toBeGreaterThanOrEqual(12); expect(n).toBeGreaterThan(20000); expect(bad / n).toBeLessThan(.05); }, 60000);
  it('REQ-181.b cooks and dancers', () => { const p = crowd(450, 250); p.staff(450, 250, 70, 0); const cooks = p.list.filter(q => q.act?.type === 'job' && q.kind === 'cook'); expect(cooks.length).toBeGreaterThan(0); for (const c of cooks) expect(city.props.some(q => (q.kind === 'stall' || q.kind === 'cart') && Math.hypot(q.x - c.x, q.s - c.s) < 1.3)).toBe(true); let most = 0; for (const q of p.list.filter(q => !q.act && !q.idle && !q.back)) { if (q.act) continue; p.show(q); most = Math.max(most, p.list.filter(o => o.act?.type === 'watch' && Math.hypot(o.act.x - q.x, o.act.s - q.s) < 2.5).length); } expect(most).toBeGreaterThan(0); });
  it('EC-2 a fallen stall', () => { const p = new People({ ...city, props: city.props.filter(q => q.kind === 'stall').map(q => ({ ...q, worker: null, fly: { t: 0 } })) }); for (const q of p.city.props) p.staff(q.x, q.s, 60, 0); expect(p.list).toEqual([]); });
});
describe('REQ-182 only when it is close', () => {
  const meet = (rule, off, ahead, v = 16) => { const p = crowd(450, 250, rule), q = p.list.find(a => !a.idle && !a.act); let ran = 0; for (let k = 0; k < 40; k++) { const o = { ...q, tint: k / 40, dodge: 0, act: null, back: false }; p.list = [o]; p.step(1 / 60, [{ x: o.x + off + .9, s: o.s - 2.45 - ahead, yaw: 0, v, len: 4.9, wid: 1.8 }]); if (o.dodge > 0) ran++; } return ran; };
  it('REQ-182.a not from far', () => { expect(meet('gore', -.9, 17)).toBe(0); expect(meet('tumble', -.9, 24)).toBe(0); expect(meet('gore', 1.2, 6)).toBe(0); expect(meet('gore', -.9, 9)).toBeGreaterThan(8); });
  it('REQ-182.b always, where they get away', () => { expect(crowd(450, 250, 'safe', 5).list[0].kind).toBeDefined(); expect(meet('safe', -.9, 22)).toBe(40); expect(meet('safe', 1.2, 10)).toBe(40); });
});
it('REQ-183.a drops and stains', () => {
  const b = new Bits(new THREE.Group(), () => 0); b.bleed(0, 1, 0, { vx: 0, vs: 10, n: 40 }); expect(b.drops.length).toBeGreaterThan(20); expect(b.solid).toHaveLength(0); const mean = b.drops.reduce((a, d) => a + d.vs, 0) / b.drops.length; expect(mean).toBeGreaterThan(3); for (const d of b.drops) expect(d.z).toBeLessThan(.06); for (let i = 0; i < 240; i++) b.step(1 / 120); expect(b.drops).toHaveLength(0); expect(b.specks.length).toBeGreaterThan(20); expect(b.specks.reduce((a, d) => a + d.s, 0) / b.specks.length).toBeGreaterThan(1); for (const q of b.specks) expect(q.long).toBeGreaterThan(1); b.clear(); expect(b.specks).toHaveLength(0);
});
it('EC-1 on a phone', () => { const code = fs.readFileSync('js/city/crowd.js', 'utf8'), m = meta(), kept = m.people.filter((p, i) => m.people.findIndex(q => q.kind === p.kind) === i || i % 2 === 0); expect(kept.length).toBeLessThan(18); expect(new Set(kept.map(p => p.kind))).toEqual(new Set(folk.CAST)); expect(code).toMatch(/i % 2 === 0/); });
