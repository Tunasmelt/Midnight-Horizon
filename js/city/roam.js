// Driving anywhere: the same driving model as on the expressway, turned to face any way, with walls, jumps and bumps.
import { stepDrive } from '../drive.js';
import { ground, near, WATER } from './map.js';
import { touch, touchPost } from './bump.js';
import { bounce } from '../shunt.js';
const GRAVITY = 9.8,
  clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const FREE = { thr: 0, brk: 0, steer: 0, hand: false };

export const newRoam = () => ({ y: 0, up: 0, tip: 0, air: false, fell: false, landed: 0, hits: [] });

/**
 * One step. d is the driving model's state; at = { x, s, yaw }; r the state from newRoam.
 * size: { len, wid, mass }. wind: m/s it carries the car to the east. cars: [{ x, s, yaw, v, T | len+wid, ... }]. Gives back what was hit.
 */
export function roam(d, at, r, input, { grip, setup, assists, city, cars = [], size, wind = 0 }, dt) {
  const hits = (r.hits = []),
    h = at.yaw,
    f = [Math.sin(h), Math.cos(h)],
    foot = ground(at.x, at.s);
  // The model always believes it points straight up the road; only the change is used.
  d.s = d.lat = d.yaw = 0;
  if (r.air) {
    d.steer *= 1 - dt * 4;
    at.x += (d.v * f[0] + d.vy * f[1]) * dt;
    at.s += (d.v * f[1] - d.vy * f[0]) * dt;
    d.rate *= 1 - dt;
    at.yaw += d.rate * 0.3 * dt;
  } else {
    const ahead = ground(at.x + f[0] * 1.5, at.s + f[1] * 1.5),
      slope = Math.abs(ahead - foot) < 1 ? (ahead - foot) / 1.5 : 0;
    // City corners are tight, so even the truck steers at a brisk pace here.
    stepDrive(d, input, { grip, curve: 0, slope, cruise: false, side: wind * f[1] }, setup.steering < 1 ? { ...setup, steering: 1 } : setup, assists, dt);
    at.x += d.s * f[0] + d.lat * f[1];
    at.s += d.s * f[1] - d.lat * f[0];
    at.yaw += d.yaw;
  }
  height(d, at, r, foot, dt, hits);
  // Velocity in the world, so a wall takes only what drives into it.
  const g = [Math.sin(at.yaw), Math.cos(at.yaw)];
  let vx = d.v * g[0] + d.vy * g[1],
    vs = d.v * g[1] - d.vy * g[0],
    struck = false,
    spin = 0;
  const me = { x: at.x, s: at.s, yaw: at.yaw, len: size.len, wid: size.wid },
    off = (c, share) => {
      me.x += c.nx * c.deep * share;
      me.s += c.ns * c.deep * share;
    };
  // Where a blow lands on a car that faces `yaw`: right and front are plus.
  const where = (yaw, nx, ns) => ({
    side: clamp((nx * Math.cos(yaw) - ns * Math.sin(yaw)) * 1.3, -1, 1),
    along: clamp((nx * Math.sin(yaw) + ns * Math.cos(yaw)) * 1.3, -1, 1),
  });
  for (const q of cars) {
    const b = { x: q.x, s: q.s, yaw: q.yaw, len: q.T?.ln ?? q.len, wid: q.T?.wd ?? q.wid };
    if (Math.abs((q.y || 0) - r.y) > 1.8) continue;
    const c = touch(me, b);
    if (!c) continue;
    const mass = b.len > 9 ? 6 : b.len > 6 ? 3.2 : 1.4,
      part = mass / (mass + size.mass),
      qx = q.hit > 0 ? q.vx : q.v * Math.sin(q.yaw),
      qs = q.hit > 0 ? q.vs : q.v * Math.cos(q.yaw);
    off(c, q.solid ? 1 : part);
    const into = -((vx - qx) * c.nx + (vs - qs) * c.ns);
    if (!q.solid) {
      q.x -= c.nx * c.deep * (1 - part);
      q.s -= c.ns * c.deep * (1 - part);
    }
    if (into > 0) {
      // A crash throws the two apart; a mere push costs the one who pushes little, so nobody is stuck behind a car that stands.
      const push = into * (1 + Math.max(0.2, bounce(into))),
        mine = into < 1.5 && !q.solid ? part * 0.45 : part;
      vx += c.nx * push * mine;
      vs += c.ns * push * mine;
      struck = true;
      // Hit off centre, the car is turned as well as pushed: a blow on the back wing spins it round.
      {
        const along = clamp((q.x - me.x) * g[0] + (q.s - me.s) * g[1], -size.len / 2, size.len / 2),
          across = c.nx * g[1] - c.ns * g[0];
        spin += (along * across * push * part * 0.11) / Math.max(0.8, size.mass);
      }
      if (!q.solid) {
        q.vx = qx - c.nx * push * (1 - part);
        q.vs = qs - c.ns * push * (1 - part);
        q.hit = 0.7;
        const lever = (me.x - q.x) * -c.ns + (me.s - q.s) * c.nx;
        q.turning = clamp(lever * into * 0.06, -2.4, 2.4);
        q.hazard = into > 5 || q.hazard;
        q.blink = 0;
      }
      if (into > 0.8)
        hits.push({
          type: 'car',
          f: clamp(into / 12 + 0.1),
          q,
          into,
          part,
          on: where(at.yaw, -c.nx, -c.ns),
          theirs: where(q.yaw, c.nx, c.ns),
          nx: c.nx,
          ns: c.ns,
        });
    }
  }
  for (let pass = 0; pass < 2; pass++)
    for (const o of near(city, me.x, me.s, size.len / 2 + 1)) {
      if (o.down || r.y > (o.h ?? 6) - 0.3) continue;
      const c = o.w ? touch(me, { x: o.x, s: o.s, yaw: o.yaw || 0, len: o.d, wid: o.w }) : touchPost(me, o);
      if (!c) continue;
      const into = -(vx * c.nx + vs * c.ns);
      // Lamps and signals stand in a socket: hit hard enough they snap off and cost a little speed.
      if (o.snap && into > o.snap) {
        o.down = true;
        const keep = 1 - (o.cost ?? 0.13) / Math.max(0.8, size.mass);
        vx *= keep;
        vs *= keep;
        struck = true;
        hits.push({ type: 'post', f: clamp(into / 30 + 0.1), o, into: into * 0.55, on: where(at.yaw, -c.nx, -c.ns), vx, vs });
        continue;
      }
      off(c, 1);
      if (into > 0) {
        vx += c.nx * into * 1.18;
        vs += c.ns * into * 1.18;
        struck = true;
        // A glancing blow turns the nose along the wall instead of stopping the car dead.
        const side = Math.sin(at.yaw) * c.ns - Math.cos(at.yaw) * c.nx,
          along = Math.abs(side),
          turn = Math.sign(side) * Math.sign(Math.sin(at.yaw) * c.nx + Math.cos(at.yaw) * c.ns) * clamp(into * 0.012, 0, 0.06);
        if (along > 0.5 && o.w && d.v > 0) at.yaw += turn;
        if (into > 0.8) hits.push({ type: 'wall', f: clamp(into / 14 + 0.05), side: 0, into, on: where(at.yaw, -c.nx, -c.ns), nx: c.nx, ns: c.ns });
      }
    }
  at.x = me.x;
  at.s = me.s;
  if (struck) {
    const e = [Math.sin(at.yaw), Math.cos(at.yaw)];
    d.v = vx * e[0] + vs * e[1];
    d.vy = clamp(vx * e[1] - vs * e[0], -8, 8) * 0.7;
    d.rate = clamp(d.rate * 0.5 + clamp(spin, -2.4, 2.4), -2.8, 2.8);
    d.held = Math.max(0, d.v);
  }
  return hits;
}

