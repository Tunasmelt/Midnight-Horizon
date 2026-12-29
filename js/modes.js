// The four modes: what the menu says about each, and the view, style and places it starts with. auto: the car may drive itself there, because nothing is to be won.
export const MODES = {
  journey: {
    name: 'Journey',
    line: 'Cross six places from behind the wheel. No clock, no score.',
    view: 'cockpit',
    style: 'soft',
    seq: [0, 1, 3, 5, 4, 2],
    len: 5200,
    auto: true,
  },
  arcade: {
    name: 'Sunset Run',
    line: 'Five stages, a generous clock, and points you can only gain.',
    view: 'arcade',
    style: 'sixteen',
    seq: [2, 3, 1, 5, 0],
    len: 2900,
  },
  town: { name: 'Downtown', line: 'A whole city to race through, or to take apart.', view: 'chase', style: 'modern', seq: [0], len: 1e9 },
  trance: {
    name: 'Drift Off',
    line: 'The car drives itself. Pick a station and watch.',
    view: 'cine',
    style: 'modern',
    seq: [3, 2, 1, 0, 4, 5],
    len: 4200,
    auto: true,
  },
};
/** May the car drive itself here? Not in Downtown, not in Sunset Run, and never with friends. */
export const mayAuto = (mode, friends = false) => !friends && !!MODES[mode]?.auto;
