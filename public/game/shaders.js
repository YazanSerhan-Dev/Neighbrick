// What the graphics card does for every corner and every dot. The light was worked out in the studio, the
// patterns of wood, cloth and plaster and the colours of the film are the same as in studio/light.wgsl.

const START = `#version 300 es
precision highp float; precision highp int; precision highp sampler3D; precision highp sampler2DArray; precision highp sampler2DShadow;
`;
const FILM = `
vec3 bend(vec3 x) { x = (clamp(log2(max(x, vec3(1e-6))), -12.47393, 4.026069) + 12.47393) / 16.5; vec3 q = x * x, w = q * q; return 15.5 * w * q - 40.14 * w * x + 31.96 * w - 6.868 * q * x + 0.4298 * q + 0.1191 * x - 0.00232; }
vec3 film(vec3 c) { vec3 p = pow(max(bend(mat3(0.842479, 0.0423282, 0.0423757, 0.0784336, 0.8784686, 0.0784336, 0.0792237, 0.0791661, 0.879143) * c), 0.0), vec3(1.18)); p = mix(vec3(dot(p, vec3(0.2126, 0.7152, 0.0722))), p, 1.22); return clamp(mat3(1.196879, -0.0528969, -0.0529716, -0.0980209, 1.1519031, -0.0980435, -0.0990297, -0.0989612, 1.1510737) * p, 0.0, 1.0); }
`;
const FRAG_COMMON = `
uniform highp sampler3D uNoise; uniform sampler2DArray uPics; uniform sampler2D uScreen; uniform highp sampler2D uAbove;
uniform vec3 uEye; uniform vec4 uAboveAt; uniform vec4 uLight[6]; uniform vec3 uShine[6]; uniform vec3 uWide[6]; uniform vec3 uHigh[6]; uniform int uLights; uniform vec3 uMain; uniform vec2 uSize; uniform float uExposure; uniform vec4 uGlowing; uniform int uLess;
uniform highp sampler2DShadow uSunMap, uNearMap; uniform mat4 uSunView, uNearView; uniform vec4 uSunTo; uniform vec3 uSunC, uSky[3]; uniform float uOut;
float noise(vec3 p) { return texture(uNoise, p / 64.0).r; }
float smoothNoise(vec3 p) { vec3 f = fract(p); return texture(uNoise, (floor(p) + f * f * (3.0 - 2.0 * f) + 0.5) / 64.0, -1.0).r; }
float fbm(vec3 p) { return 0.5 * noise(p) + 0.3 * noise(p * 2.1 + 5.0) + 0.2 * noise(p * 4.3 + 9.0); }
float hash(ivec3 p) { uint h = (uint(p.x) * 374761393u) ^ (uint(p.y) * 668265263u) ^ (uint(p.z) * 2246822519u); h = (h ^ (h >> 13)) * 1274126177u; return float((h ^ (h >> 16)) & 0xffffffu) / 16777216.0; }
/** The sky without clouds: uSky is its colour at the top, in the middle and at the horizon. */
vec3 sky(vec3 d) { float h = max(d.y, 0.0), s = max(dot(d, uSunTo.xyz), 0.0); vec3 c = mix(uSky[2], uSky[1], smoothstep(0.0, 0.24, h)); c = mix(c, uSky[0], smoothstep(0.12, 0.8, h)); return c + uSunC * (0.05 * pow(s, 9.0) + 0.14 * pow(s, 90.0)); }
/** How much of the sun gets to a place, past houses, trees and people. One picture has everything that stands still, the other what moves close to you. */
float sunlit(vec3 p, vec3 n) {
  vec3 q = p + n * 0.045 + uSunTo.xyz * 0.02, a = (uSunView * vec4(q, 1.0)).xyz * 0.5 + 0.5, b = (uNearView * vec4(q, 1.0)).xyz * 0.5 + 0.5; float s = 0.0, k = uLess > 0 ? 0.6 : 1.1; if (uLess > 0) { for (int i = 0; i < 4; i++) s += texture(uSunMap, a + vec3(vec2(i & 1, i >> 1) * 1.4 - 0.7, 0.0) / 4096.0); s *= 0.25; } else { for (int i = 0; i < 9; i++) s += texture(uSunMap, a + vec3(vec2(i % 3, i / 3) * 1.3 - 1.3, 0.0) / 4096.0); s /= 9.0; }
  if (s > 0.0 && b.x > 0.01 && b.y > 0.01 && b.x < 0.99 && b.y < 0.99 && b.z < 1.0) { float t = 0.0; for (int i = 0; i < 4; i++) t += texture(uNearMap, b + vec3((vec2(i & 1, i >> 1) - 0.5) * k, 0.0) / 1024.0); s *= t * 0.25; } return s;
}
/** The bright spot of the sun on something smooth. */
vec3 sunShine(vec3 N, vec3 v, float rough, vec3 F0) { vec3 h = normalize(uSunTo.xyz + v); float a = max(0.05, rough * rough), a2 = a * a, nh = max(dot(N, h), 0.0), q = nh * nh * (a2 - 1.0) + 1.0; return min((F0 + (1.0 - F0) * pow(1.0 - max(dot(h, v), 0.0), 5.0)) * a2 / (q * q) * 0.25 / max(0.1, max(dot(N, uSunTo.xyz), dot(N, v))), vec3(12.0)); }
struct Surf { vec3 alb; vec3 bump; float rough; };
Surf detail(int kind, vec3 p, vec3 base, float rough) {
  Surf s = Surf(base, vec3(0.0), rough);
  if (kind == 1) {
    float w = 0.135, id = floor(p.x / w), off = hash(ivec3(int(id), 3, 1)) * 5.0, L = 1.5, seg = floor((p.z + off) / L), r = hash(ivec3(int(id), int(seg), 7)); vec3 q = vec3(p.x * 26.0 + r * 40.0, r * 30.0, p.z * 1.7 + r * 9.0); vec2 far = vec2(fwidth(p.x), fwidth(p.z));
    float warp = fbm(q * vec3(0.35, 1.0, 1.0)), grain = fbm(vec3(q.x * 3.0 + warp * 7.0, q.y, q.z * 1.6)), ring = 0.5 + 0.5 * sin((q.x * 0.5 + warp * 6.0) * 3.0) * clamp(1.6 - far.x * 90.0, 0.0, 1.0);
    s.alb = base * (0.72 + 0.42 * r) * (0.78 + 0.3 * grain + 0.14 * ring) * mix(vec3(1.0), vec3(1.06, 0.95, 0.86), r); float fx = w * 0.5 - abs(fract(p.x / w) - 0.5) * w, fz = L * 0.5 - abs(fract((p.z + off) / L) - 0.5) * L;
    vec2 wide = max(vec2(0.0016), far), much = vec2(0.0016) / wide; float gap = max((1.0 - smoothstep(0.0004, 0.0004 + wide.x, fx)) * much.x, (1.0 - smoothstep(0.0004, 0.0004 + wide.y, fz)) * much.y); s.alb *= 1.0 - 0.72 * gap; s.rough = clamp(rough + 0.16 * (grain - 0.5) + 0.3 * gap, 0.12, 1.0); s.bump = vec3((noise(vec3(p.x * 60.0, 1.0, p.z * 5.0)) - 0.5) * 0.035 + (r - 0.5) * 0.012, 0.0, (r - 0.5) * 0.01);
  } else if (kind == 2) { vec3 q = vec3(p.x * 2.4, p.y * 34.0, p.z * 30.0); float warp = fbm(q * 0.4), g = fbm(vec3(q.x + warp, q.y + warp * 5.0, q.z + warp * 5.0)); s.alb = base * (0.62 + 0.75 * g); s.rough = clamp(rough + 0.2 * (g - 0.5), 0.15, 1.0);
  } else if (kind == 3) { float g = noise(p * 420.0), b = fbm(p * 22.0); s.alb = base * (0.84 + 0.18 * g + 0.16 * (b - 0.5)); s.bump = (vec3(noise(p * 330.0), noise(p * 330.0 + 31.0), noise(p * 330.0 + 17.0)) - 0.5) * 0.28;
  } else if (kind == 4) { s.alb = base * (0.95 + 0.08 * (smoothNoise(p * 5.0) * 0.6 + smoothNoise(p * 10.5) * 0.4)); s.bump = (vec3(noise(p * 95.0), noise(p * 95.0 + 31.0), noise(p * 95.0 + 17.0)) - 0.5) * 0.07;
  } else if (kind == 5) { s.alb = base * (0.95 + 0.1 * noise(p * 60.0));
  } else if (kind == 6) { s.alb = base * (0.75 + 0.5 * noise(vec3(p.x * 190.0, p.y * 24.0, p.z * 190.0))); s.bump = (vec3(noise(p * vec3(230.0, 20.0, 230.0)), 0.5, noise(p * vec3(230.0, 20.0, 230.0) + 31.0)) - 0.5) * 0.5;
  } else if (kind == 9) { float g = noise(p * 150.0); s.alb = base * (0.74 + 0.36 * g); s.bump = (vec3(g, noise(p * 150.0 + 31.0), noise(p * 150.0 + 17.0)) - 0.5) * 0.65;
  } else if (kind == 8) { s.alb = base * (0.85 + 0.3 * fbm(p * 30.0)); }
  return s;
}
/** How much of the light from above gets past the people and the things that move. */
float above(vec3 p) {
  vec2 at = (p.xz - uAboveAt.xy) / uAboveAt.z + 0.5; if (at.x < 0.01 || at.y < 0.01 || at.x > 0.99 || at.y > 0.99) return 1.0; float turn = hash(ivec3(gl_FragCoord.xy, 5)) * 6.2832, dark = 0.0; int n = uLess > 0 ? 8 : 16;
  for (int i = 0; i < n; i++) { float r = (float(i) + 0.5) / float(n) * 0.3, a = float(i) * 2.39996 + turn, h = texture(uAbove, at + vec2(cos(a), sin(a)) * r / uAboveAt.z).r - p.y; if (h > -0.07) { h = max(h, 0.0); float wide = 0.05 + min(h * 0.2, 0.24); dark += clamp((wide - r) / 0.04 + 0.5, 0.0, 1.0) * 0.85 * exp(-h * 0.85) * 0.3 / wide; } }
  return 1.0 - min(0.78, dark / float(n));
}
vec3 shine(vec3 p, vec3 n, vec3 v, float rough, vec3 F0) {
  vec3 sum = vec3(0.0), r = reflect(-v, n); float a = max(0.03, rough * rough), nv = max(dot(n, v), 0.03);
  for (int i = 0; i < uLights; i++) { vec3 to = uLight[i].xyz - p; float R = uLight[i].w; vec3 c = dot(to, r) * r - to; vec3 l = to + c * clamp(R / max(length(c), 1e-4), 0.0, 1.0); float d2 = dot(to, to);
    if (dot(uWide[i], uWide[i]) > 0.0) { vec3 side = cross(uWide[i], uHigh[i]); if (dot(side, to) > 0.0) continue; float k = dot(side, r), t = abs(k) > 1e-5 ? dot(side, to) / k : 0.0; vec3 q = (t > 0.0 ? r * t : r * length(to)) - to; l = to + uWide[i] * clamp(dot(q, uWide[i]) / dot(uWide[i], uWide[i]), -1.0, 1.0) + uHigh[i] * clamp(dot(q, uHigh[i]) / dot(uHigh[i], uHigh[i]), -1.0, 1.0); }
    float d = sqrt(dot(l, l)); l /= d; float nl = dot(n, l); if (nl <= 0.0) continue;
    vec3 h = normalize(l + v); float nh = max(dot(n, h), 0.0), a2 = a * a, wide = clamp(a + R / (2.0 * d), 0.0, 1.0), q = nh * nh * (a2 - 1.0) + 1.0, D = a2 / (3.14159 * q * q) * (a2 / (wide * wide)), k = a * 0.5, G = 0.25 / ((nv * (1.0 - k) + k) * (nl * (1.0 - k) + k)); vec3 F = F0 + (1.0 - F0) * pow(1.0 - max(dot(h, v), 0.0), 5.0); sum += F * D * G * nl * uShine[i] * 3.14159 * R * R / d2; }
  return sum;
}
vec3 finish(vec3 c) { vec2 q = gl_FragCoord.xy / uSize - 0.5; c *= uExposure * (1.0 - 0.22 * pow(min(1.0, dot(q, q) * 2.0), 1.4)); return film(c) + (hash(ivec3(gl_FragCoord.xy, 1)) - 0.5) / 255.0; }
/** The last steps are the same for walls and for people. */
vec3 paint(int kind, vec3 obj, vec3 pos, vec3 n, vec3 base, float rough, float metal, float sheen, vec3 light, float open) {
  vec3 v = normalize(uEye - pos); Surf s = detail(kind, obj, base, rough); vec3 N = normalize(n + s.bump), toMain = normalize(uMain - pos); light *= clamp(1.0 + dot(N - n, toMain) * 1.1, 0.3, 1.7) * open; float nv = max(dot(N, v), 0.0), glow = dot(light, vec3(0.33));
  vec3 F0 = mix(vec3(0.04), s.alb, metal), F = F0 + (max(vec3(1.0 - s.rough), F0) - F0) * pow(1.0 - nv, 5.0); vec3 alb = s.alb * (1.0 - metal); if (sheen > 0.0) alb += (s.alb * 0.7 + 0.12) * sheen * pow(1.0 - nv, 3.0);
  vec3 c = alb * light * (1.0 - F * (1.0 - s.rough)); if (s.rough < 0.8) { vec3 r = reflect(-v, N); float up = 0.55 + 0.45 * r.y; vec3 back = light * mix(1.0, 0.45 + 1.1 * up, metal); if (uOut > 0.0) back = mix(back, mix(light * 0.55, sky(vec3(r.x, abs(r.y), r.z)), smoothstep(-0.05, 0.3, r.y)), uOut * (1.0 - s.rough)); c += F * back * (metal > 0.5 ? 1.25 : 0.9 - s.rough); c += shine(pos, N, v, s.rough, F0) * clamp(glow * 3.0, 0.0, 1.0) * open; }
  if (uSunTo.w > 0.0) { float nl = dot(N, uSunTo.xyz); if (nl > 0.0) { float k = sunlit(pos, n); if (k > 0.0) c += uSunC * nl * k * (alb + (s.rough < 0.8 ? sunShine(N, v, s.rough, F0) : vec3(0.0))); } } return c;
}
`;

