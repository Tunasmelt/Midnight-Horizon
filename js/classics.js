// Five classic cars, each with everything the game's tables need to know about it: the car, how it drives, and its shape in traffic. Pure numbers.
// The shapes are free models (CREDITS.md). Names are invented: no real makers, badges or number plates.
export const CLASSICS = {
  pony: {
    car: { name: 'Palomino 67', kind: 'Pony fastback, 1967', mass: 1.45, paint: null, trim: [1.5, 1.35, 1.2], eng: [8, 38, 0.95], style: 'classic', eye: [0, 0.25, 0.52], dash: '#ffe2b0' },
    drive: { drive: 'Rear', base: 2.76, front: 0.56, tall: 0.5, answer: 1.12, swing: 1.02, rock: 1.2, bite: 1.2, gears: 4, power: 140, top: 59, brakes: 9.2, grip: 0.98, steering: 1.05, balance: 0.503, springs: 1.35, coast: 0.95 },
    shape: ['t_pony', 0.35, 1.83, 4.66],
  },
  raijin: {
    car: { name: 'Raijin R', kind: 'All-wheel-drive coupe, 1990', mass: 1.45, paint: [0.10, 0.11, 0.12], trim: [1.5, 1.5, 1.6], eng: [6, 56, 0.8], style: 'digital', eye: [0, 0.315, 0.47], dash: '#ff7a4a' },
    drive: { drive: 'All', base: 2.62, front: 0.56, tall: 0.43, answer: 1.49, swing: 1.05, rock: 1.1, bite: 1.35, gears: 5, power: 152, top: 66, brakes: 11.59, grip: 1.12, steering: 1.11, balance: 0.499, springs: 0.89, coast: 0.9 },
    shape: ['t_raijin', 0.35, 1.76, 4.55],
  },
  hoshi: {
    car: { name: 'Hoshi Fastback', kind: 'Straight-six coupe, 1977', mass: 1.2, paint: [0.60, 0.27, 0.02], trim: [1.5, 1.4, 1.35], eng: [6, 50, 0.75], style: 'classic', eye: [0, 0.27, 0.42], dash: '#9fe08a' },
    drive: { drive: 'Rear', base: 2.3, front: 0.53, tall: 0.41, answer: 1.78, swing: 1.02, rock: 1.1, bite: 1.2, gears: 5, power: 118, top: 57, brakes: 8.64, grip: 1.03, steering: 1.21, balance: 0.499, springs: 0.69, coast: 0.85 },
    shape: ['t_hoshi', 0.35, 1.68, 4.3],
  },
  elster: {
    car: { name: 'Elster Turbo', kind: 'Rear-engined coupe, 1978', mass: 1.3, paint: [0.34, 0.014, 0.018], trim: [1.5, 1.45, 1.4], eng: [6, 60, 0.9], style: 'classic', eye: [0, 0.27, 0.42], dash: '#ffd27a' },
    drive: { drive: 'Rear', base: 2.28, front: 0.42, tall: 0.39, answer: 1.9, swing: 1.12, rock: 1.25, bite: 1.35, gears: 4, power: 184, top: 70, brakes: 9.17, grip: 1.07, steering: 1.14, balance: 0.501, springs: 1.37, coast: 1 },
    shape: ['t_elster', 0.3, 1.76, 4.29],
  },
  marquise: {
    car: { name: 'Marquise 16', kind: 'Sixteen-cylinder grand tourer', mass: 1.75, paint: [0.03, 0.075, 0.17], trim: [1.3, 1.3, 1.3], eng: [16, 44, 1], style: 'classic', eye: [0, 0.26, 0.46], dash: '#ffe2b0' },
    drive: { drive: 'All', base: 2.8, front: 0.45, tall: 0.46, answer: 1.45, swing: 1.22, rock: 1.12, bite: 1.35, gears: 7, power: 270, top: 80, brakes: 12.2, grip: 1.14, steering: 1.08, balance: 0.5, springs: 1.1, coast: 0.95 },
    shape: ['t_marquise', 0.12, 2.0, 4.46],
  },
};
const each = part => Object.fromEntries(Object.entries(CLASSICS).map(([id, c]) => [id, c[part]]));
export const CLASSIC_CARS = each('car'), CLASSIC_DRIVE = each('drive');
/** Their lighter shapes, none of them part of the first load. */
export const SHAPES = Object.values(CLASSICS).map(c => c.shape[0]);
/** The shape friends see for each. */
export const CLASSIC_SHAPE = Object.fromEntries(Object.entries(CLASSICS).map(([id, c]) => [id, c.shape[0]]));
