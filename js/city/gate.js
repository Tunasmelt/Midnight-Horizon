// The light of a gate: a tall column of light that fades towards its top. The numbers here and the shader say the same.
export const TALL = 46,
  WIDE = 11;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  step = (a, b, x) => {
    const t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
/** How bright the column is at height y, turn u (0..1) round it and a moment in time. */
export function gateLight(y, u = 0, time = 0) {
  const up = clamp(1 - y / TALL);
  let a = up ** 2.4 * 0.34 + step(1.4, 0, Math.abs(y - 1)) * 0.5;
  a *= 0.75 + 0.25 * Math.sin(u * 75.4 + time * 3);
  return a + step(0.93, 1, Math.sin(y * 0.7 - time * 4)) * 0.1 * up;
}
export const GATE_VERTEX = 'varying float vY;varying vec2 vU;void main(){vY=position.y;vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
// `up` never goes below zero: between two pixels at the top edge vY can be a little over the height, and a negative number has no power.
export const GATE_FRAGMENT = `uniform vec3 uC;uniform float uTime,uK;varying float vY;varying vec2 vU;
void main(){
  float up=clamp(1.-vY/${TALL}.,0.,1.);
  float a=pow(up,2.4)*.34+smoothstep(1.4,.0,abs(vY-1.))*.5;
  a*=.75+.25*sin(vU.x*75.4+uTime*3.);
  a+=smoothstep(.93,1.,sin(vY*.7-uTime*4.))*.10*up;
  gl_FragColor=vec4(uC*a*uK*1.6,1.);
}`;
