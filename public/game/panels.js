// The screens on everybody's desk: as many as they really have, standing the way they stand on their desk.
// What is on them is made up, it only shows what kind of thing is going on.
import { FILM, FRAG_COMMON, START } from './shaders.js';
import { matrix, times } from './maths.js';
import { placeScreens } from '../screens.js';

const VERT = `${START}layout(location = 0) in vec3 aPos; layout(location = 1) in vec3 aNorm; uniform mat4 uView, uModel; uniform vec3 uHalf; out vec3 vPos, vNorm; out vec2 vAt; flat out int vFront; void main() { vec4 w = uModel * vec4(aPos * uHalf, 1.0); vPos = w.xyz; vNorm = mat3(uModel) * aNorm; vAt = aPos.xy * uHalf.xy; vFront = aNorm.z > 0.5 ? 1 : 0; gl_Position = uView * w; }`;
const FRAG = `${START}in vec3 vPos, vNorm; in vec2 vAt; flat in int vFront; out vec4 outColor; uniform vec3 uHalf, uBody, uLightAll[6]; uniform sampler2D uShow; uniform float uGlow, uEdge;
${FILM}${FRAG_COMMON}
void main() {
  vec3 n = normalize(vNorm), v = normalize(uEye - vPos), k = n * n; vec3 light = k.x * uLightAll[n.x > 0.0 ? 0 : 1] + k.y * uLightAll[n.y > 0.0 ? 2 : 3] + k.z * uLightAll[n.z > 0.0 ? 4 : 5]; vec2 in2 = uHalf.xy - uEdge - abs(vAt);
  if (vFront == 1 && uEdge > 0.0 && min(in2.x, in2.y) > 0.0) { vec2 at = vAt / (uHalf.xy - uEdge) * 0.5 + 0.5; vec3 c = pow(texture(uShow, vec2(at.x, 1.0 - at.y)).rgb, vec3(2.2)) * uGlow + vec3(0.006); float F = 0.04 + 0.5 * pow(1.0 - max(dot(n, v), 0.0), 5.0); outColor = vec4(finish(c + light * F * 0.35 + shine(vPos, n, v, 0.22, vec3(0.04)) * 0.5), 1.0); return; }
  outColor = vec4(finish(uBody * light + shine(vPos, n, v, 0.4, vec3(0.04)) * 0.6 + light * 0.02), 1.0);
}`;

export function createPanels(draw) {
  const { gl } = draw, { p, at } = draw.program(VERT, FRAG), corners = []; for (const [n, a, b] of [[[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]]]) for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) corners.push(...n.map((q, i) => q + a[i] * u + b[i] * v), ...n);
  const vao = gl.createVertexArray(), data = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, data); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(corners), gl.STATIC_DRAW); for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12); } gl.bindVertexArray(null);

  draw.extra.push((scene, view, eye, w, h, { above, basics, lamps }) => {
    if (above || !scene.desks?.length) return; gl.useProgram(p); basics(at, scene, eye, w, h); gl.uniformMatrix4fv(at.uView, false, view); gl.uniform1i(at.uShow, 7); gl.bindVertexArray(vao); gl.activeTexture(gl.TEXTURE7);
    for (const desk of scene.desks) { lamps(at, desk.lamps, desk.on); gl.uniform3fv(at.uLightAll, desk.cube.subarray(0, 18)); for (const b of desk.boxes) { gl.bindTexture(gl.TEXTURE_2D, b.show?.t ?? null); gl.uniformMatrix4fv(at.uModel, false, b.model); gl.uniform3fv(at.uHalf, b.half); gl.uniform3fv(at.uBody, b.body); gl.uniform1f(at.uEdge, b.show ? b.edge : 0); gl.uniform1f(at.uGlow, b.show?.lit ? 1.35 : 0); gl.drawArrays(gl.TRIANGLES, 0, 36); } }
  });

  /** The boxes for one desk. `place` is the matrix of the desk itself. */
  function deskOf(desk, place) {
    const boxes = [], shows = []; const add = (x, y, z, yaw, tilt, half, body, more) => { const c = Math.cos(yaw), s = Math.sin(yaw), a = Math.cos(tilt), b = Math.sin(tilt); boxes.push({ half, body, model: times(place, matrix([[c, 0, -s], [s * b, a, c * b], [s * a, -b, c * a]], [x, y, z])), ...more }); }, DARK = [0.012, 0.012, 0.016], ALU = [0.42, 0.43, 0.46];
    for (const s of placeScreens(desk)) {
      const show = { i: s.at, w: s.w, h: s.h, t: null, canvas: null, lit: false, was: undefined }, thick = s.laptop ? 0.004 : 0.013, back = [Math.sin(s.yaw) * Math.cos(s.tilt), -Math.sin(s.tilt), Math.cos(s.yaw) * Math.cos(s.tilt)]; shows.push(show); add(...[s.x, s.y, s.z].map((q, k) => q - back[k] * thick), s.yaw, -s.tilt, [s.w / 2, s.h / 2, thick], s.laptop ? ALU : DARK, { show, edge: Math.min(0.009, s.w * 0.04) });
      if (s.laptop) { add(0, 0.759, 0.042, 0, 0, [s.w / 2, 0.009, 0.118], ALU); add(0, 0.7685, 0.006, 0, 0, [s.w * 0.45, 0.0012, 0.056], DARK); }
      else if (s.stands) { const low = 0.75; add(s.x, low + 0.007, s.z - 0.02, s.yaw, 0, [Math.min(0.1, s.w * 0.36), 0.007, 0.075], DARK); add(s.x, (low + s.y) / 2, s.z - 0.045, s.yaw, 0, [0.02, (s.y - low) / 2, 0.012], DARK); } else add(s.x, s.y - s.h / 2 - 0.15, s.z - 0.05, s.yaw, 0, [0.014, 0.16, 0.012], DARK);
    }
    return { boxes, shows, /** The game calls this a few times a second. `paint(canvas, i)` draws what is on screen number i, or gives back false when it is off. */
      refresh(paint) { for (const q of shows) { q.canvas ??= Object.assign(document.createElement('canvas'), { width: Math.max(16, Math.round(q.w * 420)), height: Math.max(16, Math.round(q.h * 420)), scale: 2 }); const on = paint(q.canvas, q); q.lit = on !== false; if (!q.lit) continue; q.t ??= draw.texture(gl.TEXTURE_2D, 7); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, q.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, q.canvas); } },
      forget() { for (const q of shows) if (q.t) gl.deleteTexture(q.t); } };
  }
  return { deskOf };
}
