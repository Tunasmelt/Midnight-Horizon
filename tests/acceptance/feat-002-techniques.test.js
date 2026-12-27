// FEAT-002. Which techniques there are, and what a graphics mode or the player switches off.
import { describe, it, expect } from 'vitest';
import { TECHS, cleanTech, techFor } from '../../js/tech.js';

const COSTLY = ['occlusion', 'caustics', 'rayFog'];
describe('REQ-004 switches', () => {
  it('REQ-004.a on the list, with a name and a default', () => { for (const k of COSTLY) { expect(TECHS[k].name.length, k).toBeGreaterThan(5); expect(typeof TECHS[k].on, k).toBe('boolean'); } expect(new Set(Object.values(TECHS).map(t => t.name)).size).toBe(Object.keys(TECHS).length); });
  it('REQ-004.b off on Performance, whatever else is asked', () => { for (const mode of ['performance', 'lowest']) for (const own of [{}, { occlusion: true, caustics: true, rayFog: true }]) for (const k of COSTLY) expect(techFor(mode, own)[k], `${mode} ${k}`).toBeFalsy(); expect(COSTLY.some(k => techFor('quality', {})[k])).toBe(true); });
  it('REQ-004.c off by hand stays off', () => { for (const k of COSTLY) for (const mode of ['ultra', 'performance', 'balanced', 'quality', 'ultra']) expect(techFor(mode, { [k]: false })[k], `${mode} ${k}`).toBeFalsy(); });
});
it('EC-1 unknown names are dropped', () => { expect(cleanTech({ nonsense: true, bloom: false, fog: 'yes', __proto__: { a: 1 } })).toEqual({ bloom: false }); for (const bad of [null, 7, 'x', []]) expect(cleanTech(bad)).toEqual({}); expect(techFor('quality', cleanTech({ nonsense: true })).bloom).toBeTruthy(); });
