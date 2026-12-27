// FEAT-027. More cars, some of them earned.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { DRIVE } from '../../js/drive.js';
import { CARS } from '../../js/car.js';
import { TYPES } from '../../js/traffic.js';
import { LATER, trafficFor } from '../../js/quality.js';
import { STANDIN } from '../../js/city/town.js';
import { EARNED, cleanDeeds, isOpen, count, toDo } from '../../js/deeds.js';

const OLD = ['sedan', 'wagon', 'muscle', 'touring', 'compact', 'cab', 'hauler', 'concept'], ids = Object.keys(CARS), meta = JSON.parse(fs.readFileSync('assets/cars.json', 'utf8'));

describe('REQ-093 nine more cars', () => {
  it('REQ-093.a each has a model, a driving model, four wheels, a steering wheel and a dashboard', () => {
    expect(ids).toHaveLength(17); expect(ids).toEqual(expect.arrayContaining(OLD));
    for (const id of ids) { const M = meta[id]; expect(fs.existsSync(`assets/${id}.glb`), id).toBe(true); expect(DRIVE[id], id).toBeTruthy(); expect(Object.keys(M.wheels).sort(), id).toEqual(['FL', 'FR', 'RL', 'RR']); expect(M.steer, id).toHaveLength(3); if (id !== 'concept') expect(M.dash.hi[1], id).toBeGreaterThan(M.steer[1]); expect(Math.abs(DRIVE[id].base - (M.wheels.RL.c[2] - M.wheels.FL.c[2])), id).toBeLessThan(.02 + (OLD.includes(id) ? .5 : 0)); }
    expect(new Set(ids.map(id => CARS[id].name)).size).toBe(17);
  });
  it('REQ-093.b every maker of a model is credited', () => { const book = fs.readFileSync('CREDITS.md', 'utf8'), page = fs.readFileSync('index.html', 'utf8'); for (const uid of ['1269720ec7b84c899eac77c1d325141e', '09d718c9cf72401b8534d265a06a803f', '67beae18c3d24be68f9c8f0ec382d8e3', '2856dd3c61f940909dced9a5c0379484', 'c880d700b7ec445ea9718e1b73f97e3e', '3ab977050c334c13b6abb5de078b4957', '97b15b067111443ebe05840137b49c65', '22732575b0644cc9b65cf21857288189']) { expect(book).toContain(uid); expect(page).toContain(uid); } });
});

describe('REQ-094 in traffic and in rooms', () => {
  it('REQ-094.a every player car has a shape of its own for friends to see', () => { const known = TYPES.map(t => t.id); for (const id of ids) expect(known, id).toContain(STANDIN[id]); expect(new Set(Object.values(STANDIN)).size).toBe(17); for (const id of ids) { const T = TYPES.find(t => t.id === STANDIN[id]); expect(Math.abs(T.ln - meta[id].len), id).toBeLessThan(.3); } });
  it('REQ-094.b the first load is no bigger than before', () => { expect(LATER).toHaveLength(11); expect(trafficFor(TYPES.map(t => t.id), true).filter(id => LATER.includes(id))).toEqual([]); const first = JSON.parse(fs.readFileSync('assets/lod.json', 'utf8')), more = JSON.parse(fs.readFileSync('assets/lod-more.json', 'utf8')); for (const id of LATER) { expect(more[id].middleAt, id).toHaveLength(2); expect(first[id].middleAt, id).toBeUndefined(); } expect(more.lists.length).toBeGreaterThan(1000); });
});

describe('REQ-095 cars to earn', () => {
  it('REQ-095.a the first eight and three new ones are open from the start', () => { const none = cleanDeeds(); expect(ids.filter(id => isOpen(id, none))).toEqual([...OLD, 'bantam', 'drover', 'van']); for (const id of Object.keys(EARNED)) expect(ids).toContain(id); });
  it('REQ-095.b each opens by doing one thing, once', () => {
    for (const [id, [what, need]] of Object.entries(EARNED)) { const d = cleanDeeds(); count(d, what, need - .5); expect(isOpen(id, d), id).toBe(false); expect(toDo(id, d)).not.toBe(''); expect(count(d, what, .5), id).toContain(id); expect(isOpen(id, d)).toBe(true); expect(toDo(id, d)).toBe(''); expect(count(d, what, 1)).not.toContain(id); }
  });
  it('REQ-095.c one switch opens them all', () => { const none = cleanDeeds(); expect(ids.every(id => isOpen(id, none, true))).toBe(true); });
});

it('EC-1 saved counts that are damaged count as nothing', () => { for (const bad of [null, 'x', { win: 'many', km: NaN, wreck: -4, smash: Infinity }]) { const d = cleanDeeds(bad); expect(Object.values(d).every(v => v === 0)).toBe(true); } expect(count(cleanDeeds(), 'unknown', 3)).toEqual([]); expect(count(cleanDeeds(), 'win', NaN)).toEqual([]); });
