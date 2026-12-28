// FEAT-045. Five classic cars with names of their own.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { CLASSICS, SHAPES } from '../../js/classics.js';
import * as car from '../../js/car.js';
import { DRIVE } from '../../js/drive.js';
import { TYPES } from '../../js/traffic.js';
import { isOpen, cleanDeeds } from '../../js/deeds.js';
import { cleanSettings } from '../../js/settings.js';

const ids = Object.keys(CLASSICS), meta = JSON.parse(fs.readFileSync('assets/cars.json', 'utf8')), REAL = /mustang|ford|nissan|skyline|datsun|porsche|bugatti|veyron|carrera|gt-?r|280z|911|930/i;
describe('REQ-133 five to drive', () => {
  it('REQ-133.a complete, open, with names of their own', () => { expect(ids).toHaveLength(5); const none = cleanDeeds(); for (const id of ids) { const M = meta[id]; expect(car.GARAGE[id], id).toBeTruthy(); expect(DRIVE[id], id).toBeTruthy(); expect(isOpen(id, none), id).toBe(true); expect(fs.existsSync(`assets/${id}.glb`), id).toBe(true); expect(Object.keys(M.wheels).sort(), id).toEqual(['FL', 'FR', 'RL', 'RR']); expect(M.steer, id).toHaveLength(3); expect(M.dash, id).toBeTruthy(); expect(`${id} ${car.GARAGE[id].name} ${car.GARAGE[id].kind}`, id).not.toMatch(REAL); } expect(new Set(Object.values(car.GARAGE).map(c => c.name)).size).toBe(Object.keys(car.CARS).length + 5); });
  it('REQ-133.b each its own way', () => { expect(ids).toHaveLength(5); expect(new Set(ids.map(id => [DRIVE[id].power, DRIVE[id].top, DRIVE[id].grip].join())).size).toBe(5); });
  it('REQ-133.c credited', () => { const book = fs.readFileSync('CREDITS.md', 'utf8'), page = fs.readFileSync('index.html', 'utf8'); for (const who of ['nickbroad', 'Lexyc16', 'Bexxie', 'David_Holiday']) { expect(book).toContain(who); expect(page).toContain(who); } });
});
describe('REQ-134 on the road', () => {
  it('REQ-134.a a lighter shape, loaded later', () => { expect(SHAPES).toHaveLength(5); const first = JSON.parse(fs.readFileSync('assets/lod.json', 'utf8')), more = JSON.parse(fs.readFileSync('assets/lod-more.json', 'utf8')); for (const id of SHAPES) { expect(TYPES.map(t => t.id), id).toContain(id); expect(fs.existsSync(`assets/${id}.glb`), id).toBe(true); for (const far of ['middleAt', 'farAt']) { expect(more[id], id).toHaveProperty(far); expect(first[id] || {}, `${id} in the first load`).not.toHaveProperty(far); } } });
});
it('EC-1 still there after a restart', () => { expect(ids.length).toBe(5); for (const id of ids) expect(cleanSettings({ car: id }, { car: Object.keys(car.GARAGE), paints: 3 }).car).toBe(id); });
