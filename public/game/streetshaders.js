// How the street looks: bricks, windows with rooms behind them, asphalt, grass, leaves and the sky. Nothing is a
// photo, all of it is worked out for every dot. The light comes from the sun or the moon with real shadows, from
// the sky, and at night from the lamps, whose light on the ground is a small picture (uGround, see outside.js).
import { FILM, FRAG_COMMON, START } from './shaders.js';
import { ROAD, SKATE, PARKING } from '../../lib/block.js';

const f = (n) => { const s = String(Math.round(n * 1e5) / 1e5); return s.includes('.') ? s : `${s}.0`; };

export const CITY_VERT = `${START}
layout(location = 0) in vec3 aPos; layout(location = 1) in vec3 aNorm; layout(location = 2) in vec4 aCol; layout(location = 3) in vec2 aUv; layout(location = 4) in uvec4 aKind;
uniform mat4 uView, uModel; uniform float uTime, uWind; out vec3 vPos, vNorm, vCol; out vec2 vUv; out float vRough; flat out ivec4 vKind;
void main() {
  vec4 w = uModel * vec4(aPos, 1.0); if (uWind > 0.0) { float k = clamp(aPos.y * 0.22, 0.0, 1.6) * uWind; w.xz += vec2(sin(uTime * 1.1 + w.x * 0.5 + w.z * 0.3), cos(uTime * 0.9 + w.z * 0.6)) * 0.035 * k; if (aKind.x == 4u) w.xyz += vec3(sin(uTime * 3.1 + w.x * 7.0), sin(uTime * 2.7 + w.z * 6.0), sin(uTime * 3.4 + w.y * 8.0)) * 0.012 * uWind; }
  vPos = w.xyz; vNorm = mat3(uModel) * aNorm; vCol = aCol.rgb * aCol.rgb; vRough = aCol.a; vUv = aUv; vKind = ivec4(aKind); gl_Position = uView * w;
}`;
/** Only how far away things are, for the shadows. */
export const DEPTH_VERT = `${START}layout(location = 0) in vec3 aPos; uniform mat4 uView, uModel; void main() { gl_Position = uView * uModel * vec4(aPos, 1.0); }`;
export const DEPTH_FRAG = `${START}void main() {}`;

