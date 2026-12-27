// Boxes in boxes, so that a ray only has to look at a few triangles
export function sortBoxes(T) {
  const N = T.length / 24;
  // Boxes in boxes, so that a ray only has to look at a few triangles
  const lo = new Float32Array(N * 3), hi = new Float32Array(N * 3), ce = new Float32Array(N * 3), ix = new Uint32Array(N);
  for (let i = 0; i < N; i++) { ix[i] = i; for (let k = 0; k < 3; k++) { const a = T[i * 24 + k], b = a + T[i * 24 + 4 + k], c = a + T[i * 24 + 8 + k]; lo[i * 3 + k] = Math.min(a, b, c); hi[i * 3 + k] = Math.max(a, b, c); ce[i * 3 + k] = (lo[i * 3 + k] + hi[i * 3 + k]) / 2; } }
  const nodes = new Float32Array(N * 2 * 8), nu = new Uint32Array(nodes.buffer); let used = 1; const B = 16;
  const area = (b) => { const x = Math.max(0, b[3] - b[0]), y = Math.max(0, b[4] - b[1]), z = Math.max(0, b[5] - b[2]); return x * y + y * z + z * x; };
  const fresh = () => [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], grow = (b, i) => { for (let k = 0; k < 3; k++) { if (lo[i * 3 + k] < b[k]) b[k] = lo[i * 3 + k]; if (hi[i * 3 + k] > b[k + 3]) b[k + 3] = hi[i * 3 + k]; } }, join = (b, c) => { for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], c[k]); b[k + 3] = Math.max(b[k + 3], c[k + 3]); } };
  const stack = [[0, 0, N]]; let deep = 0;
  while (stack.length) {
    const [n, from, count, d = 1] = stack.pop(); deep = Math.max(deep, d); const b = fresh(), cb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let i = from; i < from + count; i++) { const t = ix[i]; grow(b, t); for (let k = 0; k < 3; k++) { const c = ce[t * 3 + k]; if (c < cb[k]) cb[k] = c; if (c > cb[k + 3]) cb[k + 3] = c; } }
    const O = n * 8; for (let k = 0; k < 3; k++) { nodes[O + k] = b[k]; nodes[O + 4 + k] = b[k + 3]; }
    let best = 1e30, ax = -1, sp = 0; if (count > 2) for (let k = 0; k < 3; k++) { const w = cb[k + 3] - cb[k]; if (w < 1e-7) continue; const bb = Array.from({ length: B }, fresh), bc = new Uint32Array(B), s = B / w * 0.9999; for (let i = from; i < from + count; i++) { const t = ix[i], q = Math.floor((ce[t * 3 + k] - cb[k]) * s); grow(bb[q], t); bc[q]++; } const la = [], a = fresh(); let c = 0; for (let q = 0; q < B - 1; q++) { join(a, bb[q]); c += bc[q]; la.push(c ? area(a) * c : 0); } const r = fresh(); c = 0; for (let q = B - 1; q > 0; q--) { join(r, bb[q]); c += bc[q]; const cost = la[q - 1] + (c ? area(r) * c : 0); if (c && c < count && cost < best) { best = cost; ax = k; sp = q; } } }
    if (count <= 2 || ax < 0 || (count <= 6 && best > area(b) * (count - 0.8)) || d > 44) { nu[O + 3] = from; nu[O + 7] = count; continue; }
    const s = B / (cb[ax + 3] - cb[ax]) * 0.9999; let i = from, j = from + count - 1; while (i <= j) { if (Math.floor((ce[ix[i] * 3 + ax] - cb[ax]) * s) < sp) i++; else { const t = ix[i]; ix[i] = ix[j]; ix[j--] = t; } }
    const L = used; used += 2; nu[O + 3] = L; nu[O + 7] = 0; stack.push([L, from, i - from, d + 1], [L + 1, i, from + count - i, d + 1]);
  }
  const A = new Float32Array(N * 12), S = new Float32Array(N * 12), Tu = new Uint32Array(T.buffer), Au = new Uint32Array(A.buffer), Su = new Uint32Array(S.buffer); for (let i = 0; i < N; i++) for (let k = 0; k < 12; k++) { Au[i * 12 + k] = Tu[ix[i] * 24 + k]; Su[i * 12 + k] = Tu[ix[i] * 24 + 12 + k]; }
  return { A, S, nodes: nodes.slice(0, used * 8), deep };
}
