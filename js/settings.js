// The settings: the usual value of each, the page it belongs to, and what to do with whatever was saved. Pure numbers and words.
import { cleanMode } from './quality.js';
import { cleanSetup } from './drive.js';
import { PRESETS, cleanPreset } from './presets.js';
import { defaultKeys, loadKeys, mapKey, loadDrive, LAYOUTS, ACTIONS } from './controls.js';
import { touchChoice, pedalChoice } from './touch.js';
import { cleanTech } from './tech.js';
import { cleanDeeds, isOpen } from './deeds.js';
import { cleanPurse } from './purse.js';
import { cleanChannels } from './channels.js';
import { cleanDress } from './dress.js';
import { cleanCareer } from './level.js';
import { cleanTapes } from './tape.js';
import { cleanLight, MIXES } from './light.js';
import { CHOICES } from './city/race.js';
import { LEVELS } from './samples.js';

/** The pages, and which settings each one holds. Every setting is in exactly one of them, or in KEPT. */
export const PAGES = {
  drive: { name: 'Driving', keys: ['preset', 'steerHelp', 'curveHelp', 'assist', 'cruise', 'mine', 'setups'] },
  controls: { name: 'Controls', keys: ['keys', 'dead', 'stick', 'rumble', 'look', 'touch', 'touchChosen', 'pedals', 'wide'] },
  world: {
    name: 'World',
    keys: ['place', 'hour', 'weather', 'lanes', 'traffic', 'damage', 'cars', 'custom', 'cityHour', 'cityWeather', 'police', 'people', 'side', 'skill'],
  },
  picture: { name: 'Picture', keys: ['light', 'style', 'quality', 'fps', 'tech', 'shake', 'hud', 'hudSize', 'gauge', 'unit'] },
  sound: { name: 'Sound', keys: ['vol', 'radio', 'engineVol', 'roadVol', 'fxVol'] },
};
/** Every setting that can be part of the player's own set, by the name on its star. */
export const PINS = {
  preset: 'Driving preset',
  steerHelp: 'Steering help',
  assist: 'Lane assist',
  cruise: 'Hold speed',
  curveHelp: 'Curve help',
  setups: 'Car setup',
  keys: 'Key layout',
  look: 'Look speed',
  rumble: 'Vibration',
  touch: 'Steer by touch',
  pedals: 'Pedals',
  dead: 'Dead zone',
  stick: 'Stick curve',
  wide: 'Full screen on a phone',
  place: 'Place',
  hour: 'Hour',
  weather: 'Weather',
  traffic: 'Traffic',
  damage: 'Damage',
  cityWeather: 'Weather in Downtown',
  cityHour: 'Time in Downtown',
  lanes: 'Road width',
  police: 'Police',
  people: 'People in Downtown',
  side: 'Your side',
  skill: 'Rivals',
  cars: 'Cars',
  custom: 'Parts and looks',
  light: 'Light mix',
  quality: 'Graphics mode',
  fps: 'Frame rate',
  style: 'Art style',
  hud: 'HUD',
  unit: 'Speed in',
  tech: 'Effects',
  shake: 'Camera shake',
  hudSize: 'HUD size',
  gauge: 'Dials',
  vol: 'Volume',
  engineVol: 'Engine volume',
  roadVol: 'Road volume',
  fxVol: 'Effects volume',
  radio: 'Radio volume',
};
/** Other words people type when they look for a setting. */
const ALSO = {
  quality: 'lag slow fast smooth performance graphics',
  fps: 'lag smooth battery heat hz',
  traffic: 'cars lag',
  tech: 'lag shadows blur reflections fog beams graphics',
  light: 'shine shiny glare bright dark glow bloom',
  style: 'pixel retro modern ps2',
  weather: 'rain snow fog storm hurricane',
  cityWeather: 'rain snow fog storm hurricane',
  hour: 'night day sunset time',
  cityHour: 'night day sunset time',
  place: 'map city coast desert route',
  damage: 'crash wreck',
  people: 'blood gore pedestrians',
  police: 'cops heat',
  skill: 'difficulty opponents ai',
  side: 'cops robbers',
  cars: 'unlock all',
  custom: 'unlock all customization customisation tuning parts paint wheels free showroom',
  lanes: 'lanes',
  preset: 'mode drift sport easy',
  steerHelp: 'assist easy',
  assist: 'easy',
  setups: 'tune power brakes grip suspension',
  keys: 'keyboard wasd arrows',
  look: 'camera mouse sensitivity',
  rumble: 'rumble phone gamepad',
  touch: 'phone thumb arrows',
  pedals: 'phone gas brake buttons',
  dead: 'gamepad controller',
  stick: 'gamepad controller sensitivity',
  hud: 'speedometer dials screen',
  hudSize: 'speedometer big small',
  gauge: 'speedometer cockpit',
  unit: 'mph kmh miles',
  shake: 'motion sick',
  vol: 'sound loud mute',
  radio: 'music sound',
  engineVol: 'sound',
  roadVol: 'sound rain wind',
  fxVol: 'sound crash',
};
/** The settings that answer to what was typed, the best first. Nothing typed: null. */
export const findSettings = typed => {
  const words = String(typed ?? '')
    .toLowerCase()
    .split(/[^a-z0-9/]+/)
    .filter(Boolean);
  if (!words.length) return null;
  const rank = k => {
    const name = PINS[k].toLowerCase().split(' '),
      more = [...(ALSO[k] || '').split(' '), k.toLowerCase()];
    let sum = 0;
    for (const w of words) {
      const r = name.some(n => n.startsWith(w)) ? 2 : more.some(n => n.startsWith(w)) ? 1 : 0;
      if (!r) return 0;
      sum += r;
    }
    return sum;
  };
  return Object.keys(PINS)
    .map(k => [k, rank(k)])
    .filter(q => q[1])
    .sort((a, b) => b[1] - a[1])
    .map(q => q[0]);
};
const MOST = 12,
  FIRST_SET = ['preset', 'light', 'quality', 'weather', 'vol', 'radio'];
