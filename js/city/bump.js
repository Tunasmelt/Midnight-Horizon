// Solid boxes that may stand at any angle: do they touch, and which way out? Pure numbers.
/** Two boxes { x, s, yaw, len, wid }. Null when apart, else the way out for `a` and how far. */
export function touch(a, b) {
  const dx = b.x - a.x,
    ds = b.s - a.s,
    reach = (Math.hypot(a.len, a.wid) + Math.hypot(b.len, b.wid)) / 2;
  if (dx * dx + ds * ds > reach * reach) return null;
  let best = null;
  for (const box of [a, b])
    for (const turn of [0, Math.PI / 2]) {
      const nx = Math.sin(box.yaw + turn),
        ns = Math.cos(box.yaw + turn);
      const half = q =>
        (Math.abs(Math.sin(q.yaw) * nx + Math.cos(q.yaw) * ns) * q.len) / 2 + (Math.abs(Math.cos(q.yaw) * nx - Math.sin(q.yaw) * ns) * q.wid) / 2;
      const apart = dx * nx + ds * ns,
        deep = half(a) + half(b) - Math.abs(apart);
      if (deep <= 0) return null;
      if (!best || deep < best.deep) best = { nx: apart > 0 ? -nx : nx, ns: apart > 0 ? -ns : ns, deep };
    }
  return best;
}
/** A box and a round post. */
export function touchPost(a, p) {
  const dx = p.x - a.x,
    ds = p.s - a.s,
    f = [Math.sin(a.yaw), Math.cos(a.yaw)],
    along = dx * f[0] + ds * f[1],
    side = dx * f[1] - ds * f[0];
  const ca = Math.max(-a.len / 2, Math.min(a.len / 2, along)),
    cs = Math.max(-a.wid / 2, Math.min(a.wid / 2, side)),
    da = along - ca,
    dd = side - cs,
    d = Math.hypot(da, dd);
  if (d >= p.r) return null;
  let ea, es, deep;
  if (d > 1e-6) {
    ea = -da / d;
    es = -dd / d;
    deep = p.r - d;
  } else {
    const oa = a.len / 2 - Math.abs(along),
      os = a.wid / 2 - Math.abs(side);
    if (oa < os) {
      ea = -Math.sign(along) || 1;
      es = 0;
      deep = oa + p.r;
    } else {
      ea = 0;
      es = -Math.sign(side) || 1;
      deep = os + p.r;
    }
  }
  return { nx: ea * f[0] + es * f[1], ns: ea * f[1] - es * f[0], deep };
}