const LIGHT = `
in vec3 vPos, vNorm, vCol; in vec2 vUv; in float vRough; flat in ivec4 vKind; out vec4 outColor;
uniform sampler2D uGround, uSigns; uniform vec4 uGroundAt; uniform vec3 uSkyLight, uEarthLight, uLampC, uShopC; uniform float uNight, uTime; uniform vec4 uHouse[9];
/** Light from everywhere except the sun. */
vec3 around(vec3 p, vec3 n) {
  vec2 at = (p.xz + n.xz * 0.6 - uGroundAt.xy) * uGroundAt.zw; vec4 g = texture(uGround, at); float h = max(p.y, 0.0), up = n.y * 0.5 + 0.5, open = mix(g.b, 1.0, smoothstep(0.0, 8.0, h)); vec3 c = mix(uEarthLight, uSkyLight, up) * open * mix(0.62, 1.0, max(n.y, smoothstep(0.0, 26.0, h)));
  if (uNight > 0.02) {
    vec2 e = uGroundAt.zw * 1.2; vec2 q = vec2(texture(uGround, at + vec2(e.x, 0.0)).r - texture(uGround, at - vec2(e.x, 0.0)).r, texture(uGround, at + vec2(0.0, e.y)).r - texture(uGround, at - vec2(0.0, e.y)).r) * 3.0; vec3 l = normalize(vec3(q.x, 0.42 - min(h * 0.08, 0.5), q.y));
    float far = h < 3.4 ? 1.0 + h * 0.12 : 1.4 * exp(-(h - 3.4) * 0.5), face = mix(1.0, clamp(dot(n, l) * 0.8 + 0.35, 0.05, 1.15), 1.0 - max(n.y, 0.0)); c += uLampC * g.r * g.r * 4.0 * far * face; c += uShopC * g.g * g.g * 4.0 * exp(-h * 0.55) * (0.6 + 0.4 * max(-n.y, max(n.y, 0.0)));
  } return c;
}
vec3 haze(vec3 c) { float d = distance(uEye, vPos); return mix(c, sky(normalize(vec3(vPos.x - uEye.x, max(1.0, vPos.y * 0.4), vPos.z - uEye.z))), (1.0 - exp(-d * d * 0.00003)) * 0.85); }
vec3 lit(vec3 p, vec3 n, vec3 bent, vec3 alb, float rough, float metal, vec3 extra) {
  vec3 v = normalize(uEye - p), N = normalize(n + bent), l = around(p, n) * (1.0 + 0.5 * dot(N - n, vec3(0.3, 0.8, 0.2))) + extra; float nv = max(dot(N, v), 0.0), nl = dot(N, uSunTo.xyz); vec3 F0 = mix(vec3(0.04), alb, metal), F = F0 + (max(vec3(1.0 - rough), F0) - F0) * pow(1.0 - nv, 5.0), c = alb * (1.0 - metal) * l;
  if (nl > 0.0 && uSunTo.w > 0.0) { float s = sunlit(p, n); if (s > 0.0) c += (alb * (1.0 - metal) + sunShine(N, v, rough, F0)) * uSunC * nl * s; }
  if (rough < 0.75) { vec3 r = reflect(-v, N); c += F * mix(l * 0.6, sky(vec3(r.x, abs(r.y), r.z)), smoothstep(-0.1, 0.25, r.y)) * (1.0 - rough); } return c;
}
/** Bricks in rows. Gives back how bright, and how much of it is the stuff in between. The place q is in metres. */
vec2 bricks(vec2 q, out vec2 edge) {
  vec2 s = vec2(0.24, 0.08), w = fwidth(q); float row = floor(q.y / s.y); q.x += mod(row, 2.0) * 0.12; vec2 id = vec2(floor(q.x / s.x), row), a = abs(fract(q / s) - 0.5) * s, d = s * 0.5 - a; float near = 1.0 - smoothstep(0.012, 0.045, max(w.x, w.y)), r = hash(ivec3(id, 11)), r2 = hash(ivec3(id, 12));
  float gap = (1.0 - smoothstep(0.004, 0.0065 + w.x, d.x)) * 0.9; gap = max(gap, 1.0 - smoothstep(0.004, 0.0065 + w.y, d.y)); edge = vec2(0.0); edge.x = (1.0 - smoothstep(0.003, 0.014, d.x)) * sign(fract(q.x / s.x) - 0.5) * 0.45 * near; edge.y = (1.0 - smoothstep(0.003, 0.014, d.y)) * sign(fract(q.y / s.y) - 0.5) * 0.45 * near;
  return vec2(mix(1.0, 0.72 + 0.45 * r + (r2 > 0.93 ? -0.25 : 0.0), 0.35 + 0.65 * near), mix(0.16, gap, near));
}
`;