function height(d, at, r, before, dt, hits) {
  const f = [Math.sin(at.yaw), Math.cos(at.yaw)],
    now = ground(at.x, at.s),
    front = ground(at.x + f[0] * 1.3, at.s + f[1] * 1.3),
    back = ground(at.x - f[0] * 1.3, at.s - f[1] * 1.3);
  if (!r.air) {
    // Too high a step is a wall: the side or the back of a ramp.
    if (now - r.y > 0.55) {
      at.x -= f[0] * d.v * dt * 1.5 + f[1] * d.vy * dt;
      at.s -= f[1] * d.v * dt * 1.5 - f[0] * d.vy * dt;
      if (Math.abs(d.v) > 1) hits.push({ type: 'wall', f: clamp(Math.abs(d.v) / 16), side: 0 });
      d.v *= -0.2;
      d.vy = 0;
      return;
    }
    const fall = r.y + r.up * dt - (GRAVITY * dt * dt) / 2;
    if ((fall > now + 0.02 && Math.abs(d.v) > 3) || r.y - now > 0.3) {
      r.air = true;
      r.y = Math.max(fall, now);
      r.up -= GRAVITY * dt;
    } else {
      r.up = clamp((now - before) / dt, -12, 12);
      r.y = now;
      if (Math.abs(front - back) < 1.4) r.tip += (Math.atan2(front - back, 2.6) - r.tip) * Math.min(1, dt * 14);
    }
  } else {
    r.up -= GRAVITY * dt;
    r.y += r.up * dt;
    r.time = (r.time || 0) + dt;
    r.tip += (clamp(r.up * 0.02, -0.16, 0.16) - r.tip) * Math.min(1, dt * 2.5);
    if (now > WATER && r.y <= now && now - r.y < 0.9) {
      r.landed = r.time;
      if (r.up < -3) hits.push({ type: 'land', f: clamp(-r.up / 14), into: Math.max(0, -r.up - 7), on: { side: 0, along: 0.4 } });
      r.air = false;
      r.time = 0;
      r.y = now;
      r.up = 0;
      d.pitching -= 0.3;
    } else if (now > WATER && r.y < now - 0.9) {
      at.x -= f[0] * d.v * dt;
      at.s -= f[1] * d.v * dt;
      d.v *= -0.2;
    }
  }
  if (r.y < WATER + 1) {
    r.fell = true;
    r.y = WATER + 1;
    r.up = 0;
  }
}
export { FREE };
