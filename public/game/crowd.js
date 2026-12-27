// Draws people: puts the pieces of an outfit on, and moves them with the bones.
import { FILM, FRAG_COMMON, START } from './shaders.js';
import { BONES } from './bones.js';
import { readOutfit } from '/lib/outfit.js';

const SKIN = `uniform vec4 uBones[${BONES * 3}]; vec4 row(int r) { ivec4 b = ivec4(aBones) * 3 + r; return uBones[b.x] * aWeights.x + uBones[b.y] * aWeights.y + uBones[b.z] * aWeights.z + uBones[b.w] * aWeights.w; }`;
const VERT = `${START}
layout(location = 0) in vec4 aPos; layout(location = 1) in vec2 aMat; layout(location = 2) in vec2 aNorm; layout(location = 3) in vec4 aCol; layout(location = 4) in uvec4 aBones; layout(location = 5) in vec4 aWeights;
uniform mat4 uView, uModel; uniform vec3 uLo, uSpan; uniform sampler2D uMats; uniform vec3 uCube[12]; uniform vec2 uCubeAt; ${SKIN}
out vec3 vPos, vObj, vNorm, vFixed, vLight; out float vMuch; flat out vec4 vA, vB; flat out ivec2 vC;
void main() {
  vObj = uLo + aPos.xyz * uSpan; vec4 a = row(0), b = row(1), c = row(2), p = vec4(vObj, 1.0); vec4 w = uModel * vec4(dot(a, p), dot(b, p), dot(c, p), 1.0); vPos = w.xyz; gl_Position = uView * w;
  vec2 e = aNorm; vec3 n = vec3(e, 1.0 - abs(e.x) - abs(e.y)); if (n.z < 0.0) n.xy = (1.0 - abs(n.yx)) * vec2(n.x < 0.0 ? -1.0 : 1.0, n.y < 0.0 ? -1.0 : 1.0); vNorm = normalize(mat3(uModel) * vec3(dot(a.xyz, n), dot(b.xyz, n), dot(c.xyz, n)));
  int m = int(aMat.x + 0.5); vA = texelFetch(uMats, ivec2(0, m), 0); vB = texelFetch(uMats, ivec2(1, m), 0); vC = ivec2(int(texelFetch(uMats, ivec2(2, m), 0).x), int(aMat.y + 0.5)); vFixed = aCol.rgb * aCol.rgb; vMuch = aCol.a;
  vec3 q = vNorm, k = q * q; float h = clamp((vPos.y - uCubeAt.x) / (uCubeAt.y - uCubeAt.x), 0.0, 1.0); vLight = k.x * mix(uCube[q.x > 0.0 ? 0 : 1], uCube[q.x > 0.0 ? 6 : 7], h) + k.y * mix(uCube[q.y > 0.0 ? 2 : 3], uCube[q.y > 0.0 ? 8 : 9], h) + k.z * mix(uCube[q.z > 0.0 ? 4 : 5], uCube[q.z > 0.0 ? 10 : 11], h);
}`;
const FRAG = `${START}
in vec3 vPos, vObj, vNorm, vFixed, vLight; in float vMuch; flat in vec4 vA, vB; flat in ivec2 vC; out vec4 outColor; uniform vec3 uSlots[10]; uniform int uPattern; uniform float uClip, uFlash;
${FILM}${FRAG_COMMON}
float edge(float d) { float w = max(fwidth(d), 1e-5); return clamp(0.5 - d / w, 0.0, 1.0); }
float pattern(vec3 p) {
  vec3 q = p - vec3(0.0, 0.925, 0.0); float v = q.y, side = abs(q.x); vec3 u = vec3(0.643, -0.766, 0.03), from = vec3(side, p.y, p.z) - vec3(0.165, 1.345, 0.0); float along = dot(from, u); bool sleeve = along > 0.03 && side > 0.15 + clamp(0.4 - q.y, 0.0, 0.2) * 0.4; if (sleeve) v = 0.42 - along;
  if (uPattern == 1) { float f = abs(fract((v + 1.0) / 0.062) - 0.5) - 0.34; return edge(-f * 0.062); }
  if (uPattern == 2) { vec2 g = vec2(sleeve ? atan(q.z, from.y + from.x) * 0.06 : q.x, v) / 0.05; g.x += 0.5 * floor(g.y); return edge((length(fract(g) - 0.5) - 0.24) * 0.05); }
  if (uPattern == 3) { vec2 g = vec2(sleeve ? p.z : q.x, v) / 0.07; float a = edge((abs(fract(g.x) - 0.5) - 0.22) * 0.07), b = edge((abs(fract(g.y) - 0.5) - 0.22) * 0.07); return a * 0.5 + b * 0.5; }
  if (uPattern == 4) return edge(q.x);
  if (q.z < 0.02) return 0.0; vec2 g = vec2(q.x, q.y - 0.255) / 0.075;
  if (uPattern == 5) { g.y += 0.1; g.x = abs(g.x); float d = g.x + g.y > 1.0 ? length(g - vec2(0.25, 0.75)) - 0.354 : sqrt(min(dot(g - vec2(0.0, 1.0), g - vec2(0.0, 1.0)), dot(g - 0.5 * max(g.x + g.y, 0.0), g - 0.5 * max(g.x + g.y, 0.0)))) * sign(g.x - g.y); return edge(d * 0.075); }
  if (uPattern == 6) { float a = atan(g.x, g.y), k = abs(mod(a + 0.6283, 1.2566) - 0.6283), r = length(g); vec2 q = r * vec2(sin(k), cos(k)) - vec2(0.0, 1.05), t = normalize(vec2(0.28, -0.63)); return edge(dot(q, vec2(-t.y, t.x)) * 0.075); }
  float r = length(g), d = r - 0.95; d = max(d, 0.13 - length(vec2(abs(g.x) - 0.32, g.y - 0.26))); if (g.y < -0.05) d = max(d, 0.075 - abs(length(g - vec2(0.0, 0.0)) - 0.56)); return edge(d * 0.075);
}
void main() {
  if (vC.y == 2 && vObj.y > uClip) discard; vec3 slot = uSlots[vC.y]; if (vC.y == 3 && uPattern > 0) slot = mix(slot, uSlots[4], pattern(vObj));
  vec3 base = vA.rgb * (vFixed + vMuch * slot), n = normalize(vNorm), v = normalize(uEye - vPos); if (dot(n, v) < 0.0) n = -n;
  if (vB.r + vB.g + vB.b > 0.0) { outColor = vec4(finish(vB.rgb * base), 1.0); return; }
  float metal = vB.w < 0.0 ? 1.0 : 0.0; vec3 light = max(vLight, 0.0); vec3 c = paint(vC.x, vObj, vPos, n, base, vA.a, metal, max(vB.w, 0.0), light, 1.0);
  c += base * light * pow(1.0 - max(dot(n, v), 0.0), 3.0) * (metal > 0.5 ? 0.0 : 0.35); c = mix(c, vec3(1.0, 0.25, 0.15), uFlash); outColor = vec4(finish(c), 1.0);
}`;
const ABOVE = [`${START}layout(location = 0) in vec4 aPos; layout(location = 4) in uvec4 aBones; layout(location = 5) in vec4 aWeights; uniform mat4 uView, uModel; uniform vec3 uLo, uSpan; ${SKIN} out float vY; void main() { vec4 p = vec4(uLo + aPos.xyz * uSpan, 1.0), w = uModel * vec4(dot(row(0), p), dot(row(1), p), dot(row(2), p), 1.0); vY = w.y; gl_Position = uView * w; }`, `${START}in float vY; out vec4 outColor; void main() { outColor = vec4(vY, 0.0, 0.0, 1.0); }`];

