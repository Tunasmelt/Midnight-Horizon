// Money and what it buys for each car. Money is only ever earned or spent on something: nothing takes it away. Pure numbers and words.
const MOST = 9999999;
/** What the paint shop fits to a car. look: seen on the car; tune: felt in Downtown, alone. */
export const PARTS = {
  stripes: { name: 'Stripes', price: 250, look: 1, say: 'Two of them, nose to tail' },
  lamps: { name: 'Roof lamps', price: 400, look: 1, say: 'Four round ones, they light up' },
  wing: { name: 'Wing', price: 600, look: 1, say: 'Big, on the boot' },
  glow: { name: 'Underglow', price: 900, look: 1, say: 'Light on the road below you' },
  tyres: { name: 'Soft tyres', price: 800, say: 'More grip in Downtown' },
  tank: { name: 'Big NOS tank', price: 1100, say: 'Half as much again' },
  engine: { name: 'Engine work', price: 1600, say: 'More pull and a higher top speed' },
  plates: { name: 'Thick doors', price: 1300, say: 'Takes more before it is wrecked' },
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
/** Buys a part and fits it; one that is owned already is taken off or put back for nothing. Gives 'bought', 'on', 'off' or 'poor'. */
export function press(purse, car, part) {
  const P = PARTS[part];
  if (!P) return '';
  if (owns(purse, car, part)) return (purse.cars[car][part] = !purse.cars[car][part]) ? 'on' : 'off';
  if (purse.cash < P.price) return 'poor';
  purse.cash -= P.price;
  (purse.cars[car] ||= {})[part] = true;
  return 'bought';
}
/** The setup of a car with its parts. */
export const tuned = (setup, on) => ({
  ...setup,
  ...(on.includes('engine') && { power: setup.power * 1.14, top: setup.top * 1.07 }),
  ...(on.includes('tyres') && { grip: setup.grip * 1.08, brakes: setup.brakes * 1.08 }),
});
export const money = n => `$${Math.round(n).toLocaleString('en-US')}`;
