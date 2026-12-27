// Draws the rooms and everything that moves in them. What is outside is in outside.js. No libraries: this is all of it.
import { clamp, cross, dot, lens, looking, mul, norm, standing, sub, times } from './maths.js';
import { ABOVE_FRAG, ABOVE_VERT, DOT_FRAG, DOT_VERT, HOUSE_FRAG, HOUSE_VERT } from './shaders.js';

const EXPOSURE = 1.8, AROUND = 12; // metres that the shadow map covers

/** Reads world.bin, which studio/world.mjs makes. */
export async function loadWorld(url) {
  const data = await (await fetch(url)).arrayBuffer(), d = new DataView(data); if (d.getUint32(0, true) !== 0x4b4c424e) throw new Error('this is not a house');
  const start = 8 + d.getUint32(4, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 8, start - 8)));
  for (const a of Object.values(head.air ?? {})) a.light = Float32Array.from(new Uint16Array(data, start + a.at, a.count[0] * a.count[1] * a.count[2] * 36), (v) => (v / 65535) ** 2 * 16);
  return { data, start, ...head };
}

/** The light at a place in the air: from the right, left, top, bottom, front and back. `on` says which lamps are lit. */
export function lightAt({ light, count: [X, Y, Z], from, step, tint }, [x, y, z], on, turned = false) {
  const u = clamp((x - from[0]) / step[0], 0, X - 1.001), v = clamp((y - from[1]) / step[1], 0, Y - 1.001), w = clamp((z - from[2]) / step[2], 0, Z - 1.001), a = Math.floor(u), b = Math.floor(v), c = Math.floor(w), out = new Float32Array(18);
  for (let k = 0; k < 8; k++) { const i = k & 1, j = k >> 1 & 1, l = k >> 2, part = (i ? u - a : 1 - u + a) * (j ? v - b : 1 - v + b) * (l ? w - c : 1 - w + c); if (part < 1e-4) continue; const o = (((c + l) * Y + b + j) * X + a + i) * 36;
    for (let s = 0; s < 6; s++) { const t = (turned && (s < 2 || s > 3) ? s ^ 1 : s) * 3, q = o + s * 6; for (let n = 0; n < 3; n++) out[t + n] += part * (light[q + n] * on[0] + light[q + 3] * tint[0][n] * on[1] + light[q + 4] * tint[1][n] * on[2] + light[q + 5] * tint[2][n] * on[3]); } }
  return out;
}

