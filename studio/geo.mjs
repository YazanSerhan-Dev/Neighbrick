// Small tools that make triangles: boxes with soft edges, turned shapes, tubes, cloth, and smooth clay-like shapes.
import { MAT } from './mats.mjs';
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]), norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
// Rotations are three columns: where x, y and z go
export const I3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
export const rot = (R, p) => [R[0][0] * p[0] + R[1][0] * p[1] + R[2][0] * p[2], R[0][1] * p[0] + R[1][1] * p[1] + R[2][1] * p[2], R[0][2] * p[0] + R[1][2] * p[1] + R[2][2] * p[2]];
export const unrot = (R, p) => [dot(R[0], p), dot(R[1], p), dot(R[2], p)];
export const mm = (A, B) => B.map((c) => rot(A, c));
export const ry = (a) => [[Math.cos(a), 0, -Math.sin(a)], [0, 1, 0], [Math.sin(a), 0, Math.cos(a)]];
export const rx = (a) => [[1, 0, 0], [0, Math.cos(a), Math.sin(a)], [0, -Math.sin(a), Math.cos(a)]];
export const rz = (a) => [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]];
export const euler = ([pitch = 0, yaw = 0, roll = 0] = []) => mm(ry(yaw), mm(rx(pitch), rz(roll)));
export const xf = (t = [0, 0, 0], R = I3) => ({ t, R });
export const on = (X, p) => add(rot(X.R, p), X.t);
export const then = (X, Y) => ({ t: on(X, Y.t), R: mm(X.R, Y.R) });
const ID = xf();
/** A frame whose y axis points along d. */
export const along = (d) => { const y = norm(d), h = Math.abs(y[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], x = norm(cross(h, y)); return [x, y, cross(x, y)]; };

/** A number is a colour that is packed already. */
export const hex = (c) => (typeof c === 'number') ? c : [1, 3, 5].map((i) => (parseInt(c.slice(i, i + 2), 16) / 255) ** 2.2);
const packColor = (c) => { if (typeof c === 'number') return c; const [r, g, b] = c.map((v) => Math.round(Math.sqrt(Math.max(0, Math.min(1, v))) * 255)); return (r | g << 8 | b << 16 | 255 << 24) >>> 0; };
const packUV = ([u, v]) => (Math.round(Math.max(0, Math.min(1, u)) * 65535) | Math.round(Math.max(0, Math.min(1, v)) * 65535) << 16) >>> 0;
const WHITE = packColor([1, 1, 1]);

const h3 = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export const rnd = (...k) => h3(Math.round((k[0] ?? 0) * 131), Math.round((k[1] ?? 0) * 137 + 5), Math.round((k[2] ?? 0) * 139 + 9));
export function noise(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let u = x - X, v = y - Y, w = z - Z; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(h3(X, Y, Z), h3(X + 1, Y, Z), u), l(h3(X, Y + 1, Z), h3(X + 1, Y + 1, Z), u), v), l(l(h3(X, Y, Z + 1), h3(X + 1, Y, Z + 1), u), l(h3(X, Y + 1, Z + 1), h3(X + 1, Y + 1, Z + 1), u), v), w) * 2 - 1;
}