const lin = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
const TALL = { tiny: 0.88, small: 0.945, medium: 1, tall: 1.05, giant: 1.12 }, PATTERNS = ['plain', 'stripes', 'dots', 'checks', 'half', 'heart', 'star', 'smile'];
// A hat pushes the hair down. The numbers say how far up hair can still be seen
const BRIM = { cap: 1.625, beanie: 1.622, tophat: 1.65, captain: 1.632, dragonhood: 0 };

/** Which pieces an outfit needs, and their colours. */
export function dress(code) {
  const o = readOutfit(code), dragon = o.top === 'dragon', top = dragon ? 'hoodie' : o.top, bare = o.legs === 'shorts' || o.legs === 'skirt';
  const body = [`top-${top}${o.body === 'curvy' ? '-curvy' : ''}`, `legs-${o.legs}`, `shoes-${o.shoes}`, dragon && 'top-dragon-back', top === 'tee' && 'arms-bare', bare && 'legs-bare', o.extra !== 'none' && `extra-${o.extra}`].filter(Boolean);
  const long = o.lashes === 'long' ? '-long' : '', head = [`brows${long}`, o.hair !== 'none' && `hair-${o.hair}`, o.beard !== 'none' && `beard-${o.beard}`, o.glasses !== 'none' && `glasses-${o.glasses}`, o.hat !== 'none' && `hat-${o.hat}`].filter(Boolean);
  const slots = ['#000000', o.skin, o.hairColor, o.topColor, o.patternColor, o.legsColor, o.shoesColor, o.hatColor, o.eyes, o.extraColor].flatMap((c, i) => (i ? lin(c) : [0, 0, 0]));
  return { body, head, lids: `lids${long}`, slots: Float32Array.from(slots), pattern: PATTERNS.indexOf(o.pattern), clip: BRIM[o.hat] ?? 9, wide: o.body === 'regular' ? 1 : 0.92, tall: TALL[o.height] };
}