export const CITY_FRAG = `${START}${FILM}${FRAG_COMMON}${LIGHT}
/** What is behind a window. The place on the glass is m, and d the way into the room, x right, y up, z in. */
vec3 room(vec2 m, vec3 d, vec3 size, ivec3 id, float on, vec3 glow, float tv) {
  vec3 t = vec3(((d.x > 0.0 ? size.x : -size.x) - m.x) / (abs(d.x) < 1e-4 ? 1e-4 : d.x), ((d.y > 0.0 ? size.y : -size.y) - m.y) / (abs(d.y) < 1e-4 ? 1e-4 : d.y), size.z / max(d.z, 1e-3)); float k = min(t.x, min(t.y, t.z)); vec3 q = vec3(m, 0.0) + d * k; float r = hash(id), r2 = hash(id + 7);
  vec3 wall = mix(vec3(0.62, 0.5, 0.36), mix(vec3(0.35, 0.42, 0.44), vec3(0.6, 0.35, 0.28), r2), r * 0.7); vec3 c = wall * (0.55 + 0.45 * (q.y / size.y * 0.5 + 0.5));
  if (k == t.y) c = d.y > 0.0 ? vec3(0.8, 0.74, 0.62) : vec3(0.22, 0.14, 0.09); else if (k == t.z) { vec2 p = vec2(q.x + (r - 0.5) * 0.8, q.y); if (abs(p.x) < 0.34 && abs(p.y - 0.25) < 0.24) c = mix(vec3(0.7, 0.35, 0.2), vec3(0.2, 0.42, 0.5), r2); if (r2 > 0.4 && abs(p.x + 0.55) < 0.3 && p.y < -0.25) c = vec3(0.2, 0.12, 0.08); }
  float lamp = exp(-3.2 * length(q - vec3((r2 - 0.5) * 0.9, size.y - 0.35, size.z * 0.55))); c *= 0.35 + 0.9 * lamp + 0.3 * (1.0 - q.z / size.z);
  vec3 blue = vec3(0.35, 0.6, 1.0) * (0.55 + 0.25 * sin(uTime * 7.0 + r * 40.0) + 0.2 * sin(uTime * 13.1 + r2 * 30.0)); return c * mix(vec3(0.03, 0.035, 0.05), mix(glow, blue, tv), on);
}
vec3 glass(vec3 inside, vec3 n, vec3 v, float wobble) {
  vec3 N = normalize(n + wobble * vec3(0.02, 0.012, 0.02)), r = reflect(-v, N); float F = 0.05 + 0.95 * pow(1.0 - max(dot(N, v), 0.0), 5.0); float edge = 0.12 + 0.1 * sin(r.x * 9.0) * sin(r.z * 7.0); vec3 c = r.y > edge ? sky(r) : mix(uEarthLight, uSkyLight, 0.3) * 0.32; c = mix(c, sky(vec3(r.x, abs(r.y) + 0.05, r.z)), smoothstep(edge - 0.03, edge + 0.05, r.y));
  float s = max(dot(r, uSunTo.xyz), 0.0); return inside * (1.0 - F) + c * F + uSunC * pow(s, 900.0) * 6.0 * uSunTo.w * F;
}
void main() {
  int kind = vKind.x; vec3 n = normalize(vNorm), v = normalize(uEye - vPos), base = vCol, c; if (kind != 4 && dot(n, v) < 0.0) n = -n; float rough = vRough; vec4 house = uHouse[min(vKind.y, 8)]; vec3 warm = vec3(1.0, 0.74, 0.42) * mix(0.42, 1.15, uNight);
  if (kind == 1) { // floors with windows: x counts the windows, y the floors
    vec2 cell = floor(vUv), m = (fract(vUv) - 0.5) * vec2(1.64, 2.9), w = fwidth(vUv) * vec2(1.64, 2.9), ws = vec2(0.46, 0.76), q = m - vec2(0.0, 0.06); float far = max(w.x, w.y), d = max(abs(q.x) - ws.x, abs(q.y) - ws.y), hole = 1.0 - smoothstep(-0.5, 0.5, d / max(max(w.x, w.y), 0.004));
    vec3 tx = normalize(cross(vec3(0.0, 1.0, 0.0), n)), V = vec3(dot(v, tx), v.y, max(dot(v, n), 0.02)); ivec3 id = ivec3(cell, vKind.y * 16 + vKind.z); vec2 e; vec2 b = bricks(vec2(m.x + cell.x * 1.64, m.y + cell.y * 2.9), e); vec3 cream = vec3(0.68, 0.57, 0.42);
    if (hole < 0.999) {
      vec3 alb = mix(base * b.x, vec3(0.42, 0.36, 0.3), b.y * 0.55) * (0.88 + 0.2 * smoothNoise(vPos * 0.7)); float dirt = smoothstep(0.0, -0.9, m.y + ws.y) * 0.0; alb *= 1.0 - dirt; vec3 bent = (tx * e.x + vec3(0.0, e.y, 0.0)); float rim = max(abs(q.x) - ws.x - 0.09, abs(q.y - 0.02) - ws.y - 0.1), stone = 1.0 - smoothstep(0.0, max(far, 0.004), rim), sill = step(abs(q.x), ws.x + 0.14) * step(abs(q.y + ws.y + 0.07), 0.06), band = 1.0 - smoothstep(0.05, 0.05 + max(w.y, 0.004), abs(m.y + 1.38));
      float st = max(max(stone, sill), band); alb = mix(alb, cream * (0.85 + 0.2 * smoothNoise(vPos * 9.0)), st); bent *= 1.0 - st; alb *= 1.0 - 0.35 * (1.0 - smoothstep(0.0, 0.16, abs(q.x) < ws.x + 0.12 ? -(q.y + ws.y + 0.13) : 9.0)) * step(q.y, -ws.y - 0.13); c = lit(vPos, n, bent, alb, 0.9, 0.0, vec3(0.0));
    }
    if (hole > 0.001) {
      float deep = 0.15; vec2 at = q - V.xy / V.z * deep; vec3 inside, win; vec2 over = abs(at) - ws; float on = hash(id) < house.x ? house.y : 0.0, r = hash(id + 3);
      if (max(over.x, over.y) > 0.0) { vec3 nn = over.x > over.y ? tx * -sign(at.x) : vec3(0.0, -sign(at.y), 0.0); float k = clamp(max(over.x, over.y) / deep * V.z, 0.0, 1.0); win = lit(vPos, nn, vec3(0.0), cream * 0.8, 0.9, 0.0, vec3(0.0)) * (0.5 + 0.4 * k); }
      else {
        float fw = max(far, 0.003), bar = min(min(ws.x - abs(at.x), ws.y - abs(at.y)) - 0.055, min(abs(at.x) - 0.024, abs(at.y - 0.22) - 0.02)); vec3 glow = warm * (1.5 + 0.9 * r) * mix(0.45, 1.0, uNight); float tv = r > 0.86 ? on * uNight : 0.0; if (house.z > 0.5 && r > 0.55) { tv = on; }
        inside = room(vec2(at.x + (r - 0.5) * 0.4, at.y - 0.1), normalize(vec3(-V.xy, V.z)), vec3(0.95, 1.2, 2.4), id, on, glow, tv);
        float open = 0.5 + 0.5 * hash(id + 5), wave = 0.75 + 0.25 * sin(at.x * 70.0 + r * 9.0), cloth = smoothstep(open - 0.02, open + 0.02, abs(at.x) / ws.x); if (r > 0.8) cloth = max(cloth, smoothstep(0.1, 0.12, at.y)); vec3 color = mix(vec3(0.75, 0.66, 0.52), mix(vec3(0.5, 0.2, 0.16), vec3(0.25, 0.4, 0.42), hash(id + 9)), step(0.5, r)); inside = mix(inside, color * wave * (glow * on * 0.42 + around(vPos, n) * 0.4), cloth);
        win = glass(inside, n, v, hash(id + 13) - 0.5); vec3 frame = lit(vPos, n, vec3(0.0), vec3(0.72, 0.66, 0.55), 0.6, 0.0, vec3(0.0)) * 0.85; win = mix(win, frame, (1.0 - smoothstep(-0.5, 0.5, bar / fw)) * clamp(0.06 / fw, 0.25, 1.0)); float shade = smoothstep(ws.y, ws.y - 0.2, at.y) * 0.35 + 0.65; win *= mix(shade, 1.0, on * uNight);
      } c = hole > 0.999 ? win : mix(c, win, hole);
    }
  } else if (kind == 6) { // shop windows
    vec3 tx = normalize(cross(vec3(0.0, 1.0, 0.0), n)), V = vec3(dot(v, tx), v.y, max(dot(v, n), 0.02)), d = normalize(vec3(-V.xy, V.z)); vec2 m = vec2(vUv.x, vUv.y - 1.5); float on = house.y; int what = vKind.w; vec3 glow = what == 2 ? vec3(0.7, 0.42, 1.0) : warm; vec3 inside = room(m, d, vec3(1.7, 1.45, 3.0), ivec3(vKind.y, vKind.z, 40), on, glow * 1.7, 0.0);
    { vec3 q = vec3(m, 0.0) + d * (2.7 / d.z); vec2 g = vec2(q.x / 0.42, (q.y + 1.0) / 0.46), id = floor(g), a = fract(g); if (abs(q.x) < 1.5 && q.y > -0.95 && q.y < 0.9) { float r = hash(ivec3(id, vKind.y + 50)); vec3 k = mix(vec3(0.6, 0.25, 0.18), mix(vec3(0.2, 0.45, 0.45), vec3(0.75, 0.55, 0.25), step(0.6, r)), step(0.3, r)); if (what == 2) k = (r > 0.5 ? vec3(0.2, 0.9, 1.0) : vec3(1.0, 0.25, 0.7)) * (0.7 + 0.5 * sin(uTime * (2.0 + r * 5.0) + r * 20.0)) * 1.6; inside = mix(inside, (a.y < 0.1 ? vec3(0.25, 0.15, 0.09) : a.x > 0.12 && a.x < 0.12 + 0.76 * (0.6 + 0.4 * r) && a.y < 0.35 + 0.5 * r ? k : inside / max(glow * on, vec3(0.05)) * 0.6) * mix(vec3(0.04), glow * 0.8, on), 0.9); } }
    { vec3 q = vec3(m, 0.0) + d * (1.5 / d.z); float x = abs(fract(q.x / 1.1 + 0.25) - 0.5) * 1.1; if (abs(q.x) < 1.65) { if (q.y < -0.62 && x < 0.38) inside = vec3(0.26, 0.15, 0.09) * mix(0.05, 0.9, on) * (0.6 + 0.6 * smoothstep(-1.4, -0.6, q.y)); if (what == 1 && abs(q.y + 0.56) < 0.06 && x < 0.12) inside = vec3(0.8, 0.76, 0.66) * mix(0.05, 0.9, on); } }
    { vec3 q = vec3(m, 0.0) + d * (0.8 / d.z); float x = abs(fract(q.x / 1.15) - 0.5) * 1.15; vec2 p = vec2(x, q.y - 0.62); if (abs(q.x) < 1.6) { if (length(p * vec2(1.0, 1.3)) < 0.11) inside = mix(vec3(0.5, 0.45, 0.36) * 0.3, glow * 5.0, on); else inside += glow * on * 0.12 * exp(-length(p) * 5.0); if (x < 0.008 && p.y > 0.05) inside *= 0.4; } }
    c = glass(inside, n, v, 0.0);
  } else if (kind == 4) { // leaves let some light through
    if (dot(n, v) < 0.0) n = -n; vec3 alb = base * (0.8 + 0.4 * noise(vPos * 3.0)); if (vKind.z == 1) { float a = noise(vPos * 19.0), b = noise(vPos * 31.0 + 7.0); alb *= 0.25 + 1.3 * a * a; n = normalize(n + (vec3(a, b, noise(vPos * 23.0 + 3.0)) - 0.5) * 1.6); } vec3 sun = vec3(0.0); float nl = dot(n, uSunTo.xyz); if (uSunTo.w > 0.0) { float s = sunlit(vPos + uSunTo.xyz * 0.22, n); sun = uSunC * s * (max(nl, 0.0) * 0.75 + 0.3 + 0.55 * max(-nl, 0.0)) * mix(vec3(1.0), vec3(1.1, 1.25, 0.5), step(nl, 0.0)); } c = alb * (around(vPos, normalize(n + vec3(0.0, 0.7, 0.0))) * (0.55 + 0.45 * abs(vUv.x * 2.0 - 1.0) * 0.4 + 0.2) + sun) + vec3(0.02) * sun * pow(max(dot(reflect(-v, n), uSunTo.xyz), 0.0), 20.0);
  } else if (kind == 5) { float on = vKind.w == 1 ? step(0.5, fract(uTime * 0.45)) * house.y : smoothstep(0.12, 0.5, uNight) * (vKind.y < 8 ? house.y : 1.0); c = mix(base * around(vPos, n) + uSunC * max(dot(n, uSunTo.xyz), 0.0) * base * 0.5, base * (vKind.w == 1 ? 5.0 : 6.5), on);
  } else if (kind == 7) { vec4 pic = texture(uSigns, vUv); vec3 t = pow(pic.rgb, vec3(2.2)); if (vKind.z == 1) c = t * mix(0.5, 3.2, house.y) + t * around(vPos, n) * 0.5; else c = lit(vPos, n, vec3(0.0), t, 0.7, 0.0, warm * (vKind.z == 2 ? 0.8 : 0.45) * uNight * house.y);
  } else if (kind == 8) { float on = house.y; if (vKind.z > 2) on *= house.z * (0.65 + 0.35 * sin(uTime * 2.6 + float(vKind.z) * 1.7 + vPos.y)); else if (vKind.z == 2) on *= 0.6 + 0.4 * sin(uTime * 3.0 + vPos.x * 9.0); c = lit(vPos, n, vec3(0.0), base * 0.25 + 0.03, 0.6, 0.0, vec3(0.0)) + base * on * mix(1.6, 4.2, uNight);
  } else {
    vec3 alb = base, bent = vec3(0.0), tx = abs(n.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : normalize(cross(vec3(0.0, 1.0, 0.0), n)); float metal = 0.0; vec2 w = fwidth(vUv); float far = max(w.x, w.y);
    if (kind == 2 || kind == 12) { vec2 e; vec2 b = bricks(vUv, e); alb = mix(base * b.x, vec3(0.4, 0.34, 0.28), b.y * 0.55) * (0.85 + 0.22 * smoothNoise(vPos * 0.8)); bent = tx * e.x + vec3(0.0, e.y, 0.0); if (kind == 2 && vUv.y < 0.42) { alb = vec3(0.46, 0.4, 0.33) * (0.85 + 0.25 * smoothNoise(vPos * 6.0)); bent = vec3(0.0); } alb *= mix(0.72, 1.0, smoothstep(0.0, 0.5, vPos.y)); }
    else if (kind == 9) { vec2 s = vec2(0.24, 0.3); float row = floor(vUv.y / s.y); vec2 g = vec2(vUv.x + mod(row, 2.0) * 0.12, vUv.y) / s, id = floor(g), a = fract(g); float near = 1.0 - smoothstep(0.03, 0.12, far), r = hash(ivec3(id, 21)); alb *= 0.72 + 0.5 * mix(0.5, r, 0.3 + 0.7 * near); alb *= mix(1.0, (0.55 + 0.45 * smoothstep(0.0, 0.16, a.y)) * (0.6 + 0.4 * smoothstep(0.0, 0.07, min(a.x, 1.0 - a.x))), near); bent = tx * (a.x - 0.5) * 0.5 * near; }
    else if (kind == 11) { float a = smoothNoise(vec3(vPos.x * 3.0 + vUv.x, vPos.y * 40.0, vPos.z * 40.0)), g = fbm(vec3(vUv.x * 3.0, vUv.y * 60.0, 1.0 + float(vKind.y))); alb *= 0.65 + 0.5 * mix(g, a, 0.3); }
    else if (kind == 13) { float a = smoothNoise(vPos * 3.0), g = noise(vPos * 40.0); alb *= 0.86 + 0.14 * a + 0.05 * g; bent = (vec3(noise(vPos * 26.0), noise(vPos * 26.0 + 31.0), noise(vPos * 26.0 + 17.0)) - 0.5) * 0.22 * (1.0 - smoothstep(0.01, 0.05, far)); alb *= mix(0.7, 1.0, smoothstep(0.0, 0.7, vPos.y)); }
    else if (kind == 14) { alb *= 0.78 + 0.3 * fbm(vPos * 4.0) + 0.1 * noise(vPos * 60.0); }
    else if (kind == 10) { metal = 0.55; } else alb *= 0.92 + 0.1 * noise(vPos * 18.0);
    vec3 extra = vKind.y < 8 && kind != 12 && vPos.y < 4.5 ? vec3(0.0) : vec3(0.0); c = lit(vPos, n, bent, alb, rough, metal, extra);
  }
  outColor = vec4(finish(haze(c)), 1.0);
}`;

