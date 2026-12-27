// The techniques: what they are called, which are on, and what a light graphics mode goes without. Pure numbers.
export const TECHS = {
  reflections: { name: 'Wet road reflections', on: true },
  bloom: { name: 'Bloom', on: true },
  grading: { name: 'Colour grade', on: true },
  tonemap: { name: 'Film tone curve', on: true },
  beams: { name: 'Lamp beams', on: true },
  shadows: { name: 'Soft shadows', on: true },
  shafts: { name: 'Sun shafts', on: true },
  glassRain: { name: 'Rain on glass', on: true },
  glassMarks: { name: 'Dust, salt and frost on glass', on: true },
  wheelBlur: { name: 'Wheel blur', on: true },
  tyreMarks: { name: 'Tyre marks and smoke', on: true },
  particles: { name: 'Rain and snow', on: true },
  fog: { name: 'Haze', on: true },
  motionBlur: { name: 'Motion blur', on: true },
  occlusion: { name: 'Soft dark in corners', on: true, costly: true },
  headBeams: { name: 'Headlight beams in the air', on: true },
  snowGlow: { name: 'Light through snow', on: true },
  caustics: { name: 'Light on the sea floor', on: true, costly: true },
  rayFog: { name: 'Depth in lit fog', on: true, costly: true },
};
/** Graphics levels that go without the costly ones, whatever anybody chose. */
const LIGHT = ['performance', 'lowest'];
/** What the player switched by hand, from saved settings: known names with a plain yes or no. */
export function cleanTech(saved) {
  return saved && typeof saved === 'object' && !Array.isArray(saved)
    ? Object.fromEntries(Object.entries(saved).filter(([k, v]) => Object.hasOwn(TECHS, k) && typeof v === 'boolean'))
    : {};
}
/** 1 or 0 for every technique on this graphics level. own: what the player switched by hand. */
export function techFor(level, own = {}) {
  return Object.fromEntries(Object.entries(TECHS).map(([k, t]) => [k, t.costly && LIGHT.includes(level) ? 0 : +(own[k] ?? t.on)]));
}
