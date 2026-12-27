// FEAT-029. The street floor of Downtown's buildings. The picture itself is checked by eye; this holds where it may appear.
import { it, expect } from 'vitest';
import { streetFloor, STREET } from '../../js/world.js';
import { buildCity } from '../../js/city/map.js';

it('REQ-099.a on every building Downtown and never on the expressway', () => { for (const y of [.1, 2, STREET - .1]) { expect(streetFloor(true, y, y)).toBe(true); expect(streetFloor(false, y, y)).toBe(false); } expect(streetFloor(true, STREET + .1, STREET + .1)).toBe(false); const tall = buildCity().houses.filter(b => !b.y); expect(tall.length).toBeGreaterThan(100); expect(tall.every(b => b.h > STREET)).toBe(true); });
it('EC-1 not on a part that stands on a roof', () => { expect(streetFloor(true, 40.5, .5)).toBe(false); expect(streetFloor(true, .5, .5)).toBe(true); });
