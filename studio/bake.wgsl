// How much light falls on a point, kept apart for every group of lamps. The start of this file is light.wgsl.
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) {
  let at = id.x + cam.sw; if (at >= cam.sh) { return; } let p0 = points[at * 2u]; let n0 = points[at * 2u + 1u]; var sum = array<vec3f, 4>(vec3f(0.0), vec3f(0.0), vec3f(0.0), vec3f(0.0)); var inside = 0.0;
  for (var sN = 0u; sN < cam.spp; sN++) {
    seed = vec4u(at, at / 977u + 13u, cam.frame * cam.spp + sN, at * 7u + 3u); next(); next();
    var n = n0.xyz; if (n0.w > 0.5 && (sN & 1u) == 1u) { n = -n; } var o = p0.xyz + n * 0.003; var T = vec3f(1.0); var first = true; var d = vec3f(0.0); var got = array<vec3f, 4>(vec3f(0.0), vec3f(0.0), vec3f(0.0), vec3f(0.0));
    for (var bounce = 0; bounce < 7; bounce++) {
      let a = direct(o, n, 0u); got[GROUP[picked]] += T * min(a, vec3f(select(8.0, 60.0, first))); let b = direct(o, n, BIGu); got[GROUP[picked]] += T * min(b, vec3f(6.0));
      let q = next(); let B = frame(n); let r = sqrt(q.y); let ph = 2.0 * PI * q.z; d = normalize(B * vec3f(r * cos(ph), r * sin(ph), sqrt(max(0.0, 1.0 - q.y))));
      var h: Hit; var through = 0; loop { h = trace(o, d, 1e9, false); if (h.i == 0xffffffffu || through > 5 || mats[bitcast<u32>(tri[h.i * 3u].w)].kind != 7u) { break; } o = o + d * (h.t + 1e-4); through++; }
      if (h.i == 0xffffffffu) { got[3] += T * sky(d); break; }
      let v0 = tri[h.i * 3u]; let mi = bitcast<u32>(v0.w); let m = mats[mi]; let e1 = tri[h.i * 3u + 1u].xyz; let e2 = tri[h.i * 3u + 2u].xyz; let s0 = sha[h.i * 3u]; let s1 = sha[h.i * 3u + 1u]; let s2 = sha[h.i * 3u + 2u]; let w0 = 1.0 - h.u - h.v;
      var ng = normalize(cross(e1, e2)); if (dot(ng, d) > 0.0) { ng = -ng; } var nn = normalize(s0.xyz * w0 + s1.xyz * h.u + s2.xyz * h.v); if (first && m.kind != 8u && dot(nn, d) > 0.02) { inside += 1.0; } if (dot(nn, ng) < 0.0) { nn = -nn; }
      var base = m.alb; let ti = i32(m.tex);
      if (ti >= 0) { let uv = unpack2x16unorm(bitcast<u32>(s0.w)) * w0 + unpack2x16unorm(bitcast<u32>(s1.w)) * h.u + unpack2x16unorm(bitcast<u32>(s2.w)) * h.v; base *= pow(textureSampleLevel(tex, smp, vec2f(uv.x, 1.0 - uv.y), ti, 0.0).rgb, vec3f(2.2)); }
      else { let c = unpack4x8unorm(bitcast<u32>(s0.w)).rgb * w0 + unpack4x8unorm(bitcast<u32>(s1.w)).rgb * h.u + unpack4x8unorm(bitcast<u32>(s2.w)).rgb * h.v; base *= c * c; }
      if ((m.flags & 4u) != 0u) { if ((m.flags & 1u) == 0u) { got[GLOW[mi]] += T * min(m.emi * base, vec3f(6.0)); } break; }
      T *= base * 0.96; n = nn; o = o + d * h.t + ng * 2e-4; first = false;
      if (bounce > 2) { let c = clamp(max(T.x, max(T.y, T.z)), 0.05, 0.96); if (q.w > c) { break; } T /= c; }
    }
    for (var g = 0; g < 4; g++) { if (all(got[g] < vec3f(1e6))) { sum[g] += min(got[g], vec3f(90.0)); } }
  }
  for (var g = 0u; g < 4u; g++) { acc[at * 4u + g] += vec4f(sum[g], select(f32(cam.spp), inside, g == 1u)); }
}