export async function createDraw(canvas, world, pictures) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); if (!gl) throw new Error('no webgl2');
  const shader = (kind, text) => { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); return s; };
  const program = (vert, frag) => { const p = gl.createProgram(), a = shader(gl.VERTEX_SHADER, vert), b = shader(gl.FRAGMENT_SHADER, frag); gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`${gl.getShaderInfoLog(a) ?? ''}${gl.getShaderInfoLog(b) ?? ''}${gl.getProgramInfoLog(p) ?? ''}`); const at = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const { name } = gl.getActiveUniform(p, i), short = name.replace('[0]', ''); at[short] = gl.getUniformLocation(p, name); } return { p, at }; };
  const texture = (target, unit, { min = gl.LINEAR, mag = gl.LINEAR, wrap = gl.CLAMP_TO_EDGE } = {}) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(target, t); gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, mag); gl.texParameteri(target, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(target, gl.TEXTURE_WRAP_T, wrap); if (target === gl.TEXTURE_3D) gl.texParameteri(target, gl.TEXTURE_WRAP_R, wrap); return t; };
  const floats = gl.getExtension('EXT_color_buffer_float') ?? gl.getExtension('EXT_color_buffer_half_float'), smooth = gl.getExtension('EXT_texture_filter_anisotropic');
  const house = program(HOUSE_VERT, HOUSE_FRAG), aboveP = program(ABOVE_VERT, ABOVE_FRAG), dots = program(DOT_VERT, DOT_FRAG);

  // ---------- pictures. Every unit has its own thing: 0 materials, 1 noise, 2 pictures, 3 television, 4 arcade machine, 5 what is above, 6 mirror, 7 loose pictures
  { const n = world.mats.length, m = new Float32Array(n * 12); world.mats.forEach((q, i) => { m.set([...q.c, q.rough, ...(q.emi ?? [0, 0, 0]), q.metal ? -1 : q.sheen, q.kind, q.tex, 0, q.name === 'corner' ? 1 : q.name === 'mirror' ? 2 : 0], i * 12); }); texture(gl.TEXTURE_2D, 0, { min: gl.NEAREST, mag: gl.NEAREST }); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 3, n, 0, gl.RGBA, gl.FLOAT, m); }
  { const n = 64, m = new Uint8Array(n ** 3); let s = 12345; for (let i = 0; i < m.length; i++) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; m[i] = s & 255; } texture(gl.TEXTURE_3D, 1, { min: gl.LINEAR_MIPMAP_LINEAR, wrap: gl.REPEAT }); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, n, n, n, 0, gl.RED, gl.UNSIGNED_BYTE, m); gl.generateMipmap(gl.TEXTURE_3D); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); }
  { const cols = 4, s = pictures.width / cols, n = world.pictures, c = new OffscreenCanvas(s, s), x = c.getContext('2d', { willReadFrequently: true }); texture(gl.TEXTURE_2D_ARRAY, 2, { min: gl.LINEAR_MIPMAP_LINEAR }); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 9, gl.RGBA8, s, s, n); if (smooth) gl.texParameterf(gl.TEXTURE_2D_ARRAY, smooth.TEXTURE_MAX_ANISOTROPY_EXT, 4); for (let i = 0; i < n; i++) { x.drawImage(pictures, (i % cols) * s, Math.floor(i / cols) * s, s, s, 0, 0, s, s); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, s, s, 1, gl.RGBA, gl.UNSIGNED_BYTE, x.getImageData(0, 0, s, s)); } gl.generateMipmap(gl.TEXTURE_2D_ARRAY); }
  const screens = [3, 4].map((unit) => { const t = texture(gl.TEXTURE_2D, unit); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([8, 9, 14, 255])); return { t, unit }; });
  const MAP = 1024, aboveT = texture(gl.TEXTURE_2D, 5), aboveF = gl.createFramebuffer(); let hasAbove = false;
  if (floats) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, MAP, MAP, 0, gl.RED, gl.HALF_FLOAT, null); const depth = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, MAP, MAP); gl.bindFramebuffer(gl.FRAMEBUFFER, aboveF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, aboveT, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth); hasAbove = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
  if (!hasAbove) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  // The mirror is drawn a little smaller, with soft edges, and then copied
  const mirror = { w: 0, h: 0, t: texture(gl.TEXTURE_2D, 6), f: gl.createFramebuffer(), soft: gl.createFramebuffer(), c: gl.createRenderbuffer(), d: gl.createRenderbuffer() };
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  const mirrorSize = (w, h) => { if (mirror.w === w && mirror.h === h) return; Object.assign(mirror, { w, h }); gl.activeTexture(gl.TEXTURE6); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)); gl.bindRenderbuffer(gl.RENDERBUFFER, mirror.c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA8, w, h); gl.bindRenderbuffer(gl.RENDERBUFFER, mirror.d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, mirror.soft); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, mirror.c); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, mirror.d); gl.bindFramebuffer(gl.FRAMEBUFFER, mirror.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, mirror.t, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); };

  // ---------- shapes
  const all = new Uint8Array(world.data, world.start), corners = gl.createBuffer(), order = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, corners); gl.bufferData(gl.ARRAY_BUFFER, all, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, all, gl.STATIC_DRAW);
  const meshes = {}; for (const [name, m] of Object.entries(world.meshes)) {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, corners); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order);
    const part = (i, n, kind, scaled, at) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, kind, scaled, 28, m.v + at); }; part(0, 3, gl.UNSIGNED_SHORT, true, 0); part(1, 2, gl.UNSIGNED_BYTE, false, 6); part(2, 2, gl.BYTE, true, 8); part(3, 4, gl.UNSIGNED_BYTE, true, 12); part(4, 3, gl.UNSIGNED_SHORT, true, 16); part(5, 3, gl.UNSIGNED_SHORT, true, 22); gl.bindVertexArray(null);
    meshes[name] = { vao, count: m.c, kind: m.n > 65535 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, at: m.i, lo: m.lo, hi: m.hi, span: m.hi.map((v, k) => v - m.lo[k]) };
  }
  const CITY = world.mats.find((m) => m.name === 'city').tex, NONE = { to: [0, 1, 0, 0], c: [0, 0, 0], sky: new Float32Array(9), far: standing(0, 0, 0), near: standing(0, 0, 0), night: 1 };
  const empty = gl.createVertexArray(), one = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

  /** Is any of this box on the screen? */
  const inSight = (view, m, model) => {
    const out = [0, 0, 0, 0, 0]; for (let i = 0; i < 8; i++) { const x0 = i & 1 ? m.hi[0] : m.lo[0], y0 = i & 2 ? m.hi[1] : m.lo[1], z0 = i & 4 ? m.hi[2] : m.lo[2], x = model[0] * x0 + model[4] * y0 + model[8] * z0 + model[12], y = model[1] * x0 + model[5] * y0 + model[9] * z0 + model[13], z = model[2] * x0 + model[6] * y0 + model[10] * z0 + model[14]; const X = view[0] * x + view[4] * y + view[8] * z + view[12], Y = view[1] * x + view[5] * y + view[9] * z + view[13], W = view[3] * x + view[7] * y + view[11] * z + view[15]; if (X < -W) out[0]++; if (X > W) out[1]++; if (Y < -W) out[2]++; if (Y > W) out[3]++; if (W < 0) out[4]++; } return !out.some((n) => n === 8);
  };
  const triangles = (m) => { gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, m.kind, m.at); };
  const { at } = house, extra = []; // extra: others who want to draw with the same view, like the people

  /** Sets the lamps that make highlights, for one part of the house. */
  function lamps(at, list, on, main) { const p = new Float32Array(24), c = new Float32Array(18), wide = new Float32Array(18), high = new Float32Array(18), use = list.slice(0, 6); use.forEach((l, i) => { p.set([...l.p, l.r], i * 4); c.set(l.e.map((v) => v * on[l.g]), i * 3); if (l.u) { wide.set(l.u, i * 3); high.set(l.v, i * 3); } }); gl.uniform3fv(at.uWide, wide); gl.uniform3fv(at.uHigh, high); gl.uniform4fv(at.uLight, p); gl.uniform3fv(at.uShine, c); gl.uniform1i(at.uLights, use.length); gl.uniform3fv(at.uMain, main ?? use[0].p); }
  /** What both the house and the people need to know. */
  function basics(at, scene, eye, w, h) { for (const [name, unit] of [['uMats', 0], ['uNoise', 1], ['uPics', 2], ['uScreen', 3], ['uScreen2', 4], ['uAbove', 5], ['uMirror', 6]]) if (at[name]) gl.uniform1i(at[name], unit); gl.uniform3fv(at.uEye, eye); gl.uniform2f(at.uSize, w, h); gl.uniform1f(at.uExposure, EXPOSURE); gl.uniform1i(at.uLess, scene.less ? 1 : 0); gl.uniform4f(at.uAboveAt, scene.above[0], scene.above[1], hasAbove ? AROUND : 1e-6, 0);
    const s = scene.sun ?? NONE; gl.uniform1i(at.uSunMap, 8); gl.uniform1i(at.uNearMap, 9); gl.uniform4fv(at.uSunTo, s.to); gl.uniform3fv(at.uSunC, s.c); gl.uniform3fv(at.uSky, s.sky); gl.uniformMatrix4fv(at.uSunView, false, s.far); gl.uniformMatrix4fv(at.uNearView, false, s.near); gl.uniform1f(at.uOut, 0); if (at.uCity) gl.uniform1i(at.uCity, CITY); if (at.uNight) gl.uniform1f(at.uNight, s.night); }

  function everything(scene, view, eye, w, h, { mirrored = false } = {}) {
    gl.useProgram(house.p); basics(at, scene, eye, w, h); gl.uniformMatrix4fv(at.uView, false, view); gl.uniform1i(at.uMirrorOn, mirrored || !scene.mirror ? 0 : 1); gl.uniform1f(at.uAlpha, 1); gl.uniform4f(at.uTintAll, 1, 1, 1, 0); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    const show = (name, model, { on, lit = 1, wall, shadowed = 1, tint, cube, heights }) => { const m = meshes[name]; if (!m || !inSight(view, m, model)) return; gl.uniformMatrix4fv(at.uModel, false, model); gl.uniform3fv(at.uLo, m.lo); gl.uniform3fv(at.uSpan, m.span); gl.uniform1i(at.uLit, lit); gl.uniform1i(at.uShadowed, shadowed); gl.uniform4fv(at.uSwitch, on); gl.uniform4fv(at.uGlowing, on); if (wall) gl.uniform3fv(at.uWall, wall); if (tint) gl.uniform4fv(at.uTintAll, tint); if (cube) { gl.uniform3fv(at.uCube, cube); gl.uniform2fv(at.uCubeAt, heights); } triangles(m); if (tint) gl.uniform4f(at.uTintAll, 1, 1, 1, 0); };
    const tints = (name) => gl.uniform3fv(at.uTint, world.air[name].tint.flat()), glass = [];
    // The house itself, then the rooms that somebody can look into
    tints('house'); if (scene.living) { lamps(at, scene.lamps.living, scene.on); show('living', one, { on: scene.on }); glass.push(['houseGlass', one, scene.on, scene.lamps.living]); }
    tints('den'); for (const r of scene.rooms) { const m = r.model, d = [0, 1, 2].map((k) => eye[k] - m[12 + k]); gl.uniform3f(at.uIn, ...[0, 4, 8].map((c) => d[0] * m[c] + d[1] * m[c + 1] + d[2] * m[c + 2])); lamps(at, r.lamps, r.on); show('den', r.model, { on: r.on, wall: r.wall }); glass.push(['denGlass', r.model, r.on, r.lamps]); }
    for (const p of scene.panes ?? []) glass.push([p.mesh, p.model, scene.on, p.lamps]);
    for (const t of scene.things) { lamps(at, t.lamps, t.on); gl.uniform1f(at.uOut, t.out ?? 0); show(t.mesh, t.model, { on: t.on, lit: 0, shadowed: 0, cube: t.cube, heights: t.heights, tint: t.tint }); }
    for (const f of extra) f(scene, view, eye, w, h, { mirrored, basics, lamps });
    if (scene.outside) outside.solid(scene, view, eye, w, h);
    gl.useProgram(house.p); gl.uniform1f(at.uOut, scene.inStreet ? 1 : 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); for (const [name, model, on, list] of glass) { lamps(at, list.filter((l) => !l.u), on); show(name, model, { on }); }
    // Soft light around the lamps
    gl.useProgram(dots.p); gl.uniformMatrix4fv(dots.at.uView, false, view); gl.uniform1i(dots.at.uKind, 0); gl.bindVertexArray(empty); gl.blendFunc(gl.ONE, gl.ONE);
    const R = [view[0], view[4], view[8]], f = norm(scene.dir), right = norm(cross(f, [0, 1, 0])), up = cross(right, f); void R;
    if (scene.puffs?.length) { gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); for (const q of scene.puffs) { gl.uniform1i(dots.at.uKind, q.kind); gl.uniform3fv(dots.at.uAt, q.p); gl.uniform3fv(dots.at.uRight, mul(right, q.size)); gl.uniform3fv(dots.at.uUp, mul(up, q.size)); gl.uniform4f(dots.at.uColor, ...q.color, q.much); gl.uniform4f(dots.at.uAsh, q.a, 0, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } gl.uniform1i(dots.at.uKind, 0); gl.blendFunc(gl.ONE, gl.ONE); }
    for (const g of scene.glows) { const to = sub(g.p, eye), far = Math.hypot(...to); if (dot(to, mirrored ? scene.mirror.dir : f) < 0) continue; const p = sub(g.p, mul(to, Math.min(0.5, g.near / far))); gl.uniform3fv(dots.at.uAt, p); gl.uniform3fv(dots.at.uRight, mul(right, g.size)); gl.uniform3fv(dots.at.uUp, mul(up, g.size)); gl.uniform4f(dots.at.uColor, ...g.color, g.much); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    gl.depthMask(true); gl.disable(gl.BLEND);
  }

  let outside = null;
  return {
    gl, meshes, extra, program, texture, inSight, hasAbove, triangles, basics, set outside(v) { outside = v; },
    /** Puts a new picture on the television (0) or on the arcade machine (1). */
    screen(i, picture) { gl.activeTexture(gl.TEXTURE0 + screens[i].unit); gl.bindTexture(gl.TEXTURE_2D, screens[i].t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture); },
    /** Draws one picture of the whole scene. */
    frame(scene) {
      const w = canvas.width, h = canvas.height, eye = scene.eye, proj = lens(scene.fov, w / h, 0.05, scene.outside ? 260 : 60), view = times(proj, looking(eye, scene.dir, scene.roll)); scene.above = [Math.round(eye[0] / 0.25) * 0.25, Math.round(eye[2] / 0.25) * 0.25]; gl.disable(gl.CULL_FACE); gl.depthFunc(gl.LEQUAL); if (scene.daylight) outside.before(scene, eye);
      if (hasAbove) { // everything that moves, seen from the floor
        gl.bindFramebuffer(gl.FRAMEBUFFER, aboveF); gl.viewport(0, 0, MAP, MAP); gl.clearColor(99, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); const k = 2 / AROUND, lo = -0.4, hi = 3.4, up = new Float32Array([k, 0, 0, 0, 0, 0, 2 / (hi - lo), 0, 0, k, 0, 0, -scene.above[0] * k, -scene.above[1] * k, -(hi + lo) / (hi - lo), 1]);
        gl.enable(gl.DEPTH_TEST); gl.useProgram(aboveP.p); gl.uniformMatrix4fv(aboveP.at.uView, false, up); for (const t of scene.things) { if (t.flat) continue; const m = meshes[t.mesh]; gl.uniformMatrix4fv(aboveP.at.uModel, false, t.model); gl.uniform3fv(aboveP.at.uLo, m.lo); gl.uniform3fv(aboveP.at.uSpan, m.span); triangles(m); } for (const f of extra) f(scene, up, eye, MAP, MAP, { above: true });
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
      gl.clearColor(0.02, 0.02, 0.03, 1);
      if (scene.mirror) { // the same scene, seen from behind the glass
        const s = scene.less ? 0.5 : 0.75; mirrorSize(Math.max(8, Math.round(w * s)), Math.max(8, Math.round(h * s))); const { p, n } = scene.mirror, over = 2 * dot(sub(eye, p), n), eye2 = sub(eye, mul(n, over)), flip = new Float32Array([1 - 2 * n[0] * n[0], -2 * n[0] * n[1], -2 * n[0] * n[2], 0, -2 * n[0] * n[1], 1 - 2 * n[1] * n[1], -2 * n[1] * n[2], 0, -2 * n[0] * n[2], -2 * n[1] * n[2], 1 - 2 * n[2] * n[2], 0, 2 * dot(p, n) * n[0], 2 * dot(p, n) * n[1], 2 * dot(p, n) * n[2], 1]);
        // Cuts away everything behind the glass, by moving the near side of the picture onto it
        const cam = looking(eye, scene.dir, scene.roll), v2 = times(cam, flip), nn = [v2[0] * n[0] + v2[4] * n[1] + v2[8] * n[2], v2[1] * n[0] + v2[5] * n[1] + v2[9] * n[2], v2[2] * n[0] + v2[6] * n[1] + v2[10] * n[2]], pp = [0, 1, 2].map((i) => v2[i] * p[0] + v2[4 + i] * p[1] + v2[8 + i] * p[2] + v2[12 + i]), plane = [...nn, -dot(nn, pp) - 0.005], q = [(Math.sign(plane[0]) + proj[8]) / proj[0], (Math.sign(plane[1]) + proj[9]) / proj[5], -1, (1 + proj[10]) / proj[14]], c = 2 / (plane[0] * q[0] + plane[1] * q[1] + plane[2] * q[2] + plane[3] * q[3]), cut = new Float32Array(proj); cut[2] = plane[0] * c; cut[6] = plane[1] * c; cut[10] = plane[2] * c + 1; cut[14] = plane[3] * c;
        scene.mirror.dir = sub(scene.dir, mul(n, 2 * dot(scene.dir, n))); gl.bindFramebuffer(gl.FRAMEBUFFER, mirror.soft); gl.viewport(0, 0, mirror.w, mirror.h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); everything(scene, times(cut, v2), eye2, mirror.w, mirror.h, { mirrored: true });
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, mirror.soft); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, mirror.f); gl.blitFramebuffer(0, 0, mirror.w, mirror.h, 0, 0, mirror.w, mirror.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
      gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); everything(scene, view, eye, w, h); return view;
    },
  };
}
