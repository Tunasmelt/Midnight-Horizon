// What builds up on the windscreen in each place, and what clears it. No graphics here.
export const MARKS = ['dust', 'salt', 'grime', 'pollen', 'bugs', 'mist', 'frost', 'snow'];
const none = () => Object.fromEntries(MARKS.map(k => [k, 0]));
export const glassFor = () => none();
export class Glass { constructor() { this.all = none(); this.swept = none(); } go() {} snap() {} step() {} middle() { return 0; } }
