// The light mix: how much things shine and glow. Six values from 0 to 1, and what they mean for the picture. Pure numbers, and the same cap in shader words.
export const LIGHTS = {
  paint: { name: 'Shine on cars', low: 'Matt', high: 'Mirror' }, road: { name: 'Shine on road, windows and water', low: 'Dull', high: 'Mirror' }, glow: { name: 'Glow round lights', low: 'None', high: 'Strong' },
  sun: { name: 'Sun and moon glare', low: 'Soft', high: 'Blinding' }, lamps: { name: 'Headlights and street lamps', low: 'Dim', high: 'Bright' }, bright: { name: 'Brightness', low: 'Darker', high: 'Brighter' },
};
export const MIXES = {
  matt: { name: 'Matt', note: 'Hardly any shine. Easy on the eyes.', values: { paint: .05, road: .05, glow: .15, sun: .1, lamps: .4, bright: .5 } },
  calm: { name: 'Calm', note: 'The usual. Soft light, wet roads without glare.', values: { paint: .3, road: .38, glow: .35, sun: .3, lamps: .5, bright: .5 } },
  glossy: { name: 'Glossy', note: 'Polished cars and mirror roads.', values: { paint: .9, road: .9, glow: .9, sun: .9, lamps: .7, bright: .5 } },
};
const KEYS = Object.keys(LIGHTS), USUAL = MIXES.calm.values;
/** Saved values can be old or damaged: each stays in range, or becomes the usual one. */
export function cleanLight(saved) { return Object.fromEntries(KEYS.map(k => [k, Number.isFinite(saved?.[k]) ? Math.min(1, Math.max(0, saved[k])) : USUAL[k]])); }
/** Which ready-made mix this is, or 'own'. */
export function mixOf(v) { return Object.keys(MIXES).find(id => KEYS.every(k => Math.abs(MIXES[id].values[k] - v[k]) < .005)) || 'own'; }
/**
 * What the renderer is told. 1 is the look from before there were sliders.
 * coat: clear lacquer; carEnv, world: what cars and everything else throw back; wet: the mirror on a wet road; halo: the haze round the sun; disc: the sun itself.
 */
export function lightNow(v) {
  return { coat: v.paint ** 1.2, coatRough: .5 - .4 * v.paint, paintRough: .66 - .24 * v.paint, carEnv: .3 + .7 * v.paint, glass: .3 + .7 * v.paint, wet: v.road ** 1.1, world: v.road,
    bloom: v.glow, halo: v.sun, disc: .3 + .7 * v.sun, shafts: .2 * v.sun, lamps: .5 + .7 * v.lamps, exposure: .7 + .6 * v.bright };
}
/** Below this, thrown-back light is left alone. Above it, it only creeps up, so nothing flashes white. */
export const CAP = .7;
export function capped(v) { if (v <= CAP) return v; const over = v - CAP; return CAP + over / (1 + over / (.9 * CAP)); }
export const CAP_GLSL = `vec3 capped(vec3 c){float m=max(c.r,max(c.g,c.b));if(m<=${CAP})return c;float o=m-${CAP};return c*((${CAP}+o/(1.+o/${(.9 * CAP).toFixed(3)}))/m);}`;
/** What is in force now. Everything that draws reads it here. */
export const LIGHT = lightNow(USUAL);
