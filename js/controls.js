// What the player can do, which key does it, and how a gamepad stick is read. No page access, so it can be tested.
/** Each action: [label, group, default key]. */
export const ACTIONS = {
  go: ['Accelerate', 'Driving', 'KeyW'],
  brake: ['Brake and reverse', 'Driving', 'KeyS'],
  left: ['Steer left', 'Driving', 'KeyA'],
  right: ['Steer right', 'Driving', 'KeyD'],
  hand: ['Handbrake', 'Driving', 'Space'],
  nos: ['NOS', 'Driving', 'ShiftLeft'],
  horn: ['Horn', 'Driving', 'KeyH'],
  recover: ['Back on the road', 'Driving', 'KeyR'],
  autodrive: ['Auto drive', 'Driving', 'KeyT'],
  preset: ['Next driving preset', 'Driving', 'KeyY'],
  view: ['Change view', 'Looking', 'KeyV'],
  map: ['Map of Downtown', 'Looking', 'KeyM'],
  lookLeft: ['Look left', 'Looking', 'KeyQ'],
  lookRight: ['Look right', 'Looking', 'KeyE'],
  lookBack: ['Look back', 'Looking', 'KeyC'],
  photo: ['Replay and photos', 'Looking', 'KeyP'],
  console: ['Car console', 'Car', 'Tab'],
  lights: ['Headlights', 'Car', 'KeyL'],
  hazard: ['Hazard lights', 'Car', 'KeyK'],
  blinkLeft: ['Left indicator', 'Car', 'KeyZ'],
  blinkRight: ['Right indicator', 'Car', 'KeyX'],
  wipers: ['Wipers', 'Car', 'KeyF'],
  defog: ['Defog', 'Car', 'KeyB'],
  nextTrack: ['Next track', 'Radio', 'KeyN'],
  nextStation: ['Next station', 'Radio', 'Period'],
  prevStation: ['Previous station', 'Radio', 'Comma'],
  radio: ['Radio on or off', 'Radio', 'KeyJ'],
  louder: ['Louder', 'Radio', 'Equal'],
  quieter: ['Quieter', 'Radio', 'Minus'],
  modern: ['Modern', 'Art style', 'Digit1'],
  soft: ['Soft pixels', 'Art style', 'Digit2'],
  ps2: ['PS2', 'Art style', 'Digit3'],
  sixteen: ['16-bit', 'Art style', 'Digit4'],
  fullscreen: ['Full screen', 'Game', 'KeyO'],
  debug: ['Debug menu', 'Game', 'F2'],
  pause: ['Pause', 'Game', 'Escape'],
};
/** The arrow keys also drive, unless the player gives them another action. */
export const ARROWS = { go: 'ArrowUp', brake: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };

export const defaultKeys = () => Object.fromEntries(Object.entries(ACTIONS).map(([id, a]) => [id, a[2]]));

export function actionFor(keys, code) {
  if (code === 'Escape') return 'pause';
  return Object.keys(ACTIONS).find(id => keys[id] === code) || Object.keys(ARROWS).find(id => ARROWS[id] === code) || null;
}

/** Gives an action a key. If another action has it, the two swap. Escape always pauses. */
export function bindKey(keys, action, code) {
  if (!Object.hasOwn(ACTIONS, action) || action === 'pause' || !code || code === 'Escape') return { ...keys };
  const other = Object.keys(ACTIONS).find(id => id !== action && keys[id] === code);
  const next = { ...keys, [action]: code };
  if (other) next[other] = keys[action];
  return next;
}

/** Saved keys, one at a time, so a damaged entry can't spoil the rest. */
export function loadKeys(saved) {
  let keys = defaultKeys();
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return keys;
  for (const [action, code] of Object.entries(saved)) if (typeof code === 'string' && keys[action] !== code) keys = bindKey(keys, action, code);
  return keys;
}

