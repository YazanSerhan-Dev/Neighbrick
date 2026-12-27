// Makes shapes while the game runs: walls, boxes, poles and trees for the street, as corners for the graphics
// card. A corner is 32 bytes: where it is, which way it looks, its colour with how rough it is, a place on
// the wall, and what it is made of (see KINDS), whose house it belongs to and two numbers more.
import { clamp } from './maths.js';

export const SIZE = 32;
export const KINDS = { plain: 0, facade: 1, wall: 2, ground: 3, leaves: 4, lamp: 5, shop: 6, sign: 7, neon: 8, tiles: 9, metal: 10, wood: 11, bricks: 12, plaster: 13, concrete: 14 };

const lin = (h) => [1, 3, 5].map((i) => Math.round((((parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2) ** 0.5) * 255));
const colors = new Map(), colorOf = (hex) => { let c = colors.get(hex); if (!c) colors.set(hex, c = lin(hex)); return c; };
/** The same input always gives the same number from 0 to 1. */
export function chance(...parts) { let h = 2166136261; for (const p of parts) { h ^= Math.round(p * 1000) | 0; h = Math.imul(h, 16777619); h ^= h >>> 13; } h = Math.imul(h ^ (h >>> 16), 2246822507); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; }

export function createShape() {
  let room = 4096, n = 0, bytes = new ArrayBuffer(room * SIZE), f = new Float32Array(bytes), b = new Uint8Array(bytes), s = new Int8Array(bytes); const order = [], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  let X = { x: 0, y: 0, z: 0, c: 1, s: 0 }, look = { rgb: [255, 255, 255], rough: 230, kind: 0, house: 255, a: 0, b: 0 };
  const grow = () => { room *= 2; const next = new ArrayBuffer(room * SIZE); new Uint8Array(next).set(b); bytes = next; f = new Float32Array(bytes); b = new Uint8Array(bytes); s = new Int8Array(bytes); };
  /** One corner, in the place that at() has set. */
  function corner(p, q, u = 0, v = 0, shade = 1) {
    if (n === room) grow(); const x = X.x + p[0] * X.c + p[2] * X.s, y = X.y + p[1], z = X.z + p[2] * X.c - p[0] * X.s, i = n * 8, j = n * SIZE; f[i] = x; f[i + 1] = y; f[i + 2] = z; lo[0] = Math.min(lo[0], x); lo[1] = Math.min(lo[1], y); lo[2] = Math.min(lo[2], z); hi[0] = Math.max(hi[0], x); hi[1] = Math.max(hi[1], y); hi[2] = Math.max(hi[2], z);
    const l = Math.hypot(...q) || 1; s[j + 12] = Math.round((q[0] * X.c + q[2] * X.s) / l * 127); s[j + 13] = Math.round(q[1] / l * 127); s[j + 14] = Math.round((q[2] * X.c - q[0] * X.s) / l * 127); for (let k = 0; k < 3; k++) b[j + 16 + k] = clamp(Math.round(look.rgb[k] * Math.sqrt(shade)), 0, 255); b[j + 19] = look.rough; f[i + 5] = u; f[i + 6] = v; b[j + 28] = look.kind; b[j + 29] = look.house; b[j + 30] = look.a; b[j + 31] = look.b; return n++;
  }
  const me = {
    /** Everything after this stands at a place and looks a way. */
    at(x = 0, y = 0, z = 0, yaw = 0) { X = { x, y, z, c: Math.cos(yaw), s: Math.sin(yaw) }; return me; },
    /** What everything after this is made of. */
    use(kind, color = '#ffffff', { rough = 0.9, house = 255, a = 0, b: more = 0 } = {}) { look = { rgb: colorOf(color), rough: Math.round(rough * 255), kind: KINDS[kind], house, a, b: more }; return me; },
    corner, tri(a, b2, c) { order.push(a, b2, c); },
    /** Four corners in a row around a flat side. `uv`: [u0, v0, u1, v1], from the first corner to the third. */
    quad(p0, p1, p2, p3, q, [u0, v0, u1, v1] = [0, 0, 1, 1], shade = 1) { const a = corner(p0, q, u0, v0, shade), c = corner(p1, q, u1, v0, shade), d = corner(p2, q, u1, v1, shade), e = corner(p3, q, u0, v1, shade); order.push(a, c, d, a, d, e); return me; },
    /** A box around a middle, with half sizes. `turn` tips it around x or z. `skip` leaves sides out: l r d u b f. */
    box([x, y, z], [w, h, d], { rx = 0, rz = 0, ry = 0, skip = '', shade = 1, shrink = 0 } = {}) {
      const cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz), cy = Math.cos(ry), sy = Math.sin(ry), T = ([a, b2, c]) => { [a, b2] = [a * cz - b2 * sz, a * sz + b2 * cz]; [b2, c] = [b2 * cx - c * sx, b2 * sx + c * cx]; return [a * cy + c * sy, b2, c * cy - a * sy]; }, P = (a, b2, c) => { const k = b2 > 0 ? 1 - shrink : 1, t = T([a * w * k, b2 * h, c * d * k]); return [x + t[0], y + t[1], z + t[2]]; };
      const sides = { r: [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1], [1, 0, 0], d, h], l: [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, 0, 0], d, h], u: [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1], [0, 1, 0], w, d], d: [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1], [0, -1, 0], w, d], f: [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1], [0, 0, 1], w, h], b: [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1], [0, 0, -1], w, h] };
      for (const [name, [p0, p1, p2, p3, q, u, v]] of Object.entries(sides)) if (!skip.includes(name)) me.quad(P(...p0), P(...p1), P(...p2), P(...p3), T(q), [0, 0, u * 2, v * 2], shade); return me;
    },
    /** Something round that stands: a list of [radius, height], from the bottom up. */
    pole([x, y, z], profile, segs = 12) {
      const rows = profile.map(([r, h], j) => { const a = profile[Math.max(0, j - 1)], c = profile[Math.min(profile.length - 1, j + 1)], q = [c[1] - a[1], -(c[0] - a[0])]; return Array.from({ length: segs + 1 }, (_, i) => { const t = i / segs * Math.PI * 2; return corner([x + Math.cos(t) * r, y + h, z + Math.sin(t) * r], [Math.cos(t) * q[0], q[1], Math.sin(t) * q[0]], i / segs * r * 6.28, h); }); });
      for (let j = 1; j < rows.length; j++) for (let i = 0; i < segs; i++) order.push(rows[j - 1][i], rows[j][i + 1], rows[j - 1][i + 1], rows[j - 1][i], rows[j][i], rows[j][i + 1]); return me;
    },
    ball(p, r, segs = 12) { return me.pole(p, Array.from({ length: Math.ceil(segs / 2) + 1 }, (_, i) => { const a = -Math.PI / 2 + i / Math.ceil(segs / 2) * Math.PI; return [Math.max(1e-4, Math.cos(a) * r), Math.sin(a) * r]; }), segs); },
    /** A pipe along points. `r` is one number, or a function from 0 to 1. */
    pipe(points, r, segs = 8) {
      const R = typeof r === 'function' ? r : () => r, sub = (a, c) => a.map((v, k) => v - c[k]), unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); }, cross = (a, c) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]]; let last = null;
      const rows = points.map((p, j) => { const d = unit(sub(points[Math.min(points.length - 1, j + 1)], points[Math.max(0, j - 1)])); let u = last ?? cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]); const k = u[0] * d[0] + u[1] * d[1] + u[2] * d[2]; u = last = unit(u.map((v, i) => v - d[i] * k)); const w = cross(d, u), rr = R(j / (points.length - 1)); return Array.from({ length: segs + 1 }, (_, i) => { const t = i / segs * Math.PI * 2, q = u.map((v, m) => v * Math.cos(t) + w[m] * Math.sin(t)); return corner(p.map((v, m) => v + q[m] * rr), q, i / segs, j); }); });
      for (let j = 1; j < rows.length; j++) for (let i = 0; i < segs; i++) order.push(rows[j - 1][i], rows[j - 1][i + 1], rows[j][i + 1], rows[j - 1][i], rows[j][i + 1], rows[j][i]); return me;
    },
    /** A surface: f(u, v) gives a point. */
    sheet(g, nu, nv, { shade } = {}) {
      const e = 1e-3, sub = (a, c) => a.map((v, k) => v - c[k]), at = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, a = sub(g(Math.min(1, u + e), v), g(Math.max(0, u - e), v)), c = sub(g(u, Math.min(1, v + e)), g(u, Math.max(0, v - e))); at.push(corner(g(u, v), [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]], u, v, shade?.(u, v) ?? 1)); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, c = a + nu + 1; order.push(at[a], at[a + 1], at[c + 1], at[a], at[c + 1], at[c]); } return me;
    },
    /** A wall with holes [x0, x1, y0, y1], seen from its own z. The holes are `deep`. `uv` turns a place into numbers for the pattern. */
    holes([x0, x1, y0, y1], list, deep, uv = (x, y) => [x, y]) {
      const xs = [...new Set([x0, x1, ...list.flatMap((h) => [h[0], h[1]])])].sort((a, c) => a - c), ys = [...new Set([y0, y1, ...list.flatMap((h) => [h[2], h[3]])])].sort((a, c) => a - c); const side = (p0, p1, p2, p3, q) => { const [u0, v0] = uv(p0[0], p0[1]), [u1, v1] = uv(p2[0], p2[1]); me.quad(p0, p1, p2, p3, q, [u0, v0, u1, v1]); };
      for (let j = 1; j < ys.length; j++) for (let i = 1; i < xs.length; i++) { const x = (xs[i] + xs[i - 1]) / 2, y = (ys[j] + ys[j - 1]) / 2; if (!list.some((h) => x > h[0] && x < h[1] && y > h[2] && y < h[3])) side([xs[i - 1], ys[j - 1], 0], [xs[i], ys[j - 1], 0], [xs[i], ys[j], 0], [xs[i - 1], ys[j], 0], [0, 0, 1]); }
      for (const [a, c, d, e] of list) { side([a, d, -deep], [a, d, 0], [a, e, 0], [a, e, -deep], [1, 0, 0]); side([c, d, 0], [c, d, -deep], [c, e, -deep], [c, e, 0], [-1, 0, 0]); side([a, e, 0], [c, e, 0], [c, e, -deep], [a, e, -deep], [0, -1, 0]); if (d > y0) side([a, d, -deep], [c, d, -deep], [c, d, 0], [a, d, 0], [0, 1, 0]); } return me;
    },
    get count() { return order.length; },
    done: () => ({ corners: bytes.slice(0, n * SIZE), order: n > 65535 ? Uint32Array.from(order) : Uint16Array.from(order), lo, hi, n }),
  };
  return me;
}