export class Geo {
  constructor({ coarse = 1, moving = false } = {}) { this.coarse = coarse; this.moving = moving; this.cap = 1 << 14; this.n = 0; this.f = new Float32Array(this.cap * 24); this.u = new Uint32Array(this.f.buffer); }
  tri(a, b, c, na, nb, nc, mat, ca = WHITE, cb = ca, cc = ca) {
    if (this.n === this.cap) { this.cap *= 2; const f = new Float32Array(this.cap * 24); f.set(this.f); this.f = f; this.u = new Uint32Array(f.buffer); }
    const o = this.n++ * 24, f = this.f, u = this.u;
    f[o] = a[0]; f[o + 1] = a[1]; f[o + 2] = a[2]; u[o + 3] = mat;
    f[o + 4] = b[0] - a[0]; f[o + 5] = b[1] - a[1]; f[o + 6] = b[2] - a[2]; f[o + 8] = c[0] - a[0]; f[o + 9] = c[1] - a[1]; f[o + 10] = c[2] - a[2];
    f[o + 12] = na[0]; f[o + 13] = na[1]; f[o + 14] = na[2]; u[o + 15] = ca; f[o + 16] = nb[0]; f[o + 17] = nb[1]; f[o + 18] = nb[2]; u[o + 19] = cb; f[o + 20] = nc[0]; f[o + 21] = nc[1]; f[o + 22] = nc[2]; u[o + 23] = cc;
  }
  id(mat) { return MAT(this.moving && ['cloth', 'knit', 'denim', 'skin', 'hair', 'rubber'].includes(mat) ? 'm_' + mat : mat); }
  /** Grid of points with normals, joined to a surface. */
  grid(P, N, nu, nv, mat, C, wrapU = false) {
    for (let j = 0; j < nv - 1; j++) for (let i = 0; i < (wrapU ? nu : nu - 1); i++) {
      const a = j * nu + i, b = j * nu + (i + 1) % nu, c = a + nu, d = b + nu;
      this.tri(P[a], P[b], P[d], N[a], N[b], N[d], mat, C?.[a], C?.[b], C?.[d]); this.tri(P[a], P[d], P[c], N[a], N[d], N[c], mat, C?.[a], C?.[d], C?.[c]);
    }
  }
  /** Box with half sizes h around the middle of X. */
  box(X, h, mat, { r = 0.004, color } = {}) {
    r = Math.min(r, ...h.map((v) => v * 0.98)); const id = this.id(mat), c = color ? packColor(hex(color)) : WHITE, k = r > 0.012 ? 5 : 2;
    const ts = h.map((v) => { const l = []; for (let i = 0; i <= k; i++) l.push(-v + r * (1 - Math.cos(i / k * Math.PI / 2)) * 1); for (let i = k; i >= 0; i--) l.push(v - r * (1 - Math.cos(i / k * Math.PI / 2))); return l; });
    for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) {
      const u = (ax + 1) % 3, v = (ax + 2) % 3, P = [], N = [], m = ts[0].length;
      for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
        const p = []; p[ax] = s * h[ax]; p[u] = ts[u][i]; p[v] = ts[v][j];
        const q = p.map((w, n) => Math.max(-(h[n] - r), Math.min(h[n] - r, w))), n = norm(sub(p, q));
        P.push(on(X, add(q, mul(n, r)))); N.push(rot(X.R, n));
      }
      this.grid(P, N, m, m, id, Array(m * m).fill(c));
    }
  }
  /** Turned on a lathe: profile is a list of [radius, height]. */
  lathe(X, profile, mat, { segs = 40, color, colorAt, smooth = true } = {}) {
    const id = this.id(mat), pts = [];
    profile.forEach((p, i) => { pts.push(p); if (!smooth && i && i < profile.length - 1) pts.push(p); });
    const P = [], N = [], C = [];
    pts.forEach(([r, y], j) => {
      let a = pts[Math.max(0, j - 1)], b = pts[Math.min(pts.length - 1, j + 1)];
      if (!smooth) { const i = Math.ceil(j / 2), second = j % 2 === 0 && j > 0 && j < pts.length - 1; a = profile[Math.max(0, second ? i : i - 1)]; b = profile[Math.min(profile.length - 1, second ? i + 1 : i || 1)]; if (j === pts.length - 1) { a = profile.at(-2); b = profile.at(-1); } }
      const t = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...t) || 1;
      for (let i = 0; i < segs; i++) { const g = i / segs * 2 * Math.PI, cs = Math.cos(g), sn = Math.sin(g); P.push(on(X, [r * cs, y, r * sn])); N.push(rot(X.R, norm([t[1] / l * cs, -t[0] / l, t[1] / l * sn]))); C.push(colorAt ? packColor(hex(colorAt(j / (pts.length - 1), g, y))) : color ? packColor(hex(color)) : WHITE); }
    });
    this.grid(P, N, segs, pts.length, id, C, true);
  }
  ball(X, r, mat, o = {}) { const n = o.rings ?? 20, p = []; for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + i / n * Math.PI; p.push([Math.max(1e-5, r * Math.cos(a)), r * Math.sin(a)]); } this.lathe(X, p, mat, { segs: o.segs ?? 32, ...o }); }
  tube(pts, radius, mat, { segs = 10, color, X = ID, caps = true } = {}) {
    const id = this.id(mat), c = color ? packColor(hex(color)) : WHITE, P = [], N = [], R = typeof radius === 'function' ? radius : () => radius;
    const list = caps ? [pts[0], ...pts, pts.at(-1)] : pts; let last = null;
    list.forEach((p, j) => {
      const i = caps ? Math.max(0, Math.min(pts.length - 1, j - 1)) : j, d = norm(sub(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)]));
      let x = last ? sub(last, mul(d, dot(last, d))) : along(d)[0]; x = norm(x); last = x; const y = cross(d, x), r = caps && (j === 0 || j === list.length - 1) ? 1e-5 : R(i / (pts.length - 1));
      for (let s = 0; s < segs; s++) { const a = s / segs * 2 * Math.PI, n = add(mul(x, Math.cos(a)), mul(y, Math.sin(a))); P.push(on(X, add(p, mul(n, r)))); N.push(rot(X.R, n)); }
    });
    this.grid(P, N, segs, list.length, id, Array(P.length).fill(c), true);
  }
  /** Cloth, leaves: f(u, v) gives a point. */
  sheet(f, nu, nv, mat, { color, colorAt, uv = false, uvAt, X = ID } = {}) {
    const id = this.id(mat), P = [], N = [], C = [], e = 1e-3, c = color ? packColor(hex(color)) : WHITE;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const u = i / (nu - 1), v = j / (nv - 1), du = sub(f(Math.min(1, u + e), v), f(Math.max(0, u - e), v)), dv = sub(f(u, Math.min(1, v + e)), f(u, Math.max(0, v - e)));
      P.push(on(X, f(u, v))); N.push(rot(X.R, norm(cross(du, dv)))); C.push(uvAt ? packUV(uvAt(u, v)) : uv ? packUV([u, v]) : colorAt ? packColor(hex(colorAt(u, v))) : c);
    }
    this.grid(P, N, nu, nv, id, C);
  }
  /** Flat picture, w wide and h high, facing the z axis of X. */
  picture(X, w, h, mat) { this.sheet((u, v) => [(u - 0.5) * w, (v - 0.5) * h, 0], 2, 2, mat, { uv: true, X }); }
  /** Turns a distance function into a smooth surface. */
  sdf(f, [lo, hi], cell, mat, { X = ID, color, colorAt } = {}) {
    cell *= this.coarse; const id = this.id(mat), n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / cell) + 1), [nx, ny, nz] = n, B = 6, D = new Float32Array(nx * ny * nz).fill(1), half = B * cell * 0.87;
    for (let z = 0; z < nz; z += B) for (let y = 0; y < ny; y += B) for (let x = 0; x < nx; x += B) {
      const d = f(lo[0] + (x + B / 2) * cell, lo[1] + (y + B / 2) * cell, lo[2] + (z + B / 2) * cell);
      const far = Math.abs(d) > half * 1.7;
      for (let k = z; k < Math.min(nz, z + B); k++) for (let j = y; j < Math.min(ny, y + B); j++) for (let i = x; i < Math.min(nx, x + B); i++) D[(k * ny + j) * nx + i] = far ? d : f(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
    }
    const index = new Int32Array(nx * ny * nz).fill(-1), P = [], N = [], C = [], base = color ? packColor(hex(color)) : WHITE, sx = 1, sy = nx, sz = nx * ny, h = cell * 0.4;
    const corner = [0, sx, sy, sx + sy, sz, sx + sz, sy + sz, sx + sy + sz], edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
      const o = z * sz + y * sy + x; let mask = 0; for (let c = 0; c < 8; c++) if (D[o + corner[c]] < 0) mask |= 1 << c;
      if (!mask || mask === 255) continue;
      let px = 0, py = 0, pz = 0, k = 0;
      for (const [a, b] of edges) { if ((mask >> a & 1) === (mask >> b & 1)) continue; const da = D[o + corner[a]], db = D[o + corner[b]], t = da / (da - db); px += (a & 1) + ((b & 1) - (a & 1)) * t; py += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; pz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; k++; }
      const p = [lo[0] + (x + px / k) * cell, lo[1] + (y + py / k) * cell, lo[2] + (z + pz / k) * cell];
      const g = norm([f(p[0] + h, p[1], p[2]) - f(p[0] - h, p[1], p[2]), f(p[0], p[1] + h, p[2]) - f(p[0], p[1] - h, p[2]), f(p[0], p[1], p[2] + h) - f(p[0], p[1], p[2] - h)]);
      index[o] = P.length; P.push(on(X, p)); N.push(rot(X.R, g)); C.push(colorAt ? packColor(colorAt(...p, g)) : base);
    }
    const quad = (a, b, c, d) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; this.tri(P[a], P[b], P[c], N[a], N[b], N[c], id, C[a], C[b], C[c]); this.tri(P[a], P[c], P[d], N[a], N[c], N[d], id, C[a], C[c], C[d]); };
    for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
      const o = z * sz + y * sy + x, s = D[o] < 0;
      if (s !== D[o + sx] < 0) quad(index[o], index[o - sy], index[o - sy - sz], index[o - sz]);
      if (s !== D[o + sy] < 0) quad(index[o], index[o - sx], index[o - sx - sz], index[o - sz]);
      if (s !== D[o + sz] < 0) quad(index[o], index[o - sx], index[o - sx - sy], index[o - sy]);
    }
  }
  done() { return this.f.slice(0, this.n * 24); }
}