/** The keys from before there was a map used M for the radio. Whoever never changed that gets M for the map; a key chosen by hand stays. */
export function mapKey(saved) {
  if (!saved || typeof saved !== 'object' || Array.isArray(saved) || saved.map !== undefined || saved.radio !== 'KeyM') return saved;
  const used = new Set(
    Object.entries(saved)
      .filter(([k]) => k !== 'radio')
      .map(([, code]) => code),
  );
  return { ...saved, map: 'KeyM', radio: ['KeyJ', 'KeyG', 'KeyI', 'KeyU', 'Digit0'].find(k => !used.has(k)) };
}

/** Stick position to steering: nothing inside the dead zone, then a smooth rise to full. Higher curves are gentler near the middle. */
export function shapeStick(x, dead, curve) {
  const size = Math.min(1, Math.abs(x));
  if (size <= dead) return 0;
  return Math.sign(x) * ((size - dead) / (1 - dead)) ** curve;
}

const NAMES = {
  Space: 'Space',
  Tab: 'Tab',
  Escape: 'Esc',
  Comma: ',',
  Period: '.',
  BracketLeft: '[',
  BracketRight: ']',
  Backquote: '`',
  Slash: '/',
  Semicolon: ';',
  Quote: "'",
  Minus: '-',
  Equal: '=',
  Backslash: '\\',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  ShiftLeft: 'Left Shift',
  ShiftRight: 'Right Shift',
  Enter: 'Enter',
  Backspace: 'Backspace',
};
export const keyName = code => NAMES[code] || code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');

/** Ready-made sets of keys. Modern is what a new player gets. */
export const LAYOUTS = {
  modern: { name: 'Modern', note: 'Everything within reach of W A S D', keys: defaultKeys() },
  classic: {
    name: 'Classic',
    note: 'The keys from the first version',
    keys: {
      ...defaultKeys(),
      view: 'KeyC',
      lookBack: 'KeyX',
      blinkLeft: 'Comma',
      blinkRight: 'Period',
      nextStation: 'KeyR',
      prevStation: 'KeyT',
      louder: 'BracketRight',
      quieter: 'BracketLeft',
      recover: 'KeyG',
      autodrive: 'KeyY',
      preset: 'KeyU',
    },
  },
  left: {
    name: 'Right hand on the arrows',
    note: 'Drive with the arrow keys, everything else around them',
    keys: {
      ...defaultKeys(),
      go: 'ArrowUp',
      brake: 'ArrowDown',
      left: 'ArrowLeft',
      right: 'ArrowRight',
      hand: 'ShiftRight',
      horn: 'Enter',
      recover: 'Backspace',
      view: 'Slash',
      lookLeft: 'Semicolon',
      lookRight: 'Quote',
      lookBack: 'KeyL',
      lights: 'KeyJ',
      blinkLeft: 'BracketLeft',
      blinkRight: 'BracketRight',
      autodrive: 'KeyU',
      preset: 'KeyI',
      radio: 'KeyG',
    },
  },
};
/** The layout these keys match, or null when the player has made their own. */
export const layoutOf = keys => Object.keys(LAYOUTS).find(id => Object.keys(ACTIONS).every(a => LAYOUTS[id].keys[a] === keys[a])) || null;

/** The last drive, or null if anything in it is damaged. */
export function loadDrive(d, { modes, cars }) {
  if (!d || typeof d !== 'object' || !modes.includes(d.mode) || !cars.includes(d.car)) return null;
  const ok = v => Number.isFinite(v) && v >= 0;
  return ok(d.s) && ok(d.lane) && ok(d.km) ? { mode: d.mode, car: d.car, s: d.s, lane: d.lane, km: d.km, ...(d.last === true && { last: true }) } : null;
}

/** A thumb dragged sideways, as steering. Gentle near the middle, full at `reach` pixels. */
export function dragSteer(dx, reach) {
  const x = Math.min(1, Math.abs(dx) / reach);
  return x ? Math.sign(dx) * x ** 1.35 : 0;
}
