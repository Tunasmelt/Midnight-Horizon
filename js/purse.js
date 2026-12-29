// Money and what it buys for each car. Money is only ever earned or spent on something: nothing takes it away. Pure numbers and words.
const MOST = 9999999;
/** What the paint shop fits to a car. look: seen on the car. Those that say more than looks are felt while driving, alone. level: from when on one can buy it. */
export const PARTS = {
  stripes: { name: 'Stripes', price: 250, look: 1, say: 'Two of them, nose to tail' },
  lamps: { name: 'Roof lamps', price: 400, look: 1, say: 'Four round ones, they light up' },
  wing: { name: 'Wing', price: 600, look: 1, say: 'Big, on the boot' },
  glow: { name: 'Underglow', price: 900, look: 1, say: 'Light on the road below you' },
  tyres: { name: 'Soft tyres', price: 800, say: 'More grip in Downtown' },
  tank: { name: 'Big NOS tank', price: 1100, say: 'Half as much again' },
  engine: { name: 'Engine work', price: 1600, say: 'More pull and a higher top speed' },
  plates: { name: 'Thick doors', price: 1300, say: 'Takes more before it is wrecked' },
  splitter: { name: 'Front splitter', price: 700, level: 2, look: 1, say: 'Holds the nose down: more grip and bite' },
  pipes: { name: 'Twin pipes', price: 650, level: 2, look: 1, say: 'NOS fills up faster, and the flame is longer' },
  low: { name: 'Lowered springs', price: 900, level: 3, look: 1, say: 'Sits lower and leans less' },
  rack: { name: 'Roof rack', price: 500, level: 3, look: 1, say: 'Deliveries pay a quarter more' },
  scoop: { name: 'Bonnet scoop', price: 1200, level: 4, look: 1, say: 'More air, more pull' },
  bar: { name: 'Bull bar', price: 1000, level: 5, look: 1, say: 'Shoves others aside, and the nose bends less' },
  wide: { name: 'Wide wheels', price: 1500, level: 6, look: 1, say: 'More grip, steadier in a slide' },
};
/** What the places on the street take for their work. Whoever has less pays what he has. */
export const PRICES = { fuel: 30, wash: 15, paint: 120 };
const isTable = o => !!o && typeof o === 'object' && !Array.isArray(o);
/** Saved money can be old or damaged. cars: { sedan: { wing: true } }, false for a part that was bought and taken off. */
export function cleanPurse(saved, ids = null) {
  const s = isTable(saved) ? saved : {},
    out = {
      cash: Number.isFinite(s.cash) && s.cash > 0 ? Math.min(MOST, Math.floor(s.cash)) : 0,
      jobs: Number.isInteger(s.jobs) && s.jobs > 0 ? s.jobs : 0,
      cars: {},
    };
  for (const [id, own] of Object.entries(isTable(s.cars) ? s.cars : {})) {
    if (!isTable(own) || (ids ? !ids.includes(id) : !/^[a-z]{2,12}$/.test(id))) continue;
    const kept = Object.fromEntries(Object.keys(PARTS).flatMap(k => (typeof own[k] === 'boolean' ? [[k, own[k]]] : [])));
    if (Object.keys(kept).length) out.cars[id] = kept;
  }
  return out;
}
export const pay = (purse, n) => {
  if (n > 0 && Number.isFinite(n)) purse.cash = Math.min(MOST, purse.cash + Math.round(n));
  return purse.cash;
};
/** Takes the price, or what there is. Gives back what was paid. */
export const charge = (purse, n) => {
  const paid = Math.min(purse.cash, Math.max(0, Math.round(n) || 0));
  purse.cash -= paid;
  return paid;
};
export const owns = (purse, car, part) => purse.cars[car]?.[part] !== undefined;
export const fitted = (purse, car) => Object.keys(PARTS).filter(k => purse.cars[car]?.[k]);
/** Buys a part and fits it; one that is owned already is taken off or put back for nothing. free: everything is open and costs nothing. Gives 'bought', 'on', 'off' or 'poor'. */
export function press(purse, car, part, free = false) {
  const P = PARTS[part];
  if (!P) return '';
  if (owns(purse, car, part)) return (purse.cars[car][part] = !purse.cars[car][part]) ? 'on' : 'off';
  if (!free && purse.cash < P.price) return 'poor';
  if (!free) purse.cash -= P.price;
  (purse.cars[car] ||= {})[part] = true;
  return 'bought';
}
/** The setup of a car with its parts. */
const TUNE = {
  engine: { power: 1.14, top: 1.07 },
  tyres: { grip: 1.08, brakes: 1.08 },
  splitter: { grip: 1.03, brakes: 1.05 },
  low: { springs: 1.3, steering: 1.06 },
  scoop: { power: 1.1 },
  wide: { grip: 1.05, steering: 1.04 },
};
export function tuned(setup, on) {
  const out = { ...setup };
  for (const k of on) for (const [v, by] of Object.entries(TUNE[k] || {})) out[v] *= by;
  return out;
}
/** What parts do that no setup can say: how heavy the car is in a shove, how tough, how fast NOS comes back and lasts, and what a delivery pays. */
export const extras = on => ({
  shove: on.includes('bar') ? 1.35 : 1,
  tough: (on.includes('plates') ? 1.35 : 1) * (on.includes('bar') ? 1.12 : 1),
  fills: on.includes('pipes') ? 1.5 : 1,
  lasts: on.includes('tank') ? 1.5 : 1,
  bags: on.includes('rack') ? 1.25 : 1,
});
/** May this part be bought at this level? */
export const reached = (part, level) => (PARTS[part]?.level || 1) <= level;
export const money = n => `$${Math.round(n).toLocaleString('en-US')}`;
