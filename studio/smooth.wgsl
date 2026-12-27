struct P { sw: u32, sh: u32, step: u32, first: u32, sigma: f32, a: f32, b: f32, c: f32 };
@group(0) @binding(0) var<storage, read> acc: array<vec4f>;
@group(0) @binding(1) var<storage, read> guide: array<vec4f>;
@group(0) @binding(2) var<storage, read> src: array<vec4f>;
@group(0) @binding(3) var<storage, read_write> dst: array<vec4f>;
@group(0) @binding(4) var<uniform> p: P;
fn raw(i: u32) -> vec4f { let c = acc[i].w; if (c < 0.5) { return vec4f(0.0); } return vec4f(acc[i].rgb / c / max(guide[i * 2u].rgb / c, vec3f(0.02)), min(c / 24.0, 1.0)); }
fn load1(i: u32) -> vec4f { if (p.first == 1u) { return calm(i); } return src[i]; }
fn grey(c: vec3f) -> f32 { return dot(c, vec3f(0.3, 0.6, 0.1)); }
// A dot that is much brighter than everything around it is a stray, not light
fn calm(i: u32) -> vec4f { let c = raw(i); if (c.w <= 0.0) { return c; } let x = i32(i % p.sw); let y = i32(i / p.sw); var a = 0.0; var b = 0.0; var k = 0;
  for (var dy = -1; dy <= 1; dy++) { for (var dx = -1; dx <= 1; dx++) { if (dx == 0 && dy == 0) { continue; } let X = x + dx; let Y = y + dy; if (X < 0 || Y < 0 || X >= i32(p.sw) || Y >= i32(p.sh)) { continue; } let q = raw(u32(Y) * p.sw + u32(X)); if (q.w <= 0.0) { continue; } k++; let l = grey(q.rgb); if (l > a) { b = a; a = l; } else if (l > b) { b = l; } } }
  let l = grey(c.rgb); if (k > 2 && l > b * 1.05) { return vec4f(c.rgb * (b * 1.05 / l), c.w); } return c; }
fn lum(c: vec3f) -> f32 { return log(0.001 + dot(c, vec3f(0.3, 0.6, 0.1))); }
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= p.sw || id.y >= p.sh) { return; } let i = id.y * p.sw + id.x; let c = load1(i); if (c.w <= 0.0) { dst[i] = vec4f(0.0); return; } let ci = acc[i].w; let n = guide[i * 2u + 1u].xyz / ci; let z = guide[i * 2u + 1u].w / ci; let l = lum(c.rgb); var s = vec3f(0.0); var w = 0.0; let ker = array<f32, 3>(0.375, 0.25, 0.0625);
  for (var dy = -2; dy <= 2; dy++) { for (var dx = -2; dx <= 2; dx++) { let x = i32(id.x) + dx * i32(p.step); let y = i32(id.y) + dy * i32(p.step); if (x < 0 || y < 0 || x >= i32(p.sw) || y >= i32(p.sh)) { continue; } let j = u32(y) * p.sw + u32(x); let q = load1(j); if (q.w <= 0.0) { continue; } let cj = acc[j].w; let nj = guide[j * 2u + 1u].xyz / cj; let zj = guide[j * 2u + 1u].w / cj; let dn = pow(max(0.0, dot(n, nj)), 20.0); let dz = exp(-abs(z - zj) / 0.05); let k = ker[abs(dx)] * ker[abs(dy)] * q.w * dn * dz * exp(-abs(l - lum(q.rgb)) / p.sigma); s += q.rgb * k; w += k; } }
  if (w > 1e-6) { dst[i] = vec4f(s / w, c.w); } else { dst[i] = c; }
}