const rect = ({ x0, x1, z0, z1 }) => `vec4(${f((x0 + x1) / 2)}, ${f((z0 + z1) / 2)}, ${f((x1 - x0) / 2)}, ${f((z1 - z0) / 2)})`;
/** The ground knows from its place what it is. */
export const GROUND_FRAG = `${START}${FILM}${FRAG_COMMON}${LIGHT}
uniform vec4 uInside[8]; // the houses, where there is a floor already
float road(vec2 p) { vec2 q = abs(p - vec2(${f(ROAD.x)}, ${f(ROAD.z)})) - vec2(${f(ROAD.a - ROAD.round)}, ${f(ROAD.b - ROAD.round)}); return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - ${f(ROAD.round)}; }
float inBox(vec2 p, vec4 b) { vec2 q = abs(p - b.xy) - b.zw; return max(q.x, q.y); }
float line(float d, float half_, float w) { return (1.0 - smoothstep(half_, half_ + max(w, 0.004), abs(d))) * clamp(half_ * 2.0 / max(w, 1e-4), 0.0, 1.0); }
vec3 asphalt(vec2 p, float w, out vec3 bent) { float g = noise(vec3(p * 95.0, 1.0)), big = smoothNoise(vec3(p * 0.45, 3.0)), patchy = smoothstep(0.62, 0.66, smoothNoise(vec3(p * 0.22, 8.0))); bent = (vec3(noise(vec3(p * 70.0, 5.0)), 0.5, noise(vec3(p * 70.0, 9.0))) - 0.5) * 0.35 * (1.0 - smoothstep(0.004, 0.03, w)); return vec3(0.062, 0.063, 0.069) * (0.72 + 0.5 * mix(0.5, g, 1.0 - smoothstep(0.005, 0.04, w)) + 0.3 * big) * mix(1.0, 0.78, patchy); }
vec3 slabs(vec2 p, vec2 s, float w, vec3 a, out vec3 bent) { float row = floor(p.y / s.y); p.x += mod(row, 2.0) * s.x * 0.5; vec2 id = floor(p / s), k = abs(fract(p / s) - 0.5) * s, d = s * 0.5 - k; float r = hash(ivec3(id, 31)), gap = max(1.0 - smoothstep(0.004, 0.009 + w, d.x), 1.0 - smoothstep(0.004, 0.009 + w, d.y)) * clamp(0.014 / max(w, 0.006), 0.0, 1.0); bent = vec3((r - 0.5) * 0.03, 0.0, (hash(ivec3(id, 32)) - 0.5) * 0.03); return a * (0.78 + 0.34 * r) * (0.88 + 0.22 * smoothNoise(vec3(p * 2.2, 2.0)) + 0.08 * noise(vec3(p * 60.0, 2.0))) * (1.0 - 0.6 * gap); }
void main() {
  vec2 p = vPos.xz; float d = road(p); if (d > 7.0 || d < -6.9) for (int i = 0; i < 8; i++) if (inBox(p, uInside[i]) < 0.0) discard;
  float w = max(length(dFdx(p)), length(dFdy(p))) * 0.7, rough = 0.92; vec3 alb, bent = vec3(0.0), n = vec3(0.0, 1.0, 0.0); float a = abs(d);
  if (a < 3.5) {
    alb = asphalt(p, w, bent); rough = 0.86; vec2 q = p - vec2(${f(ROAD.x)}, ${f(ROAD.z)}); bool side = abs(q.x) - ${f(ROAD.a)} > abs(q.y) - ${f(ROAD.b)}; float s = side ? q.y : q.x, along = abs(side ? q.y : q.x) - (side ? ${f(ROAD.b - ROAD.round)} : ${f(ROAD.a - ROAD.round)}), paint = 0.0, wear = 0.55 + 0.45 * smoothstep(0.25, 0.6, fbm(vec3(p * 5.0, 4.0)));
    float cross_ = 9.0; if (!side && q.y > 0.0) cross_ = min(abs(p.x + 2.9), abs(p.x - 20.4)); else if (!side) cross_ = abs(p.x + 9.0); if (cross_ < 1.5) paint = 1.0 - smoothstep(0.25 - w, 0.25 + w, abs(fract(q.y / 1.0 + 0.5) - 0.5)); else if (cross_ > 2.6) { if (cross_ < 3.0 && along < 0.0) paint = step(0.0, d * sign(p.x)) * 0.0; if (along < 0.0) paint = max(paint, line(d, 0.06, w) * step(fract(s / 6.0), 0.5)); paint = max(paint, line(a - 3.28, 0.05, w)); }
    alb = mix(alb, vec3(0.62, 0.61, 0.56), paint * wear * 0.9); alb *= 1.0 - 0.35 * smoothstep(3.15, 3.5, a); alb *= 1.0 - 0.16 * line(abs(a - 1.75) - 0.75, 0.22, 0.25);
  } else if (a < 3.68) { float s = fract((abs(p.x) + abs(p.y)) * 0.9); alb = vec3(0.36, 0.34, 0.31) * (0.8 + 0.25 * noise(vec3(p * 20.0, 1.0))) * (1.0 - 0.5 * step(s, 0.02 + w)); rough = 0.85; }
  else if (d > 0.0) { if (d < 7.6) alb = slabs(p, vec2(0.62, 0.41), w, vec3(0.245, 0.222, 0.2), bent); else alb = vec3(0.05, 0.075, 0.035) * (0.7 + 0.6 * smoothNoise(vec3(p * 1.4, 1.0))); }
  else {
    float skate = inBox(p, ${rect(SKATE)}), park = inBox(p, ${rect(PARKING)});
    if (skate < 0.0) { alb = vec3(0.23, 0.225, 0.22) * (0.8 + 0.22 * smoothNoise(vec3(p * 0.9, 6.0)) + 0.1 * noise(vec3(p * 50.0, 6.0))); vec2 j = abs(fract(p / 3.1 + 0.3) - 0.5) * 3.1 - 1.55 + 0.01; alb *= 1.0 - 0.45 * max(line(j.x, 0.008, w), line(j.y, 0.008, w)); rough = 0.6; float ring = abs(length(p - vec2(-23.9, -24.6)) - 1.25); alb = mix(alb, vec3(0.75, 0.42, 0.12), line(ring, 0.07, w) * 0.7); bent = vec3(0.0); }
    else if (park < 0.0) { alb = asphalt(p + 40.0, w, bent); float bay = abs(fract((p.x - 21.0) / 2.48 + 0.5) - 0.5) * 2.48; if (p.y < -16.0 && p.y > -21.4) alb = mix(alb, vec3(0.6, 0.59, 0.55), line(bay, 0.05, w) * 0.85); }
    else if (d > -7.05 || (abs(p.y + 28.4) < 0.95 && abs(p.x) < 19.6) || (abs(abs(p.x) - 7.0) < 0.85 && p.y > -28.4 && p.y < -14.0)) alb = slabs(p, vec2(0.62, 0.41), w, vec3(0.245, 0.222, 0.2), bent);
    else { float g = smoothNoise(vec3(p * 1.3, 1.0)), fine = noise(vec3(p * vec2(70.0, 46.0), 3.0)), mid = smoothNoise(vec3(p * 9.0, 2.0)); alb = mix(vec3(0.055, 0.115, 0.025), vec3(0.12, 0.17, 0.045), g * 0.6 + mid * 0.4) * (0.55 + 0.8 * mix(0.5, fine, 1.0 - smoothstep(0.006, 0.05, w))); bent = vec3(fine - 0.5, 0.0, mid - 0.5) * 0.4; rough = 1.0; }
  }
  // Wear and shade from what stands and moves on it
  vec3 c = lit(vPos, n, bent, alb, rough, 0.0, vec3(0.0)); float o = above(vPos); outColor = vec4(finish(haze(c * mix(1.0, o, 0.85))), 1.0);
}`;