export const HOUSE_VERT = `${START}
layout(location = 0) in vec4 aPos; layout(location = 1) in vec2 aMat; layout(location = 2) in vec2 aNorm; layout(location = 3) in vec4 aCol; layout(location = 4) in vec3 aLight; layout(location = 5) in vec3 aMore;
uniform mat4 uView, uModel; uniform vec3 uLo, uSpan, uWall; uniform sampler2D uMats; uniform vec4 uSwitch; uniform vec3 uTint[3]; uniform vec3 uCube[12]; uniform int uLit; uniform vec2 uCubeAt; uniform vec4 uTintAll;
out vec3 vPos, vObj, vNorm, vCol, vLight; flat out vec4 vA, vB; flat out ivec4 vC;
void main() {
  vObj = uLo + aPos.xyz * uSpan; vec4 w = uModel * vec4(vObj, 1.0); vPos = w.xyz; gl_Position = uView * w; vec2 e = aNorm; vec3 n = vec3(e, 1.0 - abs(e.x) - abs(e.y)); if (n.z < 0.0) n.xy = (1.0 - abs(n.yx)) * vec2(n.x < 0.0 ? -1.0 : 1.0, n.y < 0.0 ? -1.0 : 1.0); vNorm = mat3(uModel) * normalize(n);
  int m = int(aMat.x + 0.5); vA = texelFetch(uMats, ivec2(0, m), 0); vB = texelFetch(uMats, ivec2(1, m), 0); vec4 c = texelFetch(uMats, ivec2(2, m), 0); vC = ivec4(int(c.x), int(c.y), int(aMat.y + 0.5), int(c.w)); if (vC.w == 1) vA.rgb = uWall;
  if (vC.y >= 0) vCol = vec3((aCol.r + aCol.g * 256.0) * 255.0 / 65535.0, (aCol.b + aCol.a * 256.0) * 255.0 / 65535.0, 0.0); else vCol = aCol.rgb * aCol.rgb * mix(vec3(1.0), uTintAll.rgb, uTintAll.a);
  if (uLit > 0) { vec3 a = aLight * aLight * 16.0, b = aMore * aMore * 16.0; vLight = a * uSwitch.x + uTint[0] * b.x * uSwitch.y + uTint[1] * b.y * uSwitch.z + uTint[2] * b.z * uSwitch.w; }
  else { vec3 q = normalize(vNorm), k = q * q; int s = 0; float h = clamp((vPos.y - uCubeAt.x) / (uCubeAt.y - uCubeAt.x), 0.0, 1.0); vLight = k.x * mix(uCube[q.x > 0.0 ? 0 : 1], uCube[q.x > 0.0 ? 6 : 7], h) + k.y * mix(uCube[q.y > 0.0 ? 2 : 3], uCube[q.y > 0.0 ? 8 : 9], h) + k.z * mix(uCube[q.z > 0.0 ? 4 : 5], uCube[q.z > 0.0 ? 10 : 11], h); }
}`;