/** What was saved as the player's set: known settings, each once. */
export const cleanPins = saved =>
  Array.isArray(saved) ? [...new Set(saved.filter(k => typeof k === 'string' && Object.hasOwn(PINS, k)))].slice(0, MOST) : [...FIRST_SET];
/** Puts a setting into the set, or takes it out. A full set stays as it is. */
export const pin = (pins, key) => (pins.includes(key) ? pins.filter(k => k !== key) : cleanPins([...pins, key]));
/** What is remembered but is not a setting: no reset touches it. */
export const KEPT = [
  'car',
  'paint',
  'station',
  'music',
  'drive',
  'km',
  'deeds',
  'purse',
  'dress',
  'career',
  'tapes',
  'channels',
  'courses',
  'best',
  'layoutSeen',
  'pins',
];
/** The controls that stand in the page itself, and the setting each one changes. */
export const FIELDS = {
  sHelp: 'steerHelp',
  sCurve: 'curveHelp',
  sAssist: 'assist',
  sCruise: 'cruise',
  sDead: 'dead',
  sStick: 'stick',
  sRumble: 'rumble',
  sLook: 'look',
  sTouch: 'touch',
  sPedals: 'pedals',
  sWide: 'wide',
  sPlace: 'place',
  sHour: 'hour',
  sWeather: 'weather',
  sLanes: 'lanes',
  sTraffic: 'traffic',
  sStyle: 'style',
  sQuality: 'quality',
  sFps: 'fps',
  sShake: 'shake',
  sHud: 'hud',
  sHudSize: 'hudSize',
  sGauge: 'gauge',
  sUnit: 'unit',
  sVol: 'vol',
  sRadio: 'radio',
  sEngineVol: 'engineVol',
  sRoadVol: 'roadVol',
  sFxVol: 'fxVol',
};
const FIRST = Object.fromEntries(Object.entries(CHOICES).map(([k, c]) => [k, c.first || Object.keys(c.list)[0]]));
/** still: the device asks for less motion. */
export function defaults({ still = false } = {}) {
  return {
    preset: 'cruise',
    ...PRESETS.cruise.assists,
    cruise: true,
    mine: null,
    setups: {},
    keys: defaultKeys(),
    dead: 0.12,
    stick: 1.6,
    rumble: 0.6,
    look: 1,
    touch: 'buttons',
    touchChosen: false,
    pedals: 'left',
    wide: true,
    place: 'route',
    hour: 'auto',
    weather: 'auto',
    lanes: 9,
    traffic: 1,
    ...FIRST,
    light: { ...MIXES.calm.values },
    style: 'auto',
    quality: 'auto',
    fps: 0,
    tech: still ? { motionBlur: false } : {},
    shake: !still,
    hud: 'full',
    hudSize: 1,
    gauge: 'auto',
    unit: 'kmh',
    vol: 0.8,
    radio: LEVELS.radio,
    engineVol: LEVELS.engine,
    roadVol: LEVELS.road,
    fxVol: LEVELS.effects,
    car: 'sedan',
    paint: 0,
    station: 'lowlight',
    music: null,
    drive: null,
    km: 0,
    deeds: cleanDeeds(null),
    purse: cleanPurse(null),
    dress: cleanDress(null),
    career: cleanCareer(null),
    tapes: cleanTapes(null),
    channels: [],
    courses: {},
    best: {},
    layoutSeen: true,
    pins: cleanPins(null),
  };
}
const RANGES = {
  steerHelp: [0, 1],
  curveHelp: [0, 1],
  dead: [0, 0.4],
  stick: [1, 3],
  rumble: [0, 1],
  look: [0.3, 2],
  traffic: [0, 1.8],
  lanes: [2, 9],
  hudSize: [0.7, 1.5],
  vol: [0, 1],
  radio: [0, 1.2],
  engineVol: [0, 1.2],
  roadVol: [0, 1.2],
  fxVol: [0, 1.2],
  km: [0, 1e9],
};
const ONE_OF = { hud: ['full', 'minimal', 'off'], unit: ['kmh', 'mph'], fps: [0, 30, 60], gauge: ['auto', 'classic', 'digital', 'modern'] };
const table = o => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});
/** Settings that are safe to play with, from whatever was saved. lists: what exists in the game: { car, place, hour, weather, style, station, paints }. */
export function cleanSettings(saved, { still = false, paints = 1, ...lists } = {}) {
  const old = table(saved),
    usual = defaults({ still }),
    S = { ...usual };
  for (const [k, [lo, hi]] of Object.entries(RANGES)) if (Number.isFinite(old[k])) S[k] = Math.min(hi, Math.max(lo, old[k]));
  S.lanes = Math.round(S.lanes);
  for (const k of ['assist', 'cruise', 'wide', 'shake']) if (typeof old[k] === 'boolean') S[k] = old[k];
  for (const [k, list] of Object.entries({ ...ONE_OF, ...lists, ...Object.fromEntries(Object.entries(CHOICES).map(([c, v]) => [c, Object.keys(v.list)])) }))
    if (list.includes(old[k])) S[k] = old[k];
  S.quality = cleanMode(old.quality);
  S.setups = cleanSetup(old.setups);
  S.light = cleanLight(old.light);
  S.deeds = cleanDeeds(old.deeds);
  S.purse = cleanPurse(old.purse);
  S.dress = cleanDress(old.dress);
  S.career = cleanCareer(old.career, old.deeds ? { km: S.km, deeds: S.deeds } : null);
  S.tapes = cleanTapes(old.tapes);
  S.channels = cleanChannels(old.channels);
  if (!isOpen(S.car, S.deeds, S.cars === 'all')) S.car = usual.car;
  S.paint = Number.isInteger(old.paint) && old.paint >= 0 && old.paint < paints ? old.paint : 0;
  // Effects. An older version kept motion blur as a setting of its own.
  S.tech = cleanTech(old.tech);
  if (S.tech.motionBlur === undefined && (old.motion === false || (still && old.motion !== true))) S.tech.motionBlur = false;
  // Driving help. From before there were presets, own values stay the player's own.
  S.preset = old.preset === undefined ? (old.steerHelp !== undefined || old.assist === false ? 'own' : usual.preset) : cleanPreset(old.preset);
  if (S.preset !== 'own') Object.assign(S, PRESETS[S.preset].assists);
  else for (const id in PRESETS) if (!PRESETS[id].times && Object.entries(PRESETS[id].assists).every(([a, v]) => S[a] === v)) S.preset = id;
  const m = table(old.mine);
  S.mine = [m.steerHelp, m.curveHelp].every(Number.isFinite)
    ? { steerHelp: Math.min(1, Math.max(0, m.steerHelp)), curveHelp: Math.min(1, Math.max(0, m.curveHelp)), assist: !!m.assist }
    : null;
  S.touch = touchChoice(old);
  S.touchChosen = old.touchChosen === true;
  S.pedals = pedalChoice(old);
  // A player who never changed the first version's keys moves to the modern layout.
  const keys = mapKey(old.keys),
    first = LAYOUTS.classic.keys,
    untouched = Object.keys(table(keys)).length && Object.keys(ACTIONS).every(a => keys[a] === undefined || keys[a] === first[a]);
  S.keys = loadKeys(!old.layoutSeen && untouched ? null : keys);
  S.drive = loadDrive(old.drive, { modes: ['journey', 'trance'], cars: lists.car || [] });
  const some = (o, ok) => Object.fromEntries(Object.entries(table(o)).filter(([, v]) => ok(v)));
  S.courses = some(old.courses, v => Number.isInteger(v) && Math.abs(v) < 1e6);
  S.best = some(old.best, v => Number.isFinite(v) && v > 0);
  S.pins = cleanPins(old.pins);
  const own = table(old.music);
  S.music = typeof own.link === 'string' && own.link ? { link: own.link.slice(0, 500), name: String(own.name ?? '').slice(0, 60) } : null;
  return S;
}
/** Puts one page back to the usual. The others stay as they are. */
export function resetPage(S, page, o) {
  const usual = defaults(o);
  for (const k of PAGES[page]?.keys || []) S[k] = usual[k];
  return S;
}
