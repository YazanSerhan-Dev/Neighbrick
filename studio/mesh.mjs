// For the game: joins loose triangles to a mesh, and takes away the ones that nobody would miss.

/** From the 24 numbers of a triangle in geo.mjs to corners that triangles share. `C` is the packed colour, or where a picture is. */
export function weld(T, step = 2e-4) {
  const n = T.length / 24, u = new Uint32Array(T.buffer, T.byteOffset, T.length), seen = new Map(), P = [], N = [], C = [], M = [], I = [];
  // A number close to the middle between two steps may have been rounded the other way last time, so look at both
  const both = (v) => { const r = Math.round(v), d = v - r; return d > 0.4 ? [r, r + 1] : d < -0.4 ? [r, r - 1] : [r]; };
  const corner = (x, y, z, nx, ny, nz, c, m) => {
    const all = [x / step, y / step, z / step, nx * 12, ny * 12, nz * 12].map(both); let keys = ['']; for (const some of all) keys = some.length === 1 ? keys.map((k) => k + some[0] + ',') : some.flatMap((r) => keys.map((k) => k + r + ','));
    for (const k of keys) { const i = seen.get(`${k}${c},${m}`); if (i !== undefined) return i; }
    const i = M.length; seen.set(`${keys[0]}${c},${m}`, i); P.push(x, y, z); N.push(nx, ny, nz); C.push(c); M.push(m); return i;
  };
  for (let i = 0; i < n; i++) {
    const o = i * 24, x = T[o], y = T[o + 1], z = T[o + 2], m = u[o + 3];
    const a = corner(x, y, z, T[o + 12], T[o + 13], T[o + 14], u[o + 15], m), b = corner(x + T[o + 4], y + T[o + 5], z + T[o + 6], T[o + 16], T[o + 17], T[o + 18], u[o + 19], m), c = corner(x + T[o + 8], y + T[o + 9], z + T[o + 10], T[o + 20], T[o + 21], T[o + 22], u[o + 23], m);
    if (a !== b && b !== c && a !== c) I.push(a, b, c);
  }
  return { P: Float64Array.from(P), N: Float64Array.from(N), C: Uint32Array.from(C), M: Uint32Array.from(M), I: Uint32Array.from(I) };
}

/** A small heap: the cheapest first. */
function heap() {
  const cost = [], item = [];
  const swap = (a, b) => { [cost[a], cost[b]] = [cost[b], cost[a]]; [item[a], item[b]] = [item[b], item[a]]; };
  return {
    push(c, v) { let i = cost.push(c) - 1; item.push(v); while (i) { const p = (i - 1) >> 1; if (cost[p] <= cost[i]) break; swap(i, p); i = p; } },
    pop() { const v = item[0], c = cost[0], lastC = cost.pop(), lastV = item.pop(); if (cost.length) { cost[0] = lastC; item[0] = lastV; let i = 0; for (;;) { let k = i * 2 + 1; if (k >= cost.length) break; if (k + 1 < cost.length && cost[k + 1] < cost[k]) k++; if (cost[i] <= cost[k]) break; swap(i, k); i = k; } } return [c, v]; },
    get size() { return cost.length; },
  };
}

/**
 * Folds edges together as long as the surface moves less than `error` metres. Corners keep their own normal and colour,
 * and `tint` says how much a change of colour counts. Stops early at `least` triangles.
 *
 * `crease` says how much a change of direction counts.
 * Materials that `stay` wants keep all their corners.
 * `A` has `k` more numbers for every corner, like how much light there is. They may change by `give` where nothing else would.
 */