export function createCrowd(draw, people) {
  const { gl } = draw, main = draw.program(VERT, FRAG), above = draw.program(...ABOVE), all = new Uint8Array(people.data, people.start), corners = gl.createBuffer(), order = gl.createBuffer();
  gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, corners); gl.bufferData(gl.ARRAY_BUFFER, all, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, all, gl.STATIC_DRAW);
  const meshes = {}; for (const [name, m] of Object.entries(people.meshes)) {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, corners); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order);
    const part = (i, n, kind, scaled, at) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, kind, scaled, 28, m.v + at); }; part(0, 3, gl.UNSIGNED_SHORT, true, 0); part(1, 2, gl.UNSIGNED_BYTE, false, 6); part(2, 2, gl.BYTE, true, 8); part(3, 4, gl.UNSIGNED_BYTE, true, 12); gl.enableVertexAttribArray(4); gl.vertexAttribIPointer(4, 4, gl.UNSIGNED_BYTE, 28, m.v + 16); part(5, 4, gl.UNSIGNED_BYTE, true, 20); gl.bindVertexArray(null);
    meshes[name] = { vao, count: m.c, at: m.i, lo: m.lo, span: m.hi.map((v, k) => v - m.lo[k]) };
  }
  const BOX = { lo: [-0.9, 0, -0.9], hi: [0.9, 2.3, 0.9] };
  draw.extra.push((scene, view, eye, w, h, { mirrored, above: fromBelow, shadow, basics, lamps }) => {
    const { p, at } = fromBelow ? above : main; gl.useProgram(p); gl.uniformMatrix4fv(at.uView, false, view); if (!fromBelow) basics(at, scene, eye, w, h);
    for (const who of scene.people) {
      if (!fromBelow && !draw.inSight(view, BOX, who.model)) continue; const { look } = who, first = who.self && !mirrored && !fromBelow; gl.uniformMatrix4fv(at.uModel, false, who.model); gl.uniform4fv(at.uBones, who.bones);
      if (!fromBelow) { lamps(at, who.lamps, who.on); gl.uniform3fv(at.uCube, who.cube); gl.uniform2fv(at.uCubeAt, who.heights); gl.uniform3fv(at.uSlots, look.slots); gl.uniform1i(at.uPattern, look.pattern); gl.uniform1f(at.uClip, look.clip); gl.uniform1f(at.uFlash, who.flash ?? 0); gl.uniform1f(at.uOut, who.out ?? 0); }
      // Through your own eyes you see your body, but not your head
      const parts = first ? [...look.body, ...who.hands] : fromBelow && !shadow ? look.body : [...look.body, ...who.hands, `face-${who.face}`, ...(who.face === 'calm' || who.face === 'talk' ? [look.lids] : []), ...look.head];
      for (const name of parts) { const m = meshes[name]; if (!m) continue; gl.uniform3fv(at.uLo, m.lo); gl.uniform3fv(at.uSpan, m.span); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, m.at); }
    }
  });
  return { meshes };
}
