// Driving presets: how much the car helps, and how the setup shifts. The player's own changes stay underneath.
import { SETUP } from './drive.js';

/** times: multiplies a setup value. plus: adds to it. */
export const PRESETS = {
  cruise: { name: 'Cruise', note: 'Keeps its lane, follows the road, soaks up bumps.', assists: { steerHelp: 1, curveHelp: 0.85, assist: true }, times: { springs: 0.85, steering: 0.92 } },
  balanced: { name: 'Balanced', note: 'You steer, the car tidies up after you.', assists: { steerHelp: 1, curveHelp: 0.7, assist: false } },
  sport: { name: 'Sport', note: 'Quicker to turn, firmer, stronger brakes.', assists: { steerHelp: 0.9, curveHelp: 0.55, assist: false }, times: { power: 1.2, steering: 1.3, brakes: 1.12, grip: 1.08, springs: 1.35 } },
  drift: { name: 'Drift', note: 'The tail steps out and the car helps you catch it.', assists: { steerHelp: 0.45, curveHelp: 0.6, assist: false }, times: { power: 1.35, grip: 0.8, steering: 1.15, springs: 0.95 }, plus: { balance: 0.03 } },
  raw: { name: 'Raw', note: 'Barely any help. The tail can step out and stay out.', assists: { steerHelp: 0.3, curveHelp: 0.2, assist: false } },
};

export const cleanPreset = id => (typeof id === 'string' && Object.hasOwn(PRESETS, id) ? id : 'own');

/** A car's setup as the preset drives it. `own` leaves it alone. */
export function presetSetup(setup, id) {
  const { times = {}, plus = {} } = PRESETS[id] || {}, out = { ...setup };
  for (const k of new Set([...Object.keys(times), ...Object.keys(plus)])) out[k] = Math.min(SETUP[k].max, Math.max(SETUP[k].min, setup[k] * (times[k] ?? 1) + (plus[k] ?? 0)));
  return out;
}