export const HOUSE_FRAG = `${START}
in vec3 vPos, vObj, vNorm, vCol, vLight; flat in vec4 vA, vB; flat in ivec4 vC; out vec4 outColor; uniform float uAlpha; uniform int uShadowed; uniform sampler2D uScreen2; uniform sampler2D uMirror; uniform int uMirrorOn, uCity; uniform float uNight; uniform vec3 uIn;
${FILM}${FRAG_COMMON}
/** The city that you see from the rooms, at any time of the day. */
vec3 skyline(vec2 p) {
  vec3 c = mix(uSky[2], uSky[1], smoothstep(0.25, 0.9, p.y)); c *= mix(1.0, 0.9, smoothNoise(vec3(p.x * 5.0, p.y * 11.0, 2.0)));
  for (int i = 0; i < 4; i++) { float k = float(i), n = mix(17.0, 6.0, k / 3.0), x = p.x * n + k * 3.7, id = floor(x), r = hash(ivec3(int(id), i, 71)), high = mix(0.62, 0.3, k / 3.0) * (0.62 + 0.6 * r), gap = abs(fract(x) - 0.5); if (p.y > high || gap > 0.47) continue; vec2 g = vec2(fract(x) * mix(5.0, 9.0, k / 3.0), p.y * mix(60.0, 26.0, k / 3.0)), f = fract(g); float on = step(hash(ivec3(int(id) * 40 + int(g.x), int(g.y), i + 80)), 0.42) * step(0.25, f.x) * step(f.x, 0.75) * step(0.3, f.y) * step(f.y, 0.8);
    vec3 wall = mix(vec3(0.3, 0.2, 0.17), vec3(0.22, 0.23, 0.27), r) * mix(1.0, 0.05, uNight) * (uSky[1] * 0.9 + uSunC * 0.35) * 1.4; c = mix(mix(wall, wall * 0.55, step(0.25, f.x) * step(f.x, 0.75) * step(0.3, f.y) * step(f.y, 0.8)), uSky[2] * 0.9, mix(0.62, 0.05, k / 3.0)); c += vec3(1.0, 0.62, 0.28) * on * uNight * mix(0.25, 0.9, k / 3.0); } return c;
}
void main() {
  vec3 base = vA.rgb, n = normalize(vNorm), v = normalize(uEye - vPos); if (dot(n, v) < 0.0) n = -n; float metal = vB.w < 0.0 ? 1.0 : 0.0, sheen = max(vB.w, 0.0);
  bool lamp = vB.r + vB.g + vB.b > 0.0;
  if (vC.y >= 100) { vec2 at = vec2(vCol.x, 1.0 - vCol.y); vec3 c = pow((vC.y == 100 ? texture(uScreen, at) : texture(uScreen2, at)).rgb, vec3(2.2)) * vB.rgb * (vC.y == 100 ? uGlowing.z : 1.0); outColor = vec4(finish(c + vec3(0.004) * vLight + shine(vPos, n, v, 0.25, vec3(0.04)) * 0.6), 1.0); return; }
  // The city is a big picture behind the window of a room, so it is only there when you look through that window
  if (vC.y == uCity) { vec2 hole = mix(uIn, vObj, (-0.17 - uIn.z) / (vObj.z - uIn.z)).xy; if (uIn.z < -0.17 || abs(hole.x - 0.72) > 0.4 || abs(hole.y - 1.5) > 0.51) discard; outColor = vec4(finish(skyline(vCol.xy)), 1.0); return; }
  if (vC.y >= 0) base *= pow(texture(uPics, vec3(vCol.x, 1.0 - vCol.y, float(vC.y))).rgb, vec3(2.2)); else base *= vCol;
  if (lamp) { float on = uGlowing[vC.z]; vec3 off = base * vec3(0.75, 0.7, 0.62) * vLight * 0.8; outColor = vec4(finish(mix(off, vB.rgb * base * (0.72 + 0.28 * abs(dot(n, v))), on)), 1.0); return; }
  if (vC.x == 7) { float F = 0.04 + 0.96 * pow(1.0 - abs(dot(n, v)), 5.0); vec3 r = reflect(-v, n), c = shine(vPos, n, v, 0.08, vec3(0.04)) + (uOut > 0.5 ? mix(uSky[1] * 0.12, sky(vec3(r.x, abs(r.y), r.z)), smoothstep(0.1, 0.32, r.y)) * F * 0.7 : vLight * F * 0.5); outColor = vec4(finish(c), clamp(F * 0.6 + dot(c, vec3(0.3)), 0.02, 0.9)); return; }
  if (vC.w == 2 && uMirrorOn > 0) { vec3 c = texture(uMirror, gl_FragCoord.xy / uSize).rgb; outColor = vec4(c * vec3(0.95, 0.98, 0.98), 1.0); return; }
  float open = uShadowed > 0 && n.y > -0.3 ? mix(1.0, above(vPos + n * 0.02), smoothstep(-0.3, 0.35, n.y)) : 1.0;
  outColor = vec4(finish(paint(vC.x, vObj, vPos, n, base, vA.a, metal, sheen, max(vLight, 0.0), open)), uAlpha);
}`;