export const SKY_VERT = `${START}uniform mat3 uBack; out vec3 vDir; void main() { vec2 q = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0); vDir = uBack * vec3(q, 1.0); gl_Position = vec4(q, 1.0, 1.0); }`;
export const SKY_FRAG = `${START}${FILM}${FRAG_COMMON}
in vec3 vDir; out vec4 outColor; uniform float uNight, uTime; uniform vec3 uMoon;
float puffs(vec2 p) { return smoothNoise(vec3(p, 1.0)) * 0.5 + smoothNoise(vec3(p * 2.1 + 3.0, 2.0)) * 0.27 + smoothNoise(vec3(p * 4.3 + 9.0, 3.0)) * 0.14 + smoothNoise(vec3(p * 9.1, 4.0)) * 0.09; }
void main() {
  vec3 d = normalize(vDir), c = sky(d); float s = max(dot(d, uSunTo.xyz), 0.0);
  if (uNight > 0.05 && d.y > 0.0) { vec3 q = d * 130.0, id = floor(q); float r = hash(ivec3(id) + 200); if (r > 0.985) { float k = length(fract(q) - 0.5); c += vec3(0.8, 0.85, 1.0) * (1.0 - smoothstep(0.05, 0.32, k)) * uNight * (0.25 + 0.75 * hash(ivec3(id) + 300)) * (0.8 + 0.2 * sin(uTime * 2.0 + r * 900.0)) * smoothstep(0.0, 0.25, d.y); }
    float m = dot(d, uMoon); if (m > 0.9991) { vec3 at = (d - uMoon) * 60.0; c = mix(c, vec3(0.95, 0.93, 0.85) * (0.75 + 0.35 * smoothNoise(at * 1.6 + 20.0)), smoothstep(0.99935, 0.9995, m) * uNight); } c += vec3(0.35, 0.4, 0.55) * pow(max(m, 0.0), 420.0) * 0.35 * uNight; }
  if (d.y > 0.01) { vec2 p = d.xz / (d.y + 0.13) * 1.5 + vec2(uTime * 0.004, uTime * 0.0015); float k = puffs(p), much = smoothstep(0.5, 0.72, k) * smoothstep(0.01, 0.16, d.y); if (much > 0.0) { float side = puffs(p - uSunTo.xz * 0.22), edge = clamp((k - side) * 3.0 + 0.55, 0.0, 1.0); vec3 l = mix(uSky[1], uSky[2], 0.4) * mix(0.75, 0.35, uNight) + uSunC * (0.1 + 0.34 * edge) * mix(1.0, 0.6, uNight); c = mix(c, l + uSunC * pow(s, 24.0) * 0.4, much * 0.86); } }
  c += uSunC * smoothstep(0.99985, 0.99994, s) * 14.0 * uSunTo.w * (1.0 - uNight); outColor = vec4(finish(c), 1.0);
}`;