// ---------- distance functions, all as f(x, y, z)
export const cone = (a, b, ra, rb = ra, k = 0.02) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], l2 = bx * bx + by * by + bz * bz || 1e-9; return { k, f: (x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2]; let h = (px * bx + py * by + pz * bz) / l2; h = h < 0 ? 0 : h > 1 ? 1 : h; const dx = px - bx * h, dy = py - by * h, dz = pz - bz * h; return Math.sqrt(dx * dx + dy * dy + dz * dz) - ra - (rb - ra) * h; } }; };
export const ell = (c, r, R = I3, k = 0.02) => ({ k, f: (x, y, z) => { const px = x - c[0], py = y - c[1], pz = z - c[2], X = (px * R[0][0] + py * R[0][1] + pz * R[0][2]) / r[0], Y = (px * R[1][0] + py * R[1][1] + pz * R[1][2]) / r[1], Z = (px * R[2][0] + py * R[2][1] + pz * R[2][2]) / r[2], k0 = Math.sqrt(X * X + Y * Y + Z * Z), k1 = Math.sqrt((X / r[0]) ** 2 + (Y / r[1]) ** 2 + (Z / r[2]) ** 2); return k1 < 1e-9 ? -Math.min(...r) : k0 * (k0 - 1) / k1; } });
export const rbox = (c, h, r, R = I3, k = 0.01, puff = 0) => ({ k, f: (x, y, z) => { const px = x - c[0], py = y - c[1], pz = z - c[2], X = px * R[0][0] + py * R[0][1] + pz * R[0][2], Y = px * R[1][0] + py * R[1][1] + pz * R[1][2], Z = px * R[2][0] + py * R[2][1] + pz * R[2][2]; const b = puff ? puff * Math.max(0, 1 - (X / h[0]) ** 2) * Math.max(0, 1 - (Z / h[2]) ** 2) : 0; const qx = Math.abs(X) - h[0] + r, qy = Math.abs(Y) - h[1] + r - b, qz = Math.abs(Z) - h[2] + r; return (Math.sqrt(Math.max(qx, 0) ** 2 + Math.max(qy, 0) ** 2 + Math.max(qz, 0) ** 2) + Math.min(Math.max(qx, qy, qz), 0) - r) * (puff ? 0.85 : 1); } });
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const blend = (prims) => (x, y, z) => { let d = prims[0].f(x, y, z); for (let i = 1; i < prims.length; i++) d = smin(d, prims[i].f(x, y, z), prims[i].k); return d; };
export const bounds = (points, pad) => [[0, 1, 2].map((i) => Math.min(...points.map((p) => p[i])) - pad), [0, 1, 2].map((i) => Math.max(...points.map((p) => p[i])) + pad)];
