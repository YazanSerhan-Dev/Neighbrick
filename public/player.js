// Plays the films of the people in the room. Every person has one file with all their movements, and
// their pictures are laid over the drawing of the house. The lower half of a picture says how much of
// the room behind the person is covered or in their shadow.

const AHEAD = 4; // pictures that are ready before they are needed

/** Reads a person's file: how long every picture is, then all the pictures one after another. */
export async function loadPerson(address) {
  const response = await fetch(address);
  if (!response.ok) throw new Error(`${address} is missing`);
  const all = new Uint8Array(await response.arrayBuffer()), size = new DataView(all.buffer).getUint32(0, true);
  const index = JSON.parse(new TextDecoder().decode(all.subarray(4, 4 + size))), films = {};
  let at = 4 + size;
  for (const [name, sizes] of Object.entries(index)) films[name] = sizes.map((s) => { at += s; return all.subarray(at - s, at); });
  return films;
}

/** Turns the movements of one actor into pictures, a few ahead of time. */
export function createPlayer(actor, films, codec, onTrouble) {
  let decoder = null, line = [], count = 0, over = false;
  const drop = () => { for (const slot of line) slot.frame?.close(); line = []; };
  function start() {
    const mine = new VideoDecoder({
      output: (frame) => { const slot = decoder === mine && line.find((s) => !s.ready); if (!slot) return frame.close(); slot.frame = frame; slot.ready = true; },
      error: () => { if (decoder !== mine) return; decoder = null; drop(); if (!over) { actor.again(); onTrouble(); } },
    });
    decoder = mine;
    decoder.configure({ codec, optimizeForLatency: true, hardwareAcceleration: 'prefer-software' });
  }
  return {
    actor,
    films,
    /** Asks for the next pictures. `most` is 1 when nothing should move. */
    feed(most = AHEAD) {
      while (!over && line.length < most) {
        if (!decoder) start();
        const now = actor.next();
        if (!now) { line.push({ ready: true, frame: null, now: null }); continue; }
        line.push({ ready: false, frame: null, now });
        // The first picture of a movement is whole. The others only say what has changed
        decoder.decode(new EncodedVideoChunk({ type: now.i === 0 ? 'key' : 'delta', timestamp: ++count * 1000, data: films[now.clip][now.i] }));
      }
    },
    /** The next picture if it is ready: `{ now, frame }`. Whoever takes the frame has to close it. */
    take: () => (line[0]?.ready ? line.shift() : null),
    /** Only one picture is wanted, so everything has to come out right away. */
    flush: () => decoder?.flush().catch(() => {}),
    restart() { const old = decoder; decoder = null; drop(); if (old && old.state !== 'closed') old.close(); },
    stop() { over = true; this.restart(); actor.leave(); },
  };
}

const VERTEX = `#version 300 es
uniform vec4 at; uniform vec2 house; out vec2 q;
void main() { q = vec2(gl_VertexID & 1, gl_VertexID >> 1); vec2 p = (at.xy + q * at.zw) / house; gl_Position = vec4(p.x * 2. - 1., 1. - p.y * 2., 0, 1); }`;
const FRAGMENT = `#version 300 es
precision highp float; in vec2 q; out vec4 o; uniform sampler2D film; uniform float edge;
void main() {
  float y = clamp(q.y * .5, edge, .5 - edge);
  vec3 c = max(texture(film, vec2(q.x, y)).rgb - .004, 0.);
  float covered = clamp((texture(film, vec2(q.x, y + .5)).g - .012) / .98, 0., 1.);
  o = vec4(min(c, vec3(covered)), covered);
}`;

/** The layer with the people. It is see-through wherever nobody is. */
export function createLayer(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) return null;
  let program, places;
  const textures = new Map();
  function prepare() {
    textures.clear();
    program = gl.createProgram();
    for (const [kind, code] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) { const s = gl.createShader(kind); gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(program, s); }
    gl.linkProgram(program); gl.useProgram(program);
    places = Object.fromEntries(['at', 'house', 'edge'].map((n) => [n, gl.getUniformLocation(program, n)]));
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);
  }
  prepare();
  canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());
  canvas.addEventListener('webglcontextrestored', prepare);
  return {
    /** Gives an actor a new picture. */
    put(id, frame) {
      if (!textures.has(id)) { const t = gl.createTexture(); textures.set(id, t); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); }
      gl.bindTexture(gl.TEXTURE_2D, textures.get(id));
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, frame);
    },
    /** Draws everyone, the farthest first. Each is `{ id, x, y, w, h, rows }`. */
    draw(people, width, height) {
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform2f(places.house, width, height);
      for (const p of people) { if (!textures.has(p.id)) continue; gl.bindTexture(gl.TEXTURE_2D, textures.get(p.id)); gl.uniform4f(places.at, p.x, p.y, p.w, p.h); gl.uniform1f(places.edge, 0.25 / p.rows); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    },
    forget(id) { if (textures.has(id)) { gl.deleteTexture(textures.get(id)); textures.delete(id); } },
  };
}
