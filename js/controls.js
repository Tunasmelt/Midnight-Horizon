// What the player can do, which key does it, and how a gamepad stick is read. No page access, so it can be tested.
/** Each action: [label, group, default key]. */
export const ACTIONS = {
  go: ['Accelerate', 'Driving', 'KeyW'],
  brake: ['Brake and reverse', 'Driving', 'KeyS'],
  left: ['Steer left', 'Driving', 'KeyA'],
  right: ['Steer right', 'Driving', 'KeyD'],
  hand: ['Handbrake', 'Driving', 'Space'],
  horn: ['Horn', 'Driving', 'KeyH'],
  view: ['Change view', 'Looking', 'KeyC'],
  lookLeft: ['Look left', 'Looking', 'KeyQ'],
  lookRight: ['Look right', 'Looking', 'KeyE'],
  lookBack: ['Look back', 'Looking', 'KeyX'],
  photo: ['Hide everything', 'Looking', 'KeyP'],
  console: ['Car console', 'Car', 'Tab'],
  lights: ['Headlights', 'Car', 'KeyL'],
  hazard: ['Hazard lights', 'Car', 'KeyK'],
  blinkLeft: ['Left indicator', 'Car', 'Comma'],
  blinkRight: ['Right indicator', 'Car', 'Period'],
  wipers: ['Wipers', 'Car', 'KeyF'],
  defog: ['Defog', 'Car', 'KeyB'],
  nextStation: ['Next station', 'Radio', 'KeyR'],
  prevStation: ['Previous station', 'Radio', 'KeyT'],
  radio: ['Radio on or off', 'Radio', 'KeyM'],
  louder: ['Louder', 'Radio', 'BracketRight'],
  quieter: ['Quieter', 'Radio', 'BracketLeft'],
  modern: ['Modern', 'Art style', 'Digit1'],
  soft: ['Soft pixels', 'Art style', 'Digit2'],
  ps2: ['PS2', 'Art style', 'Digit3'],
  sixteen: ['16-bit', 'Art style', 'Digit4'],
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

/** Stick position to steering: nothing inside the dead zone, then a smooth rise to full. Higher curves are gentler near the middle. */
export function shapeStick(x, dead, curve) {
  const size = Math.min(1, Math.abs(x));
  if (size <= dead) return 0;
  return Math.sign(x) * ((size - dead) / (1 - dead)) ** curve;
}

const NAMES = { Space: 'Space', Tab: 'Tab', Escape: 'Esc', Comma: ',', Period: '.', BracketLeft: '[', BracketRight: ']', Backquote: '`', Slash: '/', Semicolon: ';', Quote: "'", Minus: '-', Equal: '=', Backslash: '\\', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', ShiftLeft: 'Left Shift', ShiftRight: 'Right Shift', Enter: 'Enter', Backspace: 'Backspace' };
export const keyName = code => NAMES[code] || code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');

// Stubs: written after the acceptance tests are recorded.
export const LAYOUTS = {};
export const layoutOf = () => undefined;
export const loadDrive = () => undefined;
export const dragSteer = () => NaN;