/** Only how high things are, seen from above. */
export const ABOVE_FRAG = `${START}in vec3 vPos; out vec4 outColor; void main() { outColor = vec4(vPos.y, 0.0, 0.0, 1.0); }`;
export const ABOVE_VERT = `${START}layout(location = 0) in vec4 aPos; uniform mat4 uView, uModel; uniform vec3 uLo, uSpan; out vec3 vPos; void main() { vec4 w = uModel * vec4(uLo + aPos.xyz * uSpan, 1.0); vPos = w.xyz; gl_Position = uView * w; }`;

/** Soft light around lamps, and little pictures that always look at you. */
export const DOT_VERT = `${START}uniform mat4 uView; uniform vec3 uAt, uRight, uUp; out vec2 vAt; void main() { vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0; vAt = q; gl_Position = uView * vec4(uAt + uRight * q.x + uUp * q.y, 1.0); }`;
export const DOT_FRAG = `${START}in vec2 vAt; uniform vec4 uColor; uniform sampler2D uPic; uniform int uKind; uniform vec4 uAsh; out vec4 outColor; void main() { if (uKind == 1) { vec4 c = texture(uPic, vec2(vAt.x, -vAt.y) * 0.5 + 0.5); outColor = vec4(c.rgb, c.a) * uColor.a; return; }
  if (uKind == 2) { float a = uAsh.x, l = length(vAt + 0.13 * sin(vAt.yx * 4.0 + a)), k = exp(-l * l * 3.4) * (1.0 - smoothstep(0.7, 1.0, length(vAt))); outColor = vec4(uColor.rgb * (0.85 + 0.25 * vAt.y), 1.0) * k * uColor.a; return; } /* smoke */
  if (uKind == 3) { vec2 q = vAt * 1.25; float d = min(min(abs(q.y - 0.8) + step(0.7, abs(q.x)), abs(q.y + 0.8) + step(0.7, abs(q.x))), abs(q.x - q.y) * 0.7 + step(0.8, abs(q.y))); outColor = vec4(uColor.rgb, 1.0) * (1.0 - smoothstep(0.12, 0.2, d)) * uColor.a; return; } /* a letter Z */ float d = 1.0 - min(1.0, length(vAt)); outColor = vec4(uColor.rgb * (d * d * d * 0.7 + pow(d, 9.0)) * uColor.a, 0.0); }`;
export { START, FILM, FRAG_COMMON };
