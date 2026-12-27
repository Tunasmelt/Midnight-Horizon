// Gusts: how hard the wind pushes at a moment, and what that does to a car. Pure numbers.
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** Only wind stronger than this pushes cars. */
const STRONG = 1.2;
/** The push at t seconds, -1 to 1: plus is to the right (east). Its rhythms never meet again, so no two gusts are alike. */
export function gust(t, wind, covered = false) {
  if (covered || !(wind > STRONG)) return 0;
  const swell = Math.max(0, Math.sin(t * 0.83 + 1.1 * Math.sin(t * 0.217))) ** 1.6;
  const flutter = 0.16 * Math.sin(t * 2.9 + Math.sin(t * 0.71)) * swell;
  const side = Math.tanh(2.2 * (Math.sin(t * 0.0931 + 0.9) + 0.35));
  return clamp((swell * (0.72 + 0.26 * Math.sin(t * 0.391 + 2)) + flutter) * side * Math.min(1, (wind - 1) / 0.8), -1, 1);
}
/** Metres a second a gust carries a car sideways. A tall car catches more of it. */
export const shove = (g, car) => g * clamp(0.3 + 0.62 * (car?.tall ?? 0.6), 0.3, 0.95);
