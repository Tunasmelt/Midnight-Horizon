// Rubber and snow tracks the player car's tyres leave on the road.
import * as THREE from 'three';
import { G, ROAD, BEND_GLSL } from './core.js';

const QUADS = 9000,
  STEP = 0.3,
  LONG = 3,
  BENT = 0.006,
  LIFE = 45;

/** How fast snow fills a track, against the clock: hardly at all under a clear sky, twice as fast in a heavy fall. fall: 0 to 1. */
export const filling = fall => 0.2 + 1.9 * Math.min(1, Math.max(0, fall));

export class Marks {
  constructor(scene) {
    const g = new THREE.BufferGeometry(),
      index = [];
    this.pos = new THREE.BufferAttribute(new Float32Array(QUADS * 12), 3);
    // side across the tyre, strength (below zero in snow), time it was made
    this.info = new THREE.BufferAttribute(new Float32Array(QUADS * 12), 3);
    for (const a of [this.pos, this.info]) a.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < QUADS; i++) index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2);
    g.setAttribute('position', this.pos);
    g.setAttribute('info', this.info);
    g.setIndex(index);
    this.own = {
      uNow: { value: 0 },
      uFill: { value: 0 },
      uInk: { value: new THREE.Vector3(0.012, 0.012, 0.014) },
      uSnowInk: { value: new THREE.Vector3(0.07, 0.075, 0.085) },
    };
    // The road is bent in the shader, so the marks have to bend with it, point by point.
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: { ...G, ...this.own },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexShader: `${BEND_GLSL}attribute vec3 info;varying vec3 vI;varying float vD;varying vec2 vG;uniform float uNow,uFill;varying float vAge;void main(){vG=position.xz;vAge=info.y<0.?uFill-info.z:uNow-info.z;vec4 p=modelMatrix*vec4(position,1.);vD=length(p.xz);p.xy+=bendOff(-p.z);vI=info;gl_Position=projectionMatrix*viewMatrix*p;gl_Position.z-=.0003*gl_Position.w;}`,
        fragmentShader: `varying vec3 vI;varying float vD;varying vec2 vG;varying float vAge;uniform vec3 uInk,uSnowInk;uniform float uNight;void main(){float a=abs(vI.y)*smoothstep(1.,.55,abs(vI.x))*(.82+.18*sin(vI.x*19.))*smoothstep(${LIFE}.,${LIFE - 14}.,vAge)*smoothstep(260.,120.,vD);if(a<.004)discard;if(vI.y>0.){gl_FragColor=vec4(uInk,a*.78);return;}
        // In snow the tyre presses a groove: tread at the bottom, and a pushed-up edge on both sides that catches the light.
        float e=abs(vI.x),bars=smoothstep(-.25,.35,sin((vG.x+vG.y)*31.+e*5.))*smoothstep(60.,14.,vD),rim=smoothstep(.62,.8,e)*smoothstep(1.,.86,e);vec3 c=mix(uSnowInk*(1.6+2.2*bars),vec3(.6,.65,.74)*(vI.x>0.?1.1:.8),rim);gl_FragColor=vec4(c*(1.-.72*uNight),max(a*(.72-.22*bars),rim*abs(vI.y)*.26*smoothstep(${LIFE}.,${LIFE - 14}.,vAge)*smoothstep(140.,60.,vD)));}`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.mesh.visible = false;
    scene.add(this.mesh);
    // After a clean-up the card needs every mark again, not only the newest ones.
    this.whole = true;
    this.mesh.onAfterRender = () => {
      this.whole = false;
    };
    this.next = 0;
    this.last = {};
    this.from = 0;
    this.until = 0;
  }

  /** How much is left of a snow track laid at a moment of the filling clock, 0 to 1. */
  left(at) {
    return Math.min(1, Math.max(0, (LIFE - (this.own.uFill.value - at)) / 14));
  }

  /** A clean road, for a new drive. */
  clear() {
    this.wipe(0);
    this.mesh.visible = false;
  }

  /** The car was set down somewhere else: the next mark does not join the last one. */
  lift() {
    this.last = {};
  }

  wipe(s) {
    this.until = 0;
    this.from = s;
    this.lift();
    this.info.array.fill(0);
    this.sendAll();
  }

  sendAll() {
    this.whole = true;
    for (const a of [this.pos, this.info]) {
      a.clearUpdateRanges();
      a.needsUpdate = true;
    }
  }

  /** Counts from here on, so numbers stay small on a long drive. Marks on the road stay where they are. */
  shift(s) {
    const P = this.pos.array,
      by = s - this.from;
    for (let i = 2; i < P.length; i += 3) P[i] += by;
    this.from = s;
    this.sendAll();
  }

  /** Where the tyres are now. wheels: { FL: { s, x, a, w }, ... }, with `a` the strength of the mark and `w` its width. */
  update(dt, s, wheels, snow, fall = 0.42) {
    const now = (this.own.uNow.value += dt);
    this.own.uFill.value += dt * filling(fall);
    const gone = this.until && this.until < now;
    const far = Math.abs(s - this.from);
    if (gone || (!this.until && far > 400)) this.wipe(s);
    else if (far > 20000) this.shift(s);
    this.mesh.position.z = s - this.from;
    for (const k in wheels) {
      const to = wheels[k],
        was = this.last[k];
      if (!was || Math.hypot(to.s - was.s, to.x - was.x) > 5) {
        this.last[k] = { ...to };
        continue;
      }
      const ds = to.s - was.s,
        dx = to.x - was.x,
        far = Math.hypot(ds, dx);
      if (far < STEP) continue;
      const kind = snow > 0.05 ? -1 : 1,
        nx = ds / far,
        ns = -dx / far;
      if (!(to.a > 0.03 || was.a > 0.03)) {
        this.last[k] = { ...to, nx, ns };
        continue;
      }
      // On a straight line the last piece grows instead of a new one being laid, so the store lasts much longer.
      const o = was.open,
        same =
          o &&
          o.kind === kind &&
          Math.hypot(to.s - o.from.s, to.x - o.from.x) < LONG &&
          Math.abs(nx * o.ns - ns * o.nx) < BENT &&
          Math.abs(to.a - o.from.a) < 0.1;
      const open = same ? o : { from: was, nx, ns, kind, at: this.next };
      if (!same) this.next = (this.next + 1) % QUADS;
      this.lay(open.at, open.from, to, nx, -ns, now, kind, same);
      this.last[k] = { ...to, nx, ns, open };
    }
    this.mesh.visible = this.until > now;
  }

  lay(i, was, to, along, side, now, kind, grown) {
    const P = this.pos.array,
      I = this.info.array,
      w = to.w / 2,
      y = ROAD.top + 0.012 + (to.y || 0);
    // Each piece starts across the end of the one before, so a curved mark has no gaps.
    const across = [
      [was, was.nx ?? along, was.ns ?? -side],
      [to, along, -side],
    ];
    across.forEach(([p, nx, ns], e) =>
      [-1, 1].forEach((q, c) => {
        if (grown && !e) return;
        const o = (i * 4 + e * 2 + c) * 3;
        P[o] = p.x + nx * w * q;
        P[o + 1] = y;
        P[o + 2] = -(p.s + ns * w * q - this.from);
        I[o] = q;
        I[o + 1] = p.a * kind;
        I[o + 2] = kind < 0 ? this.own.uFill.value : now;
      }),
    );
    for (const a of [this.pos, this.info]) {
      if (!this.whole) a.addUpdateRange(i * 12, 12);
      a.needsUpdate = true;
    }
    this.until = Math.max(this.until, now + (kind < 0 ? LIFE / filling(0) : LIFE));
  }
}
