// Small tools for the page itself.
/** A star, drawn so that it looks the same everywhere. */
export const starIcon = () => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'),
    p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  p.setAttribute('d', 'M12 3.6l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 17l-5.2 2.7 1-5.8L3.500 9.800l5.900-.9z');
  s.append(p);
  return s;
};
export const $ = id => document.getElementById(id),
  el = (t, c, h) => {
    const e = document.createElement(t);
    if (c) e.className = c;
    if (h != null) e.textContent = h;
    return e;
  };
/** A row with a slider: its name, what each end means, and its value. what: {name, low, high}. */
export const slider = what => {
  const l = el('label', 'row'),
    b = el('b', 0, what.name),
    c = el('span', 'ctl'),
    i = el('input'),
    o = el('output');
  i.type = 'range';
  b.append(el('small', 0, `${what.low} to ${what.high.toLowerCase()}`));
  c.append(i, o);
  l.append(b, c);
  return { l, i, o };
};