export function simplify({ P, N, C, M, I }, { error = 0.001, tint = 0.02, least = 0, A = null, k: many = 0, give = 0.03, stay = null, crease = 0.12 } = {}) {
  const n = M.length, tris = I.length / 3, Q = new Float64Array(n * 10), of = Array.from({ length: n }, () => []), alive = new Uint8Array(tris).fill(1), gone = new Uint8Array(n), stamp = new Uint32Array(n), T = Uint32Array.from(I); let left = tris;
  const plane = (v, a, b, c, d, w) => { const o = v * 10; Q[o] += a * a * w; Q[o + 1] += a * b * w; Q[o + 2] += a * c * w; Q[o + 3] += a * d * w; Q[o + 4] += b * b * w; Q[o + 5] += b * c * w; Q[o + 6] += b * d * w; Q[o + 7] += c * c * w; Q[o + 8] += c * d * w; Q[o + 9] += d * d * w; };
  const normal = (a, b, c) => { const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2]; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; };
  // The same idea for the other numbers: how far they are from a plane through the three corners
  const heavy = (error / give) ** 2, G = A && new Float64Array(n * many * 4), wide = A && new Float64Array(n);
  const slope = (a, b, c, q, l) => {
    const n0 = q.map((v) => v / l), e = (i, j) => [0, 1, 2].map((d) => P[j * 3 + d] - P[i * 3 + d]), u = e(a, b), v = e(a, c), turn = (x, y) => [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], U = turn(v, n0), V = turn(n0, u), w = heavy * Math.min(1, l / 2e-5);
    for (let s = 0; s < many; s++) {
      const s0 = A[a * many + s], su = A[b * many + s] - s0, sv = A[c * many + s] - s0, g = [0, 1, 2].map((d) => (U[d] * su + V[d] * sv) / l), d = s0 - (g[0] * P[a * 3] + g[1] * P[a * 3 + 1] + g[2] * P[a * 3 + 2]);
      for (const i of [a, b, c]) { plane(i, g[0], g[1], g[2], d, w); const o = (i * many + s) * 4; for (let t = 0; t < 3; t++) G[o + t] += g[t] * w; G[o + 3] += d * w; if (!s) wide[i] += w; }
    }
  };
  const edges = new Map();
  for (let t = 0; t < tris; t++) {
    const [a, b, c] = [T[t * 3], T[t * 3 + 1], T[t * 3 + 2]], q = normal(a, b, c), l = Math.hypot(...q); for (const v of [a, b, c]) of[v].push(t); if (l < 1e-14) continue;
    const [x, y, z] = q.map((v) => v / l), d = -(x * P[a * 3] + y * P[a * 3 + 1] + z * P[a * 3 + 2]); for (const v of [a, b, c]) plane(v, x, y, z, d, 1); if (A) slope(a, b, c, q, l);
    for (const [i, j] of [[a, b], [b, c], [c, a]]) { const key = i < j ? i * n + j : j * n + i; const e = edges.get(key); if (e) e.n++; else edges.set(key, { n: 1, i, j, q: [x, y, z] }); }
  }
  // An open edge has to stay where it is
  for (const e of edges.values()) if (e.n === 1) { const dx = P[e.j * 3] - P[e.i * 3], dy = P[e.j * 3 + 1] - P[e.i * 3 + 1], dz = P[e.j * 3 + 2] - P[e.i * 3 + 2]; let x = dy * e.q[2] - dz * e.q[1], y = dz * e.q[0] - dx * e.q[2], z = dx * e.q[1] - dy * e.q[0]; const l = Math.hypot(x, y, z); if (l < 1e-14) continue; x /= l; y /= l; z /= l; const d = -(x * P[e.i * 3] + y * P[e.i * 3 + 1] + z * P[e.i * 3 + 2]); plane(e.i, x, y, z, d, 6); plane(e.j, x, y, z, d, 6); }
  const far = (v, a, b) => { const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2]; let s = 0; for (const o of [a * 10, b * 10]) s += Q[o] * x * x + 2 * Q[o + 1] * x * y + 2 * Q[o + 2] * x * z + 2 * Q[o + 3] * x + Q[o + 4] * y * y + 2 * Q[o + 5] * y * z + 2 * Q[o + 6] * y + Q[o + 7] * z * z + 2 * Q[o + 8] * z + Q[o + 9];
    if (A) for (let t = 0; t < many; t++) { const l = A[v * many + t]; for (const w of [a, b]) { const o = (w * many + t) * 4; s += l * l * wide[w] - 2 * l * (G[o] * x + G[o + 1] * y + G[o + 2] * z + G[o + 3]); } }
    return Math.max(0, s); };
  const colour = (a, b) => { const x = C[a], y = C[b]; return Math.hypot((x & 255) - (y & 255), (x >> 8 & 255) - (y >> 8 & 255), (x >> 16 & 255) - (y >> 16 & 255)) / 255; };
  const bent = (a, b) => 1 - (N[a * 3] * N[b * 3] + N[a * 3 + 1] * N[b * 3 + 1] + N[a * 3 + 2] * N[b * 3 + 2]);
  const price = (a, b) => { const l = Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]); return far(b, a, b) + (colour(a, b) * tint * l * 8) ** 2 + (bent(a, b) * l * crease) ** 2; };
  const H = heap(), offer = (a, b) => { if (M[a] !== M[b] || stay?.(M[a])) return; H.push(price(a, b), [a, b, stamp[a], stamp[b]]); }, most = error * error;
  for (const e of edges.values()) { offer(e.i, e.j); offer(e.j, e.i); }
  while (H.size && left > least) {
    const [cost, [a, b, sa, sb]] = H.pop(); if (cost > most) break; if (gone[a] || gone[b] || stamp[a] !== sa || stamp[b] !== sb) continue;
    let bad = false; for (const t of of[a]) { if (!alive[t]) continue; const v = [T[t * 3], T[t * 3 + 1], T[t * 3 + 2]]; if (v.includes(b)) continue; const q = normal(...v), r = normal(...v.map((x) => (x === a ? b : x))), lq = Math.hypot(...q), lr = Math.hypot(...r); if (lr < 1e-12 || (q[0] * r[0] + q[1] * r[1] + q[2] * r[2]) < 0.35 * lq * lr) { bad = true; break; } }
    if (bad) continue; gone[a] = 1; for (let k = 0; k < 10; k++) Q[b * 10 + k] += Q[a * 10 + k]; if (A) { wide[b] += wide[a]; for (let k = 0; k < many * 4; k++) G[b * many * 4 + k] += G[a * many * 4 + k]; }
    for (const t of of[a]) { if (!alive[t]) continue; const o = t * 3; if (T[o] === b || T[o + 1] === b || T[o + 2] === b) { alive[t] = 0; left--; continue; } for (let k = 0; k < 3; k++) if (T[o + k] === a) T[o + k] = b; of[b].push(t); }
    of[a] = []; of[b] = of[b].filter((t) => alive[t]); stamp[b]++; const near = new Set(); for (const t of of[b]) for (let k = 0; k < 3; k++) if (T[t * 3 + k] !== b) near.add(T[t * 3 + k]); for (const v of near) { offer(v, b); offer(b, v); }
  }
  const at = new Int32Array(n).fill(-1), keep = [], out = []; for (let t = 0; t < tris; t++) if (alive[t]) for (let k = 0; k < 3; k++) { const v = T[t * 3 + k]; if (at[v] < 0) { at[v] = keep.length; keep.push(v); } out.push(at[v]); }
  const pick = (A, k) => { const o = new A.constructor(keep.length * k); keep.forEach((v, i) => { for (let j = 0; j < k; j++) o[i * k + j] = A[v * k + j]; }); return o; };
  return { P: pick(P, 3), N: pick(N, 3), C: pick(C, 1), M: pick(M, 1), I: Uint32Array.from(out), from: Uint32Array.from(keep) };
}

/** The other way round: the loose triangles that the path tracer wants. */
export function loosen({ P, N, C, M, I }) {
  const n = I.length / 3, f = new Float32Array(n * 24), u = new Uint32Array(f.buffer);
  for (let t = 0; t < n; t++) { const o = t * 24, [a, b, c] = [I[t * 3], I[t * 3 + 1], I[t * 3 + 2]]; for (let k = 0; k < 3; k++) { f[o + k] = P[a * 3 + k]; f[o + 4 + k] = P[b * 3 + k] - P[a * 3 + k]; f[o + 8 + k] = P[c * 3 + k] - P[a * 3 + k]; f[o + 12 + k] = N[a * 3 + k]; f[o + 16 + k] = N[b * 3 + k]; f[o + 20 + k] = N[c * 3 + k]; } u[o + 3] = M[a]; u[o + 15] = C[a]; u[o + 19] = C[b]; u[o + 23] = C[c]; }
  return f;
}
