struct Node { mn: vec3f, a: u32, mx: vec3f, n: u32 };
struct Mat { alb: vec3f, rough: f32, emi: vec3f, metal: f32, tex: f32, kind: u32, sheen: f32, flags: u32 };
struct Light { p: vec3f, kind: u32, u: vec3f, cdf: f32, v: vec3f, pr: f32, e: vec3f, area: f32, n: vec3f, r: f32 };
struct Cam { pos: vec3f, frame: u32, right: vec3f, w: f32, up: vec3f, h: f32, fwd: vec3f, tanX: f32, shift: vec2f, lens: f32, focus: f32, nLights: u32, spp: u32, mode: u32, people: u32, ox: f32, oy: f32, sw: u32, sh: u32 };
@group(0) @binding(0) var<storage, read> nodes: array<Node>;
@group(0) @binding(1) var<storage, read> tri: array<vec4f>;
@group(0) @binding(2) var<storage, read> sha: array<vec4f>;
@group(0) @binding(3) var<storage, read> mats: array<Mat>;
@group(0) @binding(4) var<storage, read> ligs: array<Light>;
@group(0) @binding(5) var<uniform> cam: Cam;
@group(0) @binding(6) var<storage, read_write> acc: array<vec4f>;
@group(0) @binding(7) var tex: texture_2d_array<f32>;
@group(0) @binding(8) var smp: sampler;
@group(0) @binding(9) var<storage, read_write> guide: array<vec4f>;
const PI = 3.14159265;
var<private> seed: vec4u;
fn next() -> vec4f { seed = seed * 1664525u + 1013904223u; seed.x += seed.y * seed.w; seed.y += seed.z * seed.x; seed.z += seed.x * seed.y; seed.w += seed.y * seed.z; seed ^= seed >> vec4u(16u); seed.x += seed.y * seed.w; seed.y += seed.z * seed.x; seed.z += seed.x * seed.y; seed.w += seed.y * seed.z; return vec4f(seed >> vec4u(8u)) / 16777216.0; }
fn h3(p: vec3i) -> f32 { var h = (u32(p.x) * 374761393u) ^ (u32(p.y) * 668265263u) ^ (u32(p.z) * 2246822519u); h = (h ^ (h >> 13u)) * 1274126177u; return f32((h ^ (h >> 16u)) & 0xffffffu) / 16777216.0; }
fn noise(p: vec3f) -> f32 { let i = vec3i(floor(p)); let f = fract(p); let u = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3i(1, 0, 0)), u.x), mix(h3(i + vec3i(0, 1, 0)), h3(i + vec3i(1, 1, 0)), u.x), u.y), mix(mix(h3(i + vec3i(0, 0, 1)), h3(i + vec3i(1, 0, 1)), u.x), mix(h3(i + vec3i(0, 1, 1)), h3(i + vec3i(1, 1, 1)), u.x), u.y), u.z); }
fn fbm(p: vec3f) -> f32 { return 0.5 * noise(p) + 0.3 * noise(p * 2.1 + 5.0) + 0.2 * noise(p * 4.3 + 9.0); }
struct Hit { t: f32, i: u32, u: f32, v: f32 };
fn hitBox(n: u32, o: vec3f, inv: vec3f, t: f32) -> f32 { let a = (nodes[n].mn - o) * inv; let b = (nodes[n].mx - o) * inv; let lo = min(a, b); let hi = max(a, b); let near = max(max(lo.x, lo.y), max(lo.z, 0.0)); let far = min(min(hi.x, hi.y), min(hi.z, t)); return select(1e30, near, near <= far); }
fn trace(o: vec3f, d: vec3f, tmax: f32, any: bool) -> Hit {
  var h = Hit(tmax, 0xffffffffu, 0.0, 0.0); let inv = 1.0 / select(d, vec3f(1e-9), abs(d) < vec3f(1e-9)); var stack: array<u32, 48>; var sp = 0; var n = 0u;
  for (var guard = 0; guard < 4000; guard++) {
    let c = nodes[n].n; let a = nodes[n].a;
    if (c > 0u) {
      for (var i = a; i < a + c; i++) {
        let v0 = tri[i * 3u]; let e1 = tri[i * 3u + 1u].xyz; let e2 = tri[i * 3u + 2u].xyz; let p = cross(d, e2); let det = dot(e1, p); if (abs(det) < 1e-14) { continue; }
        let f = 1.0 / det; let s = o - v0.xyz; let u = f * dot(s, p); if (u < 0.0 || u > 1.0) { continue; } let q = cross(s, e1); let v = f * dot(d, q); if (v < 0.0 || u + v > 1.0) { continue; } let t = f * dot(e2, q);
        if (t > 1e-5 && t < h.t) { if (any) { if ((mats[bitcast<u32>(v0.w)].flags & 3u) != 0u) { continue; } h.i = i; return h; } h = Hit(t, i, u, v); }
      }
    } else {
      let l = hitBox(a, o, inv, h.t); let r = hitBox(a + 1u, o, inv, h.t);
      if (l < 1e29 && r < 1e29) { if (l <= r) { stack[sp] = a + 1u; n = a; } else { stack[sp] = a; n = a + 1u; } sp++; continue; }
      if (l < 1e29) { n = a; continue; } if (r < 1e29) { n = a + 1u; continue; }
    }
    if (sp == 0) { break; } sp--; n = stack[sp];
  }
  return h;
}
fn frame(n: vec3f) -> mat3x3f { let s = select(-1.0, 1.0, n.z >= 0.0); let a = -1.0 / (s + n.z); let b = n.x * n.y * a; return mat3x3f(vec3f(1.0 + s * n.x * n.x * a, s * b, -s * n.x), vec3f(b, s + n.y * n.y * a, -n.y), n); }
fn sky(d: vec3f) -> vec3f { if (d.z > 0.0) { return vec3f(0.8, 0.69, 0.6) * (0.7 + 0.5 * clamp(d.y + 0.3, 0.0, 1.0)); } return mix(vec3f(0.9, 0.45, 0.35), vec3f(0.12, 0.16, 0.42), clamp(d.y * 2.0 + 0.3, 0.0, 1.0)); }
struct Surf { alb: vec3f, n: vec3f, rough: f32 };
fn detail(m: Mat, p: vec3f, n0: vec3f, base: vec3f) -> Surf {
  var s = Surf(base, n0, m.rough); let e = 0.0012;
  if (m.kind == 1u) { // floor boards, running towards the window
    let w = 0.135; let id = floor(p.x / w); let off = h3(vec3i(i32(id), 3, 1)) * 5.0; let L = 1.5; let seg = floor((p.z + off) / L); let r = h3(vec3i(i32(id), i32(seg), 7)); let q = vec3f(p.x * 26.0 + r * 40.0, r * 30.0, p.z * 1.7 + r * 9.0); let warp = fbm(q * vec3f(0.35, 1.0, 1.0)); let grain = fbm(vec3f(q.x * 3.0 + warp * 7.0, q.y, q.z * 1.6)); let ring = 0.5 + 0.5 * sin((q.x * 0.5 + warp * 6.0) * 3.0);
    s.alb = base * (0.72 + 0.42 * r) * (0.78 + 0.3 * grain + 0.14 * ring); s.alb *= mix(vec3f(1.0), vec3f(1.06, 0.95, 0.86), r); let fx = abs(fract(p.x / w) - 0.5) * w; let fz = abs(fract((p.z + off) / L) - 0.5) * L; let gap = max(smoothstep(w * 0.5 - 0.0022, w * 0.5 - 0.0006, fx), smoothstep(L * 0.5 - 0.0022, L * 0.5 - 0.0006, fz)); s.alb *= 1.0 - 0.75 * gap; s.rough = clamp(m.rough + 0.16 * (grain - 0.5) + 0.3 * gap, 0.12, 1.0); s.n = normalize(n0 + vec3f((noise(vec3f(p.x * 60.0, 1.0, p.z * 5.0)) - 0.5) * 0.035 + (r - 0.5) * 0.012, 0.0, (r - 0.5) * 0.01));
  } else if (m.kind == 2u) { let q = vec3f(p.x * 2.4, p.y * 34.0, p.z * 30.0); let warp = fbm(q * 0.4); let g = fbm(vec3f(q.x + warp, q.y + warp * 5.0, q.z + warp * 5.0)); s.alb = base * (0.62 + 0.75 * g); s.rough = clamp(m.rough + 0.2 * (g - 0.5), 0.15, 1.0);
  } else if (m.kind == 3u) { let g = noise(p * 420.0); let b = fbm(p * 22.0); s.alb = base * (0.84 + 0.18 * g + 0.16 * (b - 0.5)); s.n = normalize(n0 + (vec3f(noise(p * 330.0), noise(p * 330.0 + 31.0), noise(p * 330.0 + 67.0)) - 0.5) * 0.28);
  } else if (m.kind == 4u) { s.alb = base * (0.95 + 0.08 * fbm(p * 5.0)); s.n = normalize(n0 + (vec3f(noise(p * 95.0), noise(p * 95.0 + 31.0), noise(p * 95.0 + 67.0)) - 0.5) * 0.07);
  } else if (m.kind == 5u) { s.alb = base * (0.95 + 0.1 * fbm(p * 60.0)); s.n = normalize(n0 + (vec3f(noise(p * 500.0), noise(p * 500.0 + 31.0), noise(p * 500.0 + 67.0)) - 0.5) * 0.08);
  } else if (m.kind == 9u) { let g = noise(p * 150.0); s.alb = base * (0.74 + 0.36 * g); s.n = normalize(n0 + (vec3f(noise(p * 150.0), noise(p * 150.0 + 31.0), noise(p * 150.0 + 67.0)) - 0.5) * 0.65);
  } else if (m.kind == 8u) { s.alb = base * (0.85 + 0.3 * fbm(p * 30.0)); }
  return s;
}
fn direct(p: vec3f, n: vec3f, first: u32) -> vec3f {
  let r = next(); var i = first; loop { if (r.x < ligs[i].cdf || i + 1u >= cam.nLights) { break; } i++; } let l = ligs[i]; var wi: vec3f; var dist: f32; var pdf: f32;
  if (l.kind == 0u) { let to = l.p - p; let d2 = dot(to, to); let s2 = min(l.r * l.r / d2, 0.9999); let cm = sqrt(1.0 - s2); let c = 1.0 - r.y * (1.0 - cm); let s = sqrt(max(0.0, 1.0 - c * c)); let a = 2.0 * PI * r.z; wi = frame(normalize(to)) * vec3f(cos(a) * s, sin(a) * s, c); dist = sqrt(d2) - l.r; let solid = select(2.0 * PI * (1.0 - cm), PI * s2, s2 < 1e-3); pdf = 1.0 / solid; }
  else { let q = l.p + l.u * (r.y * 2.0 - 1.0) + l.v * (r.z * 2.0 - 1.0); let to = q - p; let d2 = dot(to, to); dist = sqrt(d2); wi = to / dist; let c = dot(-wi, l.n); if (c <= 0.0) { return vec3f(0.0); } pdf = d2 / (c * l.area); }
  let c = dot(n, wi); if (c <= 0.0 || dist < 1e-3) { return vec3f(0.0); } if (trace(p, wi, dist - 0.004, true).i != 0xffffffffu) { return vec3f(0.0); } return l.e * c / (PI * pdf * l.pr);
}
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let W = cam.sw; let H = cam.sh; if (id.x >= W || id.y >= H) { return; } let px = id.y * W + id.x; let gx = id.x + u32(cam.ox); let gy = id.y + u32(cam.oy); var count = 0.0; var sum = vec3f(0.0); var gA = vec3f(0.0); var gN = vec3f(0.0); var gZ = 0.0;
  for (var sN = 0u; sN < cam.spp; sN++) {
    seed = vec4u(gx, gy, cam.frame * cam.spp + sN, (gy * 4096u + gx) * 7u + 3u); next(); next(); let j = next(); let k = next(); let f = vec2f(sqrt(-2.0 * log(max(j.x, 1e-6))) * cos(6.2832 * j.y), sqrt(-2.0 * log(max(j.x, 1e-6))) * sin(6.2832 * j.y)) * 0.42; let s = (vec2f(f32(gx), f32(gy)) + 0.5 + f) / vec2f(cam.w, cam.h) * 2.0 - 1.0;
    let dir = cam.fwd + cam.right * ((s.x + cam.shift.x) * cam.tanX) - cam.up * ((s.y + cam.shift.y) * cam.tanX * cam.h / cam.w); let fp = cam.pos + dir * cam.focus; let a = 6.2832 * k.x; let lr = sqrt(k.y) * cam.lens; var o = cam.pos + cam.right * (cos(a) * lr) + cam.up * (sin(a) * lr); var d = normalize(fp - o);
    var T = vec3f(1.0); var L = vec3f(0.0); var spec = true; var first = true; var bounces = 0; var skip = false; var soft = false;
    for (var step = 0; step < 14; step++) {
      let h = trace(o, d, 1e9, false); if (h.i == 0xffffffffu) { if (first && cam.mode == 1u) { skip = true; break; } L += T * sky(d); if (first) { gA += vec3f(0.5); } break; }
      if (first && ((cam.mode == 1u && h.i < cam.people && mats[bitcast<u32>(tri[h.i * 3u].w)].kind != 7u) || (cam.mode == 2u && h.i >= cam.people))) { skip = true; break; }
      let v0 = tri[h.i * 3u]; let m = mats[bitcast<u32>(v0.w)]; let e1 = tri[h.i * 3u + 1u].xyz; let e2 = tri[h.i * 3u + 2u].xyz; let s0 = sha[h.i * 3u]; let s1 = sha[h.i * 3u + 1u]; let s2 = sha[h.i * 3u + 2u]; let w0 = 1.0 - h.u - h.v; let p = o + d * h.t; var ng = normalize(cross(e1, e2)); if (dot(ng, d) > 0.0) { ng = -ng; }
      var n = normalize(s0.xyz * w0 + s1.xyz * h.u + s2.xyz * h.v); if (dot(n, ng) < 0.0) { n = -n; }
      if (m.kind == 7u) { let c = abs(dot(n, d)); let F = 0.04 + 0.96 * pow(1.0 - c, 5.0); if (next().x < F) { if (first && cam.mode != 0u) { skip = true; break; } d = reflect(d, n); o = p + ng * 1e-4; } else { T *= 0.985; o = p - ng * 1e-4; } continue; }
      var base = m.alb; let ti = i32(m.tex);
      if (ti >= 0) { let uv = unpack2x16unorm(bitcast<u32>(s0.w)) * w0 + unpack2x16unorm(bitcast<u32>(s1.w)) * h.u + unpack2x16unorm(bitcast<u32>(s2.w)) * h.v; base *= pow(textureSampleLevel(tex, smp, vec2f(uv.x, 1.0 - uv.y), ti, 0.0).rgb, vec3f(2.2)); }
      else { let c = unpack4x8unorm(bitcast<u32>(s0.w)).rgb * w0 + unpack4x8unorm(bitcast<u32>(s1.w)).rgb * h.u + unpack4x8unorm(bitcast<u32>(s2.w)).rgb * h.v; base *= c * c; }
      if ((m.flags & 4u) != 0u) { if (spec || (m.flags & 1u) == 0u) { var e = m.emi * base; if (!first) { e = min(e, vec3f(4.0)); } L += T * e; } if (first) { gA += vec3f(1.0); gN += n; gZ += h.t; } break; }
      let sf = detail(m, p, n, base); n = sf.n; let nv = max(dot(n, -d), 1e-3); if (first) { gA += sf.alb; gN += n; gZ += h.t; first = false; }
      bounces++; if (bounces > 7) { break; }
      let q = next(); o = p + ng * 2e-4; let F0 = mix(vec3f(0.04), sf.alb, m.metal); let F = F0 + (max(vec3f(1.0 - sf.rough), F0) - F0) * pow(1.0 - nv, 5.0); var ps = 0.0; if (m.metal > 0.5) { ps = 1.0; } else if (sf.rough < 0.75) { ps = clamp((F.x + F.y + F.z) / 3.0 * 1.6, 0.06, 0.8); }
      if (q.x < ps) { let al = max(sf.rough * sf.rough, 0.002); let B = frame(n); let ve = -d * B; let vh = normalize(vec3f(al * ve.x, al * ve.y, max(ve.z, 1e-3))); let l2 = vh.x * vh.x + vh.y * vh.y; let t1 = select(vec3f(1.0, 0.0, 0.0), vec3f(-vh.y, vh.x, 0.0) / sqrt(l2), l2 > 1e-8); let t2 = cross(vh, t1); let r = sqrt(q.y); let ph = 2.0 * PI * q.z; let a1 = r * cos(ph); var a2 = r * sin(ph); let ss = 0.5 * (1.0 + vh.z); a2 = (1.0 - ss) * sqrt(max(0.0, 1.0 - a1 * a1)) + ss * a2; let nh = a1 * t1 + a2 * t2 + sqrt(max(0.0, 1.0 - a1 * a1 - a2 * a2)) * vh; let hh = B * normalize(vec3f(al * nh.x, al * nh.y, max(0.0, nh.z))); d = reflect(d, hh); let nl = dot(n, d); if (nl <= 0.0 || dot(d, ng) <= 0.0) { break; } let Fh = F0 + (1.0 - F0) * pow(1.0 - max(dot(d, hh), 0.0), 5.0); let G = 2.0 * nl / (nl + sqrt(al * al + (1.0 - al * al) * nl * nl)); T *= Fh * G / ps; spec = !soft;
      } else { var k2 = (1.0 - F * select(0.0, 1.0, ps > 0.0)) / (1.0 - ps); var alb = sf.alb; if (m.sheen > 0.0) { alb += (sf.alb * 0.7 + 0.12) * m.sheen * pow(1.0 - nv, 3.0); } T *= alb * k2; var Ld = direct(o, n, 0u) + min(direct(o, n, 6u), vec3f(6.0));
        if (bounces > 1) { Ld = min(Ld, vec3f(5.0)); } L += T * Ld; let B = frame(n); let r = sqrt(q.y); let ph = 2.0 * PI * q.z; d = normalize(B * vec3f(r * cos(ph), r * sin(ph), sqrt(max(0.0, 1.0 - q.y)))); if (dot(d, ng) <= 0.0) { break; } spec = false; soft = true; }
      if (bounces > 3) { let c = clamp(max(T.x, max(T.y, T.z)), 0.05, 0.96); if (q.w > c) { break; } T /= c; }
    }
    if (skip) { continue; } count += 1.0;
    if (!(L.x < 1e6 && L.y < 1e6 && L.z < 1e6)) { L = vec3f(0.0); } sum += min(L, vec3f(40.0));
  }
  acc[px] += vec4f(sum, count); guide[px * 2u] += vec4f(gA, count); guide[px * 2u + 1u] += vec4f(gN, gZ);
}
