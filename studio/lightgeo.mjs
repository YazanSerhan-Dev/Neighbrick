// The same tools as in geo.mjs, but with as few triangles as a game can afford, and corners where light needs them.
import { Geo, mul, add, on, rot, norm, sub } from './geo.mjs';
import { simplify, weld } from './mesh.mjs';

const SPACE = 0.11; // on big flat things there is a corner at least this often, because light is kept in the corners

export class LightGeo extends Geo {
  constructor({ error = 0.0016, space = SPACE, fine = 1, ...o } = {}) { super(o); this.error = error; this.space = space; this.fine = fine; this.live = true; }
  /** Somewhere to build something that isn't simple yet. */
  scrap() { const g = new Geo({ coarse: this.coarse, moving: this.moving }); g.id = (mat) => this.id(mat); return g; }
  /** Puts a simpler version of a mesh in here. */
  put(T, how) { const { P, N, C, M, I } = simplify(weld(T), how), p = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], n = (i) => [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]]; for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t], I[t + 1], I[t + 2]]; this.tri(p(a), p(b), p(c), n(a), n(b), n(c), M[a], C[a], C[b], C[c]); } }
  sdf(f, box, cell, mat, o = {}) { const g = this.scrap(); g.sdf(f, box, cell, mat, o); this.put(g.done(), { error: o.error ?? this.error }); }
  sheet(f, nu, nv, mat, o = {}) { if (nu * nv <= 100) return super.sheet(f, nu, nv, mat, o); const g = this.scrap(); g.sheet(f, nu, nv, mat, o); this.put(g.done(), { error: this.error * 0.8, tint: o.uv ? 0 : 0.02 }); }
  box(X, h, mat, o = {}) {
    const { r = 0.004 } = o, big = Math.max(...h) * 2 > this.space * 1.6;
    if (r >= 0.006 && Math.min(...h) > 0.004 && !big) return this.soft(X, h, mat, o);
    // Flat sides, each with a grid of its own
    const g = new Geo(), id = this.id(mat); g.box(X, [0.01, 0.01, 0.01], mat, { r: 0.001, color: o.color }); const colour = new Uint32Array(g.f.buffer)[15], e = Math.min(r, ...h.map((v) => v * 0.4));
    for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) {
      const u = (ax + 1) % 3, v = (ax + 2) % 3, steps = (l) => { const inner = Math.max(1, Math.round(l * 2 / this.space)), t = Array.from({ length: inner + 1 }, (_, i) => (i / inner * 2 - 1) * (l - (big ? e : 0))); return big && l > e * 2 ? [-l, ...t, l] : t; }, U = steps(h[u]), V = steps(h[v]), P = [], N = [];
      for (const b of V) for (const a of U) { const p = []; p[ax] = s * h[ax]; p[u] = a; p[v] = b; const n = [0, 0, 0]; n[ax] = s; if (big && e > 0.002) { if (Math.abs(a) >= h[u] - 1e-9) n[u] = Math.sign(a) * 0.9; if (Math.abs(b) >= h[v] - 1e-9) n[v] = Math.sign(b) * 0.9; } P.push(on(X, p)); N.push(rot(X.R, norm(n))); }
      this.grid(P, N, U.length, V.length, id, Array(P.length).fill(colour));
    }
  }
  /**
   * A wall in one piece, at `z` and looking to `side`, with `holes` [x0, x1, y0, y1] that are `deep`.
   * Light runs across it without a seam, because the parts around a hole share their corners.
   */
  wall(z, side, [x0, x1, y0, y1], holes, deep, mat) {
    const cuts = (from, to, at) => { const list = [from, ...at.filter((v) => v > from + 1e-6 && v < to - 1e-6), to].sort((a, b) => a - b), out = [from]; for (let i = 1; i < list.length; i++) { const n = Math.max(1, Math.round((list[i] - list[i - 1]) / this.space)); for (let k = 1; k <= n; k++) if (list[i] - list[i - 1] > 1e-6) out.push(list[i - 1] + (list[i] - list[i - 1]) * k / n); } return out; };
    const id = this.id(mat), X = cuts(x0, x1, holes.flatMap((h) => [h[0], h[1]])), Y = cuts(y0, y1, holes.flatMap((h) => [h[2], h[3]])), quad = (a, b, c, d, n) => { this.tri(a, b, c, n, n, n, id); this.tri(a, c, d, n, n, n, id); }, free = (x, y) => holes.some((h) => x > h[0] && x < h[1] && y > h[2] && y < h[3]);
    for (let j = 1; j < Y.length; j++) for (let i = 1; i < X.length; i++) { const [a, b, c, d] = [X[i - 1], X[i], Y[j - 1], Y[j]]; if (free((a + b) / 2, (c + d) / 2)) continue; const p = [[a, c, z], [b, c, z], [b, d, z], [a, d, z]]; quad(...(side > 0 ? p : p.reverse()), [0, 0, side]); }
    const back = z - side * deep; for (const [a, b, c, d] of holes) {
      const xs = X.filter((v) => v > a - 1e-6 && v < b + 1e-6), ys = Y.filter((v) => v > c - 1e-6 && v < d + 1e-6);
      for (let i = 1; i < xs.length; i++) for (const [y, n] of [[c, 1], [d, -1]]) if (y > y0) { const p = [[xs[i - 1], y, z], [xs[i], y, z], [xs[i], y, back], [xs[i - 1], y, back]]; quad(...(n * side > 0 ? p : p.reverse()), [0, n, 0]); }
      for (let i = 1; i < ys.length; i++) for (const [x, n] of [[a, 1], [b, -1]]) { const p = [[x, ys[i - 1], z], [x, ys[i], z], [x, ys[i], back], [x, ys[i - 1], back]]; quad(...(n * side > 0 ? p.reverse() : p), [n, 0, 0]); }
    }
  }
  /** The city, as far as somebody can see who walks around. The picture goes back and forth, but there is only one moon. */
  outside(x, y, z, w, h) {
    const k = 1.35, W = w * k, H = h * k, Z = z * k;
    const strip = (x0, x1, u0, u1) => { for (const [y0, y1, v0, v1] of [[-H * 2.2, -H / 2, 0.001, 0.001], [-H / 2, H / 2, 0, 1], [H / 2, H * 3, 0.999, 0.999]]) this.sheet((u, v) => [x + x0 + (x1 - x0) * u, y + y0 + (y1 - y0) * v, Z], 2, 2, 'city', { uvAt: (u, v) => [u0 + (u1 - u0) * u, v0 + (v1 - v0) * v] }); };
    strip(-W / 2, W / 2, 0, 1); const part = 0.24 * W; for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { const a = W / 2 + i * part, near = i % 2 ? 0.24 : 0, far = i % 2 ? 0 : 0.24; if (s > 0) strip(a, a + part, 1 - near, 1 - far); else strip(-a - part, -a, far, near); }
  }
  /** A small box with one step of rounding. */
  soft(X, h, mat, { r = 0.004, color } = {}) {
    const g = new Geo(); g.box(X, [0.01, 0.01, 0.01], mat, { r: 0.001, color }); const c = new Uint32Array(g.f.buffer)[15], id = this.id(mat); r = Math.min(r, ...h.map((v) => v * 0.9));
    for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) {
      const u = (ax + 1) % 3, v = (ax + 2) % 3, P = [], N = [], U = [-h[u], -h[u] + r, h[u] - r, h[u]], V = [-h[v], -h[v] + r, h[v] - r, h[v]];
      for (const b of V) for (const a of U) { const p = []; p[ax] = s * h[ax]; p[u] = a; p[v] = b; const q = p.map((w, k) => Math.max(-(h[k] - r), Math.min(h[k] - r, w))), n = norm(sub(p, q)); P.push(on(X, add(q, mul(n, r)))); N.push(rot(X.R, n)); }
      this.grid(P, N, 4, 4, id, Array(16).fill(c));
    }
  }
  lathe(X, profile, mat, o = {}) {
    const wide = Math.max(...profile.map(([r]) => r)), segs = Math.max(6, Math.min(o.segs ?? 40, Math.round((8 + wide * 90) * this.fine)));
    super.lathe(X, profile, mat, { ...o, segs: Math.min(segs, 48) });
  }
  ball(X, r, mat, o = {}) { const n = Math.max(6, Math.min(o.rings ?? 20, Math.round((6 + r * 60) * this.fine))); super.ball(X, r, mat, { ...o, rings: n, segs: n * 2 }); }
  tube(pts, radius, mat, o = {}) {
    const r = typeof radius === 'function' ? Math.max(radius(0), radius(1)) : radius; if (o.tiny !== false && r < 0.0018) return; // too thin to be seen from where people stand
    // Leaves out points on a straight part
    let list = pts; if (typeof radius !== 'function' && pts.length > 3) { const most = Math.max(0.0012, r * 0.18); list = [pts[0]]; let from = 0; for (let i = 2; i < pts.length; i++) { const a = pts[from], b = pts[i], d = norm(sub(b, a)); let off = 0; for (let k = from + 1; k < i; k++) { const q = sub(pts[k], a), t = q[0] * d[0] + q[1] * d[1] + q[2] * d[2]; off = Math.max(off, Math.hypot(...sub(q, mul(d, t)))); } if (off > most) { list.push(pts[i - 1]); from = i - 1; } } list.push(pts.at(-1)); }
    super.tube(list, radius, mat, { ...o, segs: Math.max(4, Math.min(o.segs ?? 10, Math.round((3.5 + r * 240) * this.fine))) });
  }
}
