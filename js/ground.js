// The ground's own rules: how the beach falls to the sea, how far a wave runs up it, and how traffic wears the snow. Pure numbers; the shaders ask the same with GROUND_GLSL.
const clamp = v => Math.min(1, Math.max(0, v)),
  ease = (a, b, v) => {
    const t = clamp((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
/** The height of the sea when it is still. */
export const SEA = -3.4;
/** The beach, ax metres from the road's edge: a dry shelf, a gentle slope into the water, then the sea floor drops away. */
const TOP = -1.3,
  SLOPE = 0.1,
  FROM = 13;
export const beachAt = ax => TOP - SLOPE * Math.max(0, ax - FROM) - 9.5 * ease(50, 120, ax);
/** Where the still water's edge lies. */
export const EDGE = FROM + (TOP - SEA) / SLOPE;
/** How many metres a wave runs up the beach at this moment: a new one every few seconds, big ones now and then, never all along the shore at once. */
/** The road's numbers start again every 4096 m and the clock every hour, so every rhythm fits a whole number of times. */
const K = (Math.PI * 2) / 4096,
  HOUR = (Math.PI * 2) / 3600,
  BEAT = 298 * HOUR,
  SLOW = 178 * HOUR;
export const washAt = (s, t) => {
  const a = 0.5 + 0.5 * Math.sin(t * BEAT + Math.sin(s * 8 * K) * 2.2 + s * 3 * K),
    b = 0.5 + 0.5 * Math.sin(t * SLOW + s * 14 * K + 1.7);
  return 5.2 * a * a * (0.45 + 0.55 * b);
};
/** Where the water's edge is, in metres from the road's edge. */
export const edgeAt = (s, t) => EDGE - washAt(s, t);
/** How far the snow in one lane has been driven away, 0 to 1. Every lane has its own rhythm. */
export const wear = (lane, s) => {
  const q = lane * 2.399963,
    a = Math.sin(s * (4 + (lane % 3)) * K + q * 2.1),
    b = Math.sin(s * 11 * K + q * 5.3);
  return ease(-0.75, 0.95, a * 0.8 + b * 0.42);
};
const f = v => v.toFixed(8);
export const GROUND_GLSL = `
#define EDGE ${f(EDGE)}
float washTurn(float s,float t){return t*${f(BEAT)}+sin(s*${f(8 * K)})*2.2+s*${f(3 * K)};}
float beachAt(float ax){return ${f(TOP)}-${f(SLOPE)}*max(0.,ax-${f(FROM)})-9.5*smoothstep(50.,120.,ax);}
float washAt(float s,float t){float a=.5+.5*sin(washTurn(s,t)),b=.5+.5*sin(t*${f(SLOW)}+s*${f(14 * K)}+1.7);return 5.2*a*a*(.45+.55*b);}
`;
export const WEAR_GLSL = `
float wearAt(float lane,float s){float q=lane*2.399963,a=sin(s*(4.+mod(lane,3.))*${f(K)}+q*2.1),b=sin(s*${f(11 * K)}+q*5.3);return smoothstep(-.75,.95,a*.8+b*.42);}
`;
