// Draws the street as pixel art. Everything is made of small isometric boxes.
// Ground coordinates: "a" runs down-right, "b" runs down-left, "z" is up.
// Your building stands on the corner. Neighbours stand along the two roads behind it.
import { CRANE_ROOM, createEventScene, PARK_AT, VEHICLES } from './events.js';
import { createInside, insideSize, WIDE } from './inside.js';
import { createPeople, doorsOf, groundAt } from './people.js';
import { lookOf } from './residents.js';
import { createRoad, ROAD_VIEW } from './road.js';
import { aboveRoof, drawRare, lightRare } from './trophies.js';
import { NO_RARE } from '../lib/rare.js';
import { cleanRooms } from '../lib/rooms.js';
import { cleanFinds, NO_FINDS, stageOf } from '../lib/trips.js';

const HALF = 22;          // half the width of the widest part of the building
const EDGE_BACK = -34;    // the plot of land runs from here...
const EDGE_FRONT = 54;    // ...to here, on both axes
const FLOOR = 8;
const LOBBY = 15;
const ROAD_IN = 34;
const ROAD_OUT = 50;
const PLOT = 80;           // how much road a neighbour's plot takes up
const TOUR_SECONDS = 5.5;  // how long the van waits while people get in or out
const TO_FIRST = 74;      // from the middle of your building to the first neighbour's

// Brick colours: lit wall, shaded wall, awning
export const LOOKS = [
  ['#b5614c', '#8b4544', '#3f8580'],
  ['#c9a26b', '#9c7653', '#b5503f'], ['#6f86a8', '#53648a', '#d08a3c'], ['#7f9a80', '#5c7568', '#b5503f'],
  ['#94657f', '#6f4a68', '#4f8f88'], ['#d3c2a5', '#a8957f', '#4f6aa0'], ['#757286', '#565368', '#c98f3d'],
];

// Small pictures, one letter per colour. A dot is empty.
const INVADER = ['..#.....#..', '...#...#...', '..#######..', '.##.###.##.', '###########', '#.#######.#', '#.#.....#.#', '...##.##...'];
const MOON = ['..###....', '.###.....', '###...*..', '###..***.', '###...*..', '####....#', '.#######.', '..#####..'];
const GIFTS = {
  flowers: [['r', 'y', 'p'], ['g', 'g', 'g'], ['o', 'o', 'o'], ['.', 'o', '.']],
  cake: [['.', '.', 'y', '.', '.'], ['p', 'p', 'p', 'p', 'p'], ['w', 'w', 'w', 'w', 'w'], ['w', 'p', 'w', 'p', 'w']],
  lantern: [['.', 'd', '.'], ['d', 'd', 'd'], ['l', 'l', 'l'], ['l', 'l', 'l'], ['d', 'd', 'd']],
};
const GIFT_COLORS = { r: '#e2574c', y: '#ffd36b', p: '#f08fb0', g: '#5d8f5a', o: '#a5624a', w: '#f6ead8', d: '#5a3a3a', l: '#ffc34d' };
const GREENS = ['#4f7a58', '#6b9862', '#5f8a52', '#7fab66'];
const BLOSSOMS = ['#f08fb0', '#f6ead8', '#e9c46a'];
const NO_PARTS = { arcade: 0, cafe: 0, workshop: 0, garden: 0 };

const GLYPHS = {
  A: ['010', '101', '111', '101', '101'], R: ['110', '101', '110', '101', '101'],
  C: ['011', '100', '100', '100', '011'], D: ['110', '101', '101', '101', '110'],
  E: ['111', '100', '110', '100', '111'], Z: ['111', '001', '010', '100', '111'],
};

// hour, sky top, sky middle, horizon, shade over the buildings, shade strength, night amount
const SKY = [
  [0, '#0b1330', '#18284f', '#3d4775', '#0b1440', 0.56, 1],
  [5, '#0f1a3d', '#2a3662', '#6b5a80', '#0f1640', 0.5, 0.9],
  [6.8, '#33497d', '#b07a8c', '#f4b78e', '#33265a', 0.28, 0.3],
  [9, '#4b8fc2', '#8cc2dc', '#e6ecd9', '#33265a', 0, 0],
  [16, '#4b8fc2', '#8cc2dc', '#efe6cb', '#33265a', 0, 0],
  [18.2, '#2b3769', '#a8566f', '#f29d60', '#2d1c4c', 0.34, 0.45],
  [20.5, '#0f1a3f', '#22315d', '#57507e', '#0b1440', 0.52, 0.95],
  [24, '#0b1330', '#18284f', '#3d4775', '#0b1440', 0.56, 1],
];

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const css = (c) => `rgb(${c.map(Math.round).join(' ')})`;
const mix = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** Same input, same "random" number from 0 to 1. */
function noise(...parts) {
  let h = 2166136261;
  for (const p of parts) { h ^= p | 0; h = Math.imul(h, 16777619); h ^= h >>> 13; }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

function skyAt(hour) {
  const i = SKY.findIndex((s, n) => hour >= s[0] && hour <= SKY[n + 1][0]);
  const [p, q] = [SKY[i], SKY[i + 1]];
  const t = (hour - p[0]) / (q[0] - p[0]);
  const c = (n) => mix(rgb(p[n]), rgb(q[n]), t);
  return { top: c(1), middle: c(2), horizon: c(3), shade: c(4), shadeAmount: p[5] + (q[5] - p[5]) * t, night: p[6] + (q[6] - p[6]) * t };
}

/** Pixel-exact isometric drawing on a canvas context, around an origin. */
function pen(ctx, ox, oy, mark) {
  const column = (x, y, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(ox + x, Math.floor(oy + y), 1, h);
    mark?.(ox + x, Math.floor(oy + y), 1, h);
  };
  const self = {
    ground(a0, a1, b0, b1, z, color) {
      for (let x = a0 - b1; x < a1 - b0; x++) {
        const lo = Math.max(a0, b0 + x);
        const hi = Math.min(a1, b1 + x);
        const y = Math.floor(lo - x / 2 - z);
        column(x, y, Math.max(1, Math.floor(hi - x / 2 - z) - y + 1), color);
      }
    },
    /** A rectangle on a wall that faces down-left (constant b). */
    left(b, a, z, w, h, color) {
      for (let i = 0; i < w; i++) column(a + i - b, Math.floor((a + i + b) / 2) - z - h, h, color);
    },
    /** A rectangle on a wall that faces down-right (constant a). */
    right(a, b, z, w, h, color) {
      for (let i = 0; i < w; i++) column(a - b - i - 1, Math.floor((a + b + i + 1) / 2) - z - h, h, color);
    },
    box(a0, a1, b0, b1, z, h, top, left, right) {
      if (a1 <= a0 || b1 <= b0) return;
      self.ground(a0, a1, b0, b1, z + h, top);
      self.left(b1, a0, z, a1 - a0, h, left);
      self.right(a1, b0, z, b1 - b0, h, right);
    },
    dot(a, b, z, w, h, color) {
      const x = Math.round(ox + a - b - w / 2), y = Math.round(oy + (a + b) / 2 - z - h);
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
      mark?.(x, y, w, h);
    },
  };
  return self;
}

/** Splits the floors into three blocks that get narrower towards the top. */
function tiersFor(floors) {
  // The first block is always tall enough to hold the arcade sign
  const first = Math.min(floors, Math.max(5, Math.ceil(floors * 0.45)));
  const second = Math.min(floors - first, Math.ceil(floors * 0.33));
  const tiers = [];
  let z = LOBBY;
  for (const [count, half] of [[first, 22], [second, 18], [floors - first - second, 14]]) {
    if (count > 0) tiers.push({ count, half, z, top: z + count * FLOOR });
    z += count * FLOOR;
  }
  return tiers;
}

const heightOf = (floors) => LOBBY + floors * FLOOR;

/** Where the neighbours stand: first on the left road, then on the right, and so on. */
function placeFor(index) {
  const left = index % 2 === 0;
  const back = TO_FIRST + Math.floor(index / 2) * PLOT;
  return { side: left ? 'left' : 'right', da: left ? -back : 0, db: left ? 0 : -back };
}

/**
 * Room needed on the desktop, in drawing pixels, with space for smoke on top.
 * `left` and `right` are measured from the corner where your building stands.
 */
export function sizeFor(floors, neighbours = []) {
  const tops = neighbours.map((n, i) => { const { da, db } = placeFor(i); return heightOf(n.floors) - (da + db) / 2; });
  return {
    left: 94 + PLOT * Math.ceil(neighbours.length / 2),
    right: 94 + PLOT * Math.floor(neighbours.length / 2),
    height: Math.max(heightOf(floors), ...tops) + 160,
  };
}

/** Everything smoke comes out of: the chimney, and the workshop's tall stacks. */
function chimneysOf({ parts }, { half: r, top }) {
  const all = [{ a: -r + 5.5, b: -r + 5.5, z: top + 14 }];
  if (parts.workshop > 0) all.push({ a: r - 11, b: -r + 5, z: top + 27, stack: true });
  if (parts.workshop > 1) all.push({ a: -r + 5, b: r - 11, z: top + 27, stack: true });
  return all;
}

export function createScene(canvas, { reducedMotion = false, backdrop = true, freeArea }) {
  const screen = canvas.getContext('2d');
  const layer = () => { const c = document.createElement('canvas'); return { c, x: c.getContext('2d') }; };
  // On the desktop the picture is drawn small first, then enlarged to any size
  const small = backdrop ? { c: canvas, x: screen } : layer();
  const ctx = small.x;
  let enlarge = 1;
  const back = layer();
  const street = layer(); // all buildings with their lights, redrawn a few times a second

  function createHouse(id, seed, look) {
    return {
      id, seed, look, name: '', side: 'corner', da: 0, db: 0,
      mood: 'calm', floors: 5, shownFloors: 5, cpu: 0, memory: 30, parts: NO_PARTS,
      rooms: cleanRooms(), room: null, music: false, finds: NO_FINDS, rare: NO_RARE, crew: seed, away: [],
      body: layer(), front: layer(), smoke: [], smokeDue: 0, sleepers: [], sleepDue: 0,
    };
  }
  const own = createHouse(null, 0, LOOKS[0]);
  let neighbours = [];
  let visits = [];
  let network = 0;
  const people = createPeople({ reducedMotion });
  /** From the far ends of the street to the corner, so nearer things cover farther ones. */
  const farToNear = () => [...neighbours].sort((p, q) => p.da + p.db - q.da - q.db).concat(own);

  let W = 1, H = 1, ox = 0, oy = 0;
  let owners = new Uint8Array(1); // for every pixel: 0 is air, 1 is you, 2 and up are neighbours
  let sky = skyAt(12);
  let dirty = true;
  let laidOutFor = '';
  let lastBack = 0, lastStreet = 0, lastGrow = 0, last = 0;
  let cars = [], carDue = 0, carCount = 0;
  let parked = null; // the fire engine, the lorry or the residents' van in front of your building
  let trip = null;   // where two of your residents are, if they are away
  let tour = null;   // they are getting into the van right now, or out of it
  let toured = 0;    // the last moment that this was played for
  const road = createRoad({ noise, mix, rgb, css, reducedMotion });
  const inside = createInside({ noise, mix, rgb, css, reducedMotion });
  let visiting;      // whose rooms you look at: null is you, undefined means you are outside, 'road' is the trip
  let dip = null;    // the short dark moment on the way in or out
  const onRoad = () => visiting === 'road' && trip !== null;
  const host = () => (visiting === undefined ? null : visiting === null ? own : neighbours.find((n) => n.id === visiting) ?? null);

  function extent() {
    const size = sizeFor(Math.max(own.floors, own.shownFloors), neighbours.map((n) => ({ floors: Math.max(n.floors, n.shownFloors) })));
    // On the desktop there is always room for the crane
    if (backdrop && events.now.delivery) size.height += CRANE_ROOM;
    return size;
  }
  const situation = () => `${window.innerWidth} ${window.innerHeight} ${window.devicePixelRatio} ${neighbours.length} ${host() ? insideSize(host()).above : onRoad()}`;

  function layout() {
    laidOutFor = situation();
    if (host()) return layoutInside();
    if (onRoad()) return layoutRoad();
    const { left, right, height } = extent();
    if (!backdrop) {
      // On the desktop the window has already been given the right size
      const scale = window.innerWidth / (left + right);
      const pixels = scale * (window.devicePixelRatio || 1);
      // In-between sizes: enlarge a bit too much, then let the browser shrink it smoothly.
      // Otherwise some pixels would look fatter than others.
      const even = Math.abs(pixels - Math.round(pixels)) < 0.02 && pixels > 0.9;
      enlarge = even ? 1 : Math.ceil(pixels);
      canvas.style.imageRendering = even ? 'pixelated' : 'auto';
      return resize(left + right, Math.max(1, Math.round(window.innerHeight / scale)), scale, (w, h) => [left, h - 70]);
    }
    const dpr = window.devicePixelRatio || 1;
    const area = freeArea();
    const needHeight = height - 48;
    const fits = Math.min(area.height * dpr / needHeight, area.width * dpr / (left + right), 5 * dpr);
    // Whole numbers keep the pixels even. Half steps are only for small screens.
    const scale = fits >= 2 ? Math.floor(fits) : Math.max(0.5, Math.floor(fits * 2) / 2);
    const bottom = Math.round(area.height * dpr / scale);
    // A small street sits nearer the middle, a tall one uses the full height
    resize(Math.ceil(area.canvasWidth * dpr / scale), Math.ceil(area.canvasHeight * dpr / scale), scale / dpr, () => [
      Math.round((area.left + area.width / 2) * dpr / scale + (left - right) / 2),
      Math.round(bottom - 78 - Math.max(0, bottom - needHeight) * 0.35),
    ]);
  }

  function layoutRoad() {
    const dpr = window.devicePixelRatio || 1, area = freeArea();
    const fits = Math.min(area.height * dpr / ROAD_VIEW.height, area.width * dpr / ROAD_VIEW.width, 6 * dpr);
    const scale = fits >= 2 ? Math.floor(fits) : Math.max(0.5, Math.floor(fits * 2) / 2);
    resize(Math.ceil(area.canvasWidth * dpr / scale), Math.ceil(area.canvasHeight * dpr / scale), scale / dpr, () => [
      Math.round((area.left + area.width / 2) * dpr / scale), Math.round(area.height * dpr / scale * 0.8),
    ]);
  }

  function layoutInside() {
    const dpr = window.devicePixelRatio || 1, area = freeArea(), { width, above, below } = insideSize(host());
    const fits = Math.min(area.height * dpr / (above + below), area.width * dpr / width, 5 * dpr);
    const scale = fits >= 2 ? Math.floor(fits) : Math.max(0.5, Math.floor(fits * 2) / 2);
    const high = Math.round(area.height * dpr / scale);
    resize(Math.ceil(area.canvasWidth * dpr / scale), Math.ceil(area.canvasHeight * dpr / scale), scale / dpr, () => [
      Math.round((area.left + area.width / 2) * dpr / scale - WIDE / 2), Math.round(high - below - Math.max(0, high - above - below) * 0.4),
    ]);
  }

  function resize(width, height, cssScale, origin) {
    W = width;
    H = height;
    for (const c of [small.c, back.c, street.c]) { c.width = W; c.height = H; }
    if (!backdrop) { canvas.width = W * enlarge; canvas.height = H * enlarge; }
    canvas.style.width = `${W * cssScale}px`;
    canvas.style.height = `${H * cssScale}px`;
    [ox, oy] = origin(W, H);
    owners = new Uint8Array(W * H);
    dirty = true;
  }

  /** A pen that draws around one building's own middle. */
  const penFor = (house, context, mark) => pen(context, ox + house.da - house.db, oy + (house.da + house.db) / 2, mark);

  function drawHouses() {
    owners.fill(0);
    for (const house of farToNear()) drawHouse(house);
  }

  function drawBackdrop() {
    const now = new Date();
    sky = skyAt(now.getHours() + now.getMinutes() / 60);
    if (!backdrop) return;
    const image = back.x.createImageData(W, H);
    const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    const steps = 22;
    const colors = Array.from({ length: steps + 1 }, (_, i) => {
      const t = i / steps;
      return t < 0.55 ? mix(sky.top, sky.middle, t / 0.55) : mix(sky.middle, sky.horizon, (t - 0.55) / 0.45);
    });
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const level = (y / H) * steps + (bayer[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
        const c = colors[Math.min(steps, Math.floor(level))];
        const i = (y * W + x) * 4;
        image.data[i] = c[0]; image.data[i + 1] = c[1]; image.data[i + 2] = c[2]; image.data[i + 3] = 255;
      }
    }
    back.x.putImageData(image, 0, 0);

    if (sky.night > 0.2) {
      for (let i = 0; i < W * H / 900; i++) {
        back.x.fillStyle = `rgb(246 234 216 / ${sky.night * (0.25 + 0.7 * noise(i, 3))})`;
        back.x.fillRect(Math.floor(noise(i, 1) * W), Math.floor(noise(i, 2) * H * 0.62), 1, 1);
      }
      // A crescent moon
      const mx = Math.round(Math.min(ox + (host() ? WIDE + 24 : 110), W - 22)), my = 30;
      for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) {
        if (x * x + y * y > 81 || (x + 5) ** 2 + (y + 3) ** 2 < 72) continue;
        back.x.fillStyle = `rgb(250 238 205 / ${sky.night})`;
        back.x.fillRect(mx + x, my + y, 1, 1);
      }
    }

    if (onRoad()) return; // out there is no city
    // The rest of the city, far away. Nobody lives there yet, so few lights are on.
    for (const [seed, tall, tint] of [[11, 0.3, 0.3], [29, 0.19, 0.58]]) {
      const color = css(mix(sky.horizon, mix(sky.top, sky.shade, 0.35), tint));
      for (let x = -4, i = 0; x < W; i++) {
        const w = 9 + Math.floor(noise(seed, i) * 15);
        const h = Math.floor(H * tall * (0.45 + 0.55 * noise(seed, i, 5)));
        back.x.fillStyle = color;
        back.x.fillRect(x, H - h, w, h);
        if (noise(seed, i, 6) > 0.7) back.x.fillRect(x + (w >> 1), H - h - 7, 1, 7);
        for (let k = 0; k < 5; k++) {
          if (noise(seed, i, k, 7) > sky.night * 0.3) continue;
          back.x.fillStyle = `rgb(255 211 107 / ${0.55 * tint + 0.2})`;
          back.x.fillRect(x + 2 + Math.floor(noise(seed, i, k, 8) * (w - 4)), H - h + 4 + Math.floor(noise(seed, i, k, 9) * h * 0.7), 1, 2);
        }
        x += w + Math.floor(noise(seed, i, 4) * 3);
      }
    }
  }

  function drawHouse(house) {
    const { seed, side, look } = house;
    for (const part of [house.body, house.front]) {
      if (part.c.width !== W || part.c.height !== H) { part.c.width = W; part.c.height = H; } else part.x.clearRect(0, 0, W, H);
    }
    const owner = house === own ? 1 : neighbours.indexOf(house) + 2;
    const mark = (px, py, w, h) => {
      for (let y = Math.max(0, py); y < Math.min(H, py + h); y++) for (let x = Math.max(0, px); x < Math.min(W, px + w); x++) owners[y * W + x] = owner;
    };
    const x = house.body.x;
    const p = penFor(house, x, mark);
    const tiers = tiersFor(house.shownFloors);
    const [wall, wallShade, awning] = look;
    const darker = (hex, by = 0.14) => css(mix(rgb(hex), [30, 16, 36], by));
    const lighter = (hex) => css(mix(rgb(hex), [255, 226, 196], 0.13));

    // The plot: earth, road, pavement, garden. The corner has two roads, neighbours have one.
    const corner = side === 'corner';
    const [a0, a1] = side === 'left' ? [-PLOT / 2, PLOT / 2] : [EDGE_BACK, EDGE_FRONT];
    const [b0, b1] = side === 'right' ? [-PLOT / 2, PLOT / 2] : [EDGE_BACK, EDGE_FRONT];
    p.box(a0, a1, b0, b1, -14, 14, '#c9b9a4', '#7a5246', '#5c3d3f');
    if (side !== 'right') p.left(b1, a0, -4, a1 - a0, 4, '#a99a8c');
    if (side !== 'left') p.right(a1, b0, -4, b1 - b0, 4, '#8b7e7b');
    for (let i = 0; i < 26; i++) {
      const at = Math.floor(noise(seed, i, 40) * (PLOT - 4)) + 2, down = -13 + Math.floor(noise(seed, i, 41) * 7);
      if (i % 2 && side !== 'right') p.left(b1, a0 + at, down, 3, 1, '#94675a');
      else if (i % 2 === 0 && side !== 'left') p.right(a1, b0 + at, down, 3, 1, '#744f4f');
    }
    if (side !== 'right') p.ground(a0, corner ? ROAD_OUT : a1, ROAD_IN, ROAD_OUT, 0, '#565768');
    if (side !== 'left') p.ground(ROAD_IN, ROAD_OUT, b0, corner ? ROAD_OUT : b1, 0, '#565768');
    for (let at = (corner ? EDGE_BACK : -PLOT / 2) + 3; at < 36; at += 10) {
      if (side !== 'right') p.ground(at, at + 5, 42, 43, 0, '#e8d9b0');
      if (side !== 'left') p.ground(42, 43, at, at + 5, 0, '#e8d9b0');
    }
    p.ground(a0 + 2, side === 'left' ? a1 - 2 : 24, b0 + 2, -HALF - 1, 0, '#6f9464');
    p.ground(a0 + 2, -HALF - 1, b0 + 2, side === 'right' ? b1 - 2 : 24, 0, '#6f9464');

    // Lobby and shop
    p.box(-HALF, HALF, -HALF, HALF, 0, LOBBY, '#d8b898', '#e0c3a0', '#b8957f');
    p.left(HALF, -19, 2, 24, 9, '#33405c');
    for (const at of [-12, -5]) p.left(HALF, at, 2, 1, 9, '#e0c3a0');
    p.left(HALF, 10, 0, 8, 11, '#4a2f38');
    p.left(HALF, 11, 1, 6, 9, '#7a4640');
    p.right(HALF, -18, 0, 13, 11, '#4a2f38');
    p.right(HALF, -17, 0, 11, 10, '#33405c');
    p.right(HALF, -12, 0, 1, 10, '#4a2f38');
    for (const at of [2, 11]) p.right(HALF, at, 3, 7, 7, '#33405c');
    for (let i = 0; i < 13; i++) {
      const stripe = i % 2 ? '#f0e2c8' : awning;
      p.box(-20 + i * 2, -18 + i * 2, HALF, HALF + 5, 11, 2, stripe, stripe, darker(awning, 0.3));
    }

    // Brick floors with a stone ledge on each block
    tiers.forEach(({ count, half, z, top }, n) => {
      p.box(-half, half, -half, half, z, count * FLOOR, '#8f7f7c', wall, wallShade);
      for (let f = 0; f < count; f++) {
        p.left(half, -half, z + f * FLOOR, half * 2, 1, darker(wall));
        p.right(half, -half, z + f * FLOOR, half * 2, 1, darker(wallShade));
      }
      for (let i = 0; i < count * 9; i++) {
        const at = -half + Math.floor(noise(seed, n, i, 20) * (half * 2 - 3)), up = z + 1 + Math.floor(noise(seed, n, i, 21) * (count * FLOOR - 2));
        if (i % 2) p.left(half, at, up, 3, 1, lighter(wall)); else p.right(half, at, up, 3, 1, lighter(wallShade));
      }
      p.left(half, -half, z - 1, half * 2, 2, '#ecd3ae');
      p.right(half, -half, z - 1, half * 2, 2, '#c4a289');
      p.box(-half - 1, half + 1, -half - 1, half + 1, top - 2, 3, '#ecd3ae', '#ecd3ae', '#c4a289');
      p.ground(-half + 1, half - 1, -half + 1, half - 1, top, '#7d7177');
      const next = tiers[n + 1];
      if (next) for (const at of [-half + 3, half - 9]) {
        p.box(at, at + 6, half - 3, half - 1, top + 1, 2, '#6f9464', '#557a55', '#557a55');
      }
    });

    // The roof: chimney, water tank, antenna
    const roof = tiers.at(-1);
    const r = roof.half;
    p.box(-r + 2, -r + 9, -r + 2, -r + 9, roof.top, 14, '#3a2d3a', darker(wall, 0.1), darker(wallShade, 0.1));
    p.box(-r + 1, -r + 10, -r + 1, -r + 10, roof.top + 12, 2, '#3a2d3a', '#ecd3ae', '#c4a289');
    for (const { a, b, stack } of chimneysOf(house, roof)) if (stack) {
      p.box(a - 3, a + 3, b - 3, b + 3, roof.top, 27, '#3a2d3a', '#b98a72', '#8d6457');
      for (const up of [14, 21]) { p.left(b + 3, a - 3, roof.top + up, 6, 3, '#f0e2c8'); p.right(a + 3, b - 3, roof.top + up, 6, 3, '#cdb79f'); }
    }
    for (const [a, b] of [[r - 11, r - 4], [r - 4, r - 4], [r - 4, r - 11]]) p.dot(a, b, roof.top, 1, 5, '#4b3a42');
    p.box(r - 12, r - 3, r - 12, r - 3, roof.top + 4, 10, '#c08d66', '#a5724f', '#80543f');
    p.left(r - 3, r - 12, roof.top + 7, 9, 1, '#6d4738');
    p.right(r - 3, r - 12, roof.top + 7, 9, 1, '#5a3a32');
    p.box(r - 10, r - 5, r - 10, r - 5, roof.top + 14, 2, '#d8a67c', '#b98560', '#93644a');
    p.dot(r - 5, -r + 5, roof.top, 1, 26, '#4b4a5c');
    p.dot(r - 5, -r + 5, roof.top + 18, 5, 1, '#4b4a5c');

    shade(x);

    // Things that stand in front of the windows
    const q = penFor(house, house.front.x, mark);
    if (house.parts.garden) drawGarden(q, house, tiers);
    if (house.parts.cafe) drawCafe(q, house);
    if (house.parts.arcade) drawSign(q, false);
    if (house.parts.arcade > 1) drawInvader(q, roof, false);
    drawRare(q, house, roof);

    // Trees and street lamps, back to front
    for (const [a, b, size] of treesFor(house)) {
      q.dot(a, b, 0, 2, 6, '#5f4038');
      q.dot(a, b, 5, 11 + size * 2, 7, '#4f7a58');
      q.dot(a, b, 8 + size, 9 + size * 2, 8, '#6b9862');
      q.dot(a - 1, b + 1, 12 + size, 4, 3, '#8db573');
    }
    for (const [a, b] of lampsFor(house)) {
      q.dot(a, b, 0, 1, 22, '#343648');
      q.dot(a, b, 22, 5, 2, '#343648');
    }

    shade(house.front.x);
  }

  const lampsFor = ({ side }) => (side === 'left' ? [[-8, 31]] : side === 'right' ? [[31, -8]] : [[-6, 31], [31, 16]]);
  // Back to front
  const treesFor = ({ side, parts }) => (side === 'left' ? [[-32, -8, 1], [32, -24, 0], [31, 28, 0]]
    : side === 'right' ? [[-8, -32, 1], [-24, 32, 0], [28, 31, 0]]
    : [[-28, 12, 1], [12, -28, 1], [-26, 29, 0], [29, -24, 0], ...(parts.cafe ? [] : [[29, 4, 0]])]); // the café's tables stand there

  /** Evening and night fall over everything drawn on a layer so far. */
  function shade(x) {
    x.globalCompositeOperation = 'source-atop';
    x.fillStyle = `rgb(${sky.shade.map(Math.round).join(' ')} / ${sky.shadeAmount})`;
    x.fillRect(0, 0, W, H);
    x.globalCompositeOperation = 'source-over';
  }

  /** The arcade sign is always on the wall. It only lights up while gaming. */
  function drawSign(p, on) {
    const word = 'ARCADE';
    const z = LOBBY + 1, h = word.length * 6 + 3;
    if (!on) p.box(-4, -2, HALF, HALF + 7, z, h, '#4a3550', '#33263f', '#2a2036');
    [...word].forEach((letter, n) => GLYPHS[letter].forEach((row, y) => [...row].forEach((bit, x) => {
      if (bit === '1') p.right(-2, HALF + 4 - x, z + h - 3 - n * 6 - y, 1, 1, on ? '#ffe3f1' : '#6d5a74');
    })));
    if (on) {
      p.right(-2, HALF, z + h - 1, 7, 1, '#ff4f9a');
      p.right(-2, HALF, z, 7, 1, '#ff4f9a');
      p.right(-2, HALF + 6, z, 1, h, '#ff4f9a');
      p.right(-2, HALF, z, 1, h, '#ff4f9a');
    }
  }

  /** Plants climb up from the lobby and hang down from the ledges. They leave most windows free. */
  function drawGarden(q, { seed, parts }, tiers) {
    const full = parts.garden > 1;
    const leaf = (...key) => { const n = noise(seed, ...key, 70); return n > (full ? 0.93 : 0.97) ? BLOSSOMS[Math.floor(n * 1000) % 3] : GREENS[Math.floor(n * 97) % 4]; };
    tiers.forEach(({ count, half, z, top }, n) => {
      const walls = [[q.left, 0], [q.right, 1]];
      for (const [draw, wall] of walls) for (let i = 0; i < half * 2; i++) {
        // From above: long and short strands
        const strand = noise(seed, n, wall, i >> 1, 71);
        if (strand > (full ? 0.3 : 0.62)) {
          const long = 1 + Math.floor(noise(seed, n, wall, i, 72) * (full ? 9 : 5));
          for (let y = 0; y < long; y++) draw(half, -half + i, top - 1 - y, 1, 1, leaf(n, wall, i, y));
        }
        // From below: thick at the outer edge of the left wall, thinner towards the middle
        const edge = wall ? half * 2 - i : i, width = full ? 20 : 12;
        if (n > 0 || (wall && !full) || edge > width) continue;
        const tall = count * FLOOR * (full ? 0.9 : 0.6) * (1 - edge / width) * (0.6 + 0.5 * noise(seed, wall, i >> 1, 73));
        for (let y = 0; y < tall; y++) if (noise(seed, wall, i, y, 74) < 0.85 - 0.45 * y / tall) draw(half, -half + i, z + y, 1, 1, leaf(wall, i, y, 75));
      }
      if (full && tiers[n + 1]) for (const [a, b] of [[-half + 12, half - 2], [half - 14, half - 2], [half - 2, half - 14], [half - 2, -half + 12]]) {
        q.dot(a, b, top, 6, 4, GREENS[0]);
        q.dot(a, b, top + 2, 4, 3, GREENS[3]);
      }
    });
  }

  /** Tables outside, and later a moon above the shop windows. */
  function drawCafe(q, { parts }) {
    for (let i = 0; i < 9; i++) {
      const stripe = i % 2 ? '#f0e2c8' : '#b84a48';
      q.box(HALF, HALF + 5, 1 + i * 2, 3 + i * 2, 11, 2, stripe, '#8f3a3c', stripe);
    }
    for (const b of [5, 14]) {
      q.dot(29, b, 0, 1, 11, '#5f4038');
      q.dot(29, b, 3, 5, 1, '#f0e2c8');
      q.dot(29, b, 9, 9, 2, '#e9b44c');
      q.dot(29, b, 11, 5, 1, '#f6d27e');
    }
    if (parts.cafe > 1) drawMoon(q, false);
  }

  function drawMoon(p, on) {
    const z = LOBBY + 2, b = 4;
    if (!on) { p.right(HALF, b, z, 13, 12, '#33263f'); p.right(HALF, b, z + 11, 13, 1, '#4a3550'); }
    MOON.forEach((row, y) => [...row].forEach((bit, x) => { if (bit !== '.') p.right(HALF, b + 10 - x, z + 9 - y, 1, 1, on ? (bit === '*' ? '#fff6d8' : '#ffd36b') : '#7d6f7c'); }));
  }

  /** The big sign on the roof, for people who really like games. */
  function drawInvader(p, { half: r, top }, on, blink = false) {
    // It faces us instead of following the wall, or nobody could tell what it is
    const a = -r + 6, b = r - 4;
    if (!on) for (const at of [-2, 2]) p.dot(a + at / 2, b - at / 2, top, 1, 6, '#4b3a42');
    INVADER.forEach((row, y) => [...row].forEach((bit, x) => {
      if (bit === '#') p.dot(a + (x - 5) / 2, b - (x - 5) / 2, top + 12 - y, 1, 1, on ? (blink ? '#4fe0dc' : '#ff4f9a') : '#8d7594');
    }));
  }

  /** What friends left at the door during the last day. */
  function drawGifts(house) {
    const gifts = visits.filter((v) => v.to === house.id && v.what !== 'knock' && people.delivered(v)).slice(-3);
    const p = penFor(house, street.x);
    gifts.forEach(({ what }, i) => {
      const [a, b] = house.side === 'right' ? [27, [-2, -22, -27][i]] : [21 + i * 5, 27];
      const rows = GIFTS[what], warm = what === 'lantern' && house.mood !== 'off';
      if (warm && sky.night > 0.25) p.ground(a - 4, Math.min(a + 5, 34), b - 4, Math.min(b + 5, 34), 0, 'rgb(255 195 77 / .3)');
      rows.forEach((row, y) => row.forEach((letter, x) => {
        if (letter === '.') return;
        const glows = (warm && letter === 'l') || (what === 'cake' && letter === 'y');
        const color = glows ? GIFT_COLORS[letter] : inThisLight(GIFT_COLORS[letter]);
        street.x.fillStyle = color;
        street.x.fillRect(Math.round(ox + house.da - house.db + a - b - row.length / 2) + x, Math.round(oy + (house.da + house.db + a + b) / 2) - rows.length + y, 1, 1);
      }));
    });
  }

  /** A colour the way it looks at this time of day. */
  const inThisLight = (hex) => css(mix(rgb(hex), sky.shade, sky.shadeAmount * 0.8));
  const events = createEventScene({ noise, inThisLight, reducedMotion });

  function drawPerson(p, person, time) {
    const { a, b, shirt, skin, hair, walking, act, carries } = person;
    const hop = act === 'dance' && Math.floor(time / 260 + person.pace * 9) % 2 ? 1 : 0;
    const c = inThisLight;
    if (walking && Math.floor(time / 150 + person.pace * 9) % 2) { p.dot(a - 1, b, 0, 1, 2, c('#3a3448')); p.dot(a + 1, b, 0, 1, 2, c('#3a3448')); }
    else p.dot(a, b, hop, 2, 2, c('#3a3448'));
    p.dot(a, b, 2 + hop, 3, 3, c(shirt));
    if (hop) { p.dot(a - 1.5, b + 1.5, 4, 1, 2, c(skin)); p.dot(a + 1.5, b - 1.5, 4, 1, 2, c(skin)); }
    p.dot(a, b, 5 + hop, 2, 2, c(skin));
    p.dot(a, b, 7 + hop, 2, 1, c(hair));
    if (carries === 'bag') p.dot(a + 1.5, b - 1.5, 1, 2, 2, c('#7a4e3a'));
    else if (carries === 'crate') { p.dot(a, b, 8 + hop, 7, 6, c('#b98560')); p.dot(a, b, 13 + hop, 7, 1, c('#d8a67c')); p.dot(a, b, 9 + hop, 1, 3, '#ffe08a'); }
    else if (carries) GIFTS[carries].forEach((row, y) => row.forEach((letter, x) => {
      if (letter === '.') return;
      ctx.fillStyle = GIFT_COLORS[letter];
      ctx.fillRect(Math.round(ox + a - b - row.length / 2) + x, Math.round(oy + (a + b) / 2) - 9 - GIFTS[carries].length + y, 1, 1);
    }));
    if (act === 'knock' && Math.floor(time / 300) % 2) { p.dot(a, b, 17, 1, 3, '#fff0b8'); p.dot(a, b, 15, 1, 1, '#fff0b8'); }
  }

  /** While everyone sleeps, a cat keeps an eye on the street. */
  function drawCat(p, house, time) {
    const [a, b] = groundAt(doorsOf(house)[0] + (house.side === 'right' ? -31 : -26), 0.7);
    const fur = inThisLight('#e0a35c'), dark = inThisLight('#b87a40');
    const tail = !reducedMotion && Math.floor(time / 900) % 3 === 0 ? 1 : 0;
    p.dot(a, b, 0, 5, 3, fur);
    p.dot(a - 1.5, b + 1.5, 2, 3, 3, fur);
    p.dot(a - 2.5, b + 2.5, 5, 1, 1, dark);
    p.dot(a - 0.5, b + 0.5, 5, 1, 1, dark);
    p.dot(a + 2, b - 2, 1 + tail, 1, 3, dark);
  }

  /** Puts the whole street together: each building, its lights, then what stands in front. */
  function drawStreet(time) {
    street.x.clearRect(0, 0, W, H);
    for (const house of farToNear()) {
      const p = penFor(house, street.x), powerCut = house === own && events.flickers(time);
      if (house === own) events.behind(p, tiersFor(own.shownFloors).at(-1).top);
      street.x.drawImage(house.body.c, 0, 0);
      drawLights(house, p, time);
      if (house === own) events.rubbish(p);
      street.x.drawImage(house.front.c, 0, 0);
      const roof = tiersFor(house.shownFloors).at(-1), dark = sky.night > 0.25;
      if (!powerCut && house.mood === 'gaming' && house.parts.arcade) drawSign(p, true);
      if (!powerCut && house.mood === 'gaming' && house.parts.arcade > 1) drawInvader(p, roof, true, !reducedMotion && Math.floor(time / 700) % 2 === 1);
      if (!powerCut && house.mood !== 'off' && dark && house.parts.cafe > 1) drawMoon(p, true);
      lightRare(p, house, roof, { time, dark, still: reducedMotion });
      drawGifts(house);
      if (!powerCut && dark) for (const [a, b] of lampsFor(house)) p.dot(a, b, 20, 5, 2, '#fff0b8');
    }
  }

  function drawLights(house, p, time) {
    const { mood, seed, shownFloors } = house;
    const power = house === own ? events.now.battery : null, candles = power?.level > 1;
    const off = mood === 'off' || (power && events.flickers(time)); // a low battery: the lights go out for a moment
    const asleep = mood === 'asleep' || mood === 'off', busy = !off && mood === 'busy', gaming = !off && mood === 'gaming';
    const glass = css(mix(mix([92, 128, 150], sky.top, 0.35), sky.shade, sky.shadeAmount * 0.9));
    const glassDark = css(mix(mix([70, 98, 124], sky.top, 0.35), sky.shade, sky.shadeAmount * 0.9));
    const lit = off ? 0 : asleep ? 0.02 : clamp(house.memory / 100, 0.08, 0.95) * (candles ? 0.35 : power ? 0.75 : 1);
    const period = reducedMotion ? Infinity : busy ? 1600 : gaming ? 1000 : 14_000;
    const warm = busy ? ['#fff0b8', '#ffdc7c', '#ffc34d'] : ['#ffd98a', '#f7bd62', '#e39a4e'];
    const screens = ['#6fe3e1', '#ff7ab0', '#a993ff'];

    tiersFor(shownFloors).forEach(({ count, half, z }, n) => {
      const perWall = Math.floor((half * 2 - 4) / 8);
      const margin = Math.floor((half * 2 - perWall * 8 + 4) / 2);
      for (let f = 0; f < count; f++) for (let wall = 0; wall < 2; wall++) for (let i = 0; i < perWall; i++) {
        const id = noise(seed, n, f, wall, i, 50);
        const turn = period === Infinity ? 0 : Math.floor(time / period + id);
        const isLit = noise(seed, n, f, wall, i, turn) < lit;
        const pick = noise(seed, n, f, wall, i, turn, 9);
        const color = !isLit ? (wall ? glassDark : glass)
          : gaming && pick < 0.45 ? screens[Math.floor(pick / 0.15)]
          : warm[Math.floor(pick * 3)];
        const at = -half + margin + i * 8, up = z + f * FLOOR + 2;
        const draw = wall ? p.right : p.left;
        draw(half, at, up, 4, 5, color);
        if (asleep) draw(half, at, up + 3, 4, 2, wall ? '#57485a' : '#6c5a68');
        else if (!isLit) draw(half, at, up + 3, 1, 2, 'rgb(255 255 255 / .22)');
        if (candles && !isLit && !asleep && noise(seed, n, f, wall, i, 51) < 0.4) { draw(half, at + 1, up, 1, 2, '#f6ead8'); draw(half, at + 1, up + 2, 1, 1, '#ffb13c'); }
      }
    });

    // Shop windows and street lamps
    if (!asleep && !off) {
      for (const [at, w] of [[-19, 7], [-11, 6], [-4, 9]]) p.left(HALF, at, 2, w, 7, '#f9cf7d');
      p.right(HALF, -11, 0, 5, 9, '#f2b765');
      p.right(HALF, -17, 0, 5, 9, '#f2b765');
    }
    // The café stays open all night, even while you sleep
    if (house.parts.cafe && !off && sky.night > 0.25) {
      for (const at of [2, 11]) p.right(HALF, at, 3, 7, 7, '#ffd98a');
      p.ground(HALF, 34, 0, 20, 0, 'rgb(255 211 107 / .22)');
    }
    if (sky.night > 0.25 && !(power && off)) for (const [a, b] of lampsFor(house)) {
      p.ground(Math.min(a - 5, 26), Math.min(a + 5, 34), Math.min(b - 5, 26), Math.min(b + 5, 34), 0, 'rgb(255 211 107 / .28)');
    }
    // Light spilling onto the pavement
    if (busy || gaming) {
      const spill = gaming ? 'rgb(255 79 154 / .2)' : 'rgb(255 211 107 / .22)';
      p.ground(-HALF, HALF + 6, HALF, HALF + 6, 0, spill);
      p.ground(HALF, HALF + 6, -HALF, HALF, 0, gaming ? 'rgb(79 224 220 / .2)' : spill);
    }

    if (gaming) {
      tiersFor(shownFloors).forEach(({ half, top }, n) => {
        const step = reducedMotion ? 0 : Math.floor(time / 500);
        for (let i = 0; i < half * 2 + 2; i++) {
          const pink = (Math.floor(i / 6) + step + n) % 2 === 0;
          p.left(half + 1, -half - 1 + i, top, 1, 1, pink ? '#ff4f9a' : '#4fe0dc');
          p.right(half + 1, -half - 1 + i, top, 1, 1, pink ? '#4fe0dc' : '#ff4f9a');
        }
      });
    }
    const roof = tiersFor(shownFloors).at(-1);
    if (!off && !(house === own && events.now.offline) && (reducedMotion || Math.floor(time / 1200 + seed % 7 / 7) % 2)) p.dot(roof.half - 5, -roof.half + 5, roof.top + 26, 2, 2, '#ff5a4a');
    if (busy) {
      p.ground(-roof.half + 3, -roof.half + 8, -roof.half + 3, -roof.half + 8, roof.top + 14, '#ff8a3c');
      for (const { a, b, z, stack } of chimneysOf(house, roof)) if (stack) p.ground(a - 2, a + 2, b - 2, b + 2, z, '#ff8a3c');
    }
  }

  /** How far back each road goes, seen from the corner. */
  const roadEnds = () => [EDGE_BACK - PLOT * Math.ceil(neighbours.length / 2), EDGE_BACK - PLOT * Math.floor(neighbours.length / 2)];
  function carTrip(car) {
    const [leftEnd, rightEnd] = roadEnds();
    const lane = car.outer ? 46 : 38;
    return { lane, leftEnd, rightEnd, firstLength: lane - leftEnd + 8, total: 2 * lane - leftEnd - rightEnd + 16 };
  }

  function drawCar(p, car, time) {
    const { lane, leftEnd, rightEnd, firstLength, total } = carTrip(car);
    const along = car.outer ? total - car.at : car.at;
    // Cars come in on one road, turn at the corner and leave on the other
    const first = along < firstLength;
    const end = first ? leftEnd : rightEnd;
    const d = first ? leftEnd - 8 + along : lane - (along - firstLength);
    const front = first !== car.outer;
    const paint = car.paint;
    const night = sky.shadeAmount * 0.8;
    const c = (hex) => css(mix(rgb(hex), sky.shade, night));
    const put = (from, to, z, h, inset, colors) => {
      const s = Math.max(end, Math.round(d + from)), e = Math.max(end, Math.round(d + to));
      if (first) p.box(s, e, lane - 3 + inset, lane + 3 - inset, z, h, ...colors);
      else p.box(lane - 3 + inset, lane + 3 - inset, s, e, z, h, ...colors);
    };
    if (car.kind) return VEHICLES[car.kind](put, c, reducedMotion ? 0 : time);
    put(-6, 6, 0, 1, 0, [c('#2c2b38'), c('#2c2b38'), c('#24232f')]);
    put(-6, 6, 1, 3, 0, [c(paint[0]), c(paint[1]), c(paint[2])]);
    put(-3, 3, 4, 3, 1, [c(paint[0]), c('#a9cdd3'), c('#7fa6b3')]);
    if (d > end + 7) {
      // Only the end facing us can be seen: headlights when coming, red when leaving
      const color = front ? '#fff0b8' : '#ff5a4a';
      const nose = Math.round(d + 6);
      if (first) { p.right(nose, lane - 3, 2, 1, 1, color); p.right(nose, lane + 2, 2, 1, 1, color); }
      else { p.left(nose, lane - 3, 2, 1, 1, color); p.left(nose, lane + 2, 2, 1, 1, color); }
    }
  }

  /** The fire engine or the lorry drives in, waits, and drives off again. */
  function driveIn(dt) {
    if (tour && Date.now() - toured > 60_000) tour = null; // the road never got free, or nobody was looking
    const want = events.now.heat ? 'engine' : events.now.delivery ? 'lorry' : tour ? 'van' : null;
    if (parked?.kind === 'van' && parked.there && tour && (tour.t += dt) > TOUR_SECONDS) tour = null;
    if (!parked) {
      if (!want || cars.some((car) => !car.outer)) return;
      parked = { kind: want, at: 0, outer: false, leaving: false };
    }
    const { leftEnd, total } = carTrip(parked), stop = PARK_AT - leftEnd + 8;
    if (parked.kind !== want) parked.leaving = true;
    if (parked.leaving) parked.at += dt * 30; else parked.at = reducedMotion ? stop : Math.min(stop, parked.at + dt * 34);
    parked.there = !parked.leaving && parked.at === stop;
    if (parked.at > total || (parked.leaving && reducedMotion)) parked = null;
  }

  function animate(dt, time) {
    const windy = 5 + 3 * Math.sin(time / 5000);
    for (const house of [own, ...neighbours]) {
      house.smokeDue += dt * (house.cpu < 4 || reducedMotion ? 0 : house.cpu / 100 * 20 + 0.8);
      while (house.smokeDue > 1) {
        house.smokeDue--;
        house.smoke.push({ x: (Math.random() - 0.5) * 4, y: 0, age: 0, life: 3 + Math.random() * 2 + house.cpu / 40, size: 2 + Math.random() * 2, tone: Math.random(), from: Math.random() });
      }
      if (house === own && events.now.heat && !reducedMotion && Math.random() < dt * (events.now.heat.level > 1 ? 14 : 2)) {
        const burning = events.now.heat.level > 1;
        house.smoke.push({ x: (Math.random() - 0.5) * 14, y: 0, age: 0, life: burning ? 3.5 : 2, size: burning ? 3 : 2, tone: burning ? 2.2 : 0, fire: true });
      }
      for (const s of house.smoke) { s.age += dt; s.y += dt * (13 - s.age); s.x += dt * windy * (0.4 + s.age * 0.35); }
      house.smoke = house.smoke.filter((s) => s.age < s.life);

      house.sleepDue -= dt;
      if (house.mood === 'asleep' && house.sleepDue <= 0) { house.sleepers.push({ age: reducedMotion ? 1 : 0 }); house.sleepDue = 1.7; }
      for (const z of house.sleepers) z.age += dt;
      house.sleepers = house.sleepers.filter((z) => z.age < 4.5);
    }

    people.step(dt);
    events.step(dt);
    driveIn(dt);

    // Under 3 KB/s the street is empty. Every tenfold increase brings more cars.
    const traffic = clamp(Math.log10(Math.max(1, network) / 3000) / 3.3, 0, 1);
    carDue -= dt;
    if (network > 3000 && carDue <= 0 && !reducedMotion && !events.now.offline) {
      const paints = [['#e9c46a', '#d6a94c', '#ad8038'], ['#5fa8a0', '#468d87', '#356d6c'], ['#d9705a', '#c15a49', '#96423d'], ['#e8dcc8', '#cfc0ad', '#a4968c']];
      cars.push({ at: 0, outer: carCount % 2 === 1 || Boolean(parked || tour || events.now.heat || events.now.delivery), paint: paints[Math.floor(Math.random() * paints.length)] });
      carCount++;
      carDue = (6 - 5.4 * traffic) * (0.8 + Math.random() * 0.4);
    }
    for (const car of cars) car.at += dt * 27;
    cars = cars.filter((car) => car.at < carTrip(car).total);
  }

  /** The van comes to the door, for a trip that starts or ends right now. */
  function playTour(moment, who, find) {
    if (moment === toured) return;
    toured = moment;
    const { heat, delivery, offline } = events.now;
    if (Date.now() - moment > 20_000 || reducedMotion || heat || delivery || offline) return;
    tour = { home: find !== undefined, find, who: travellers(who), t: 0 };
  }
  const travellers = (who) => who.map((i) => ({ i, ...lookOf(noise, own.crew, i) }));

  /** They walk from the front door to the van, or back. */
  function drawTour(p, time) {
    tour.who.forEach((person, n) => {
      const path = [[14, 22], [14, 32], [-1 - n * 6, 32]], late = 0.4 + n * 0.9;
      let way = (tour.home ? TOUR_SECONDS - 0.8 - (1 - n) * 0.9 - tour.t : tour.t - late) * 11;
      if (tour.home && tour.t < 0.4 + n * 0.9) return;
      if (way < 0) return; // still inside, or inside again
      for (let i = 0; i < 2; i++) {
        const [from, to] = [path[i], path[i + 1]], long = Math.abs(to[0] - from[0]) + Math.abs(to[1] - from[1]);
        if (way > long) { way -= long; if (i === 1 && tour.home) drawPerson(p, { ...person, a: to[0], b: to[1], pace: 1 + n * 0.1, carries: n === 0 && tour.find ? 'crate' : 'bag' }, time); continue; }
        drawPerson(p, { ...person, a: from[0] + (to[0] - from[0]) * way / long, b: from[1] + (to[1] - from[1]) * way / long, walking: true, pace: 1 + n * 0.1, carries: tour.home && n === 0 && tour.find ? 'crate' : 'bag' }, time);
        return;
      }
    });
  }

  function frame(time) {
    // 20 pictures a second is plenty for pixel art and keeps the PC quiet
    setTimeout(() => requestAnimationFrame(frame), reducedMotion ? 1000 : 46);
    const dt = Math.min(0.2, (time - last) / 1000);
    last = time;

    if (dip) {
      dip.t += dt / 0.16;
      if (dip.t >= 1 && !dip.done) { dip.done = true; arrive(dip.to); }
      if (dip.t >= 2) dip = null;
    }
    if (visiting !== undefined && !host() && !onRoad()) arrive(undefined); // they moved out while you were there, or the trip is over

    // Resize events can arrive before the final size is known, so compare here instead
    if (laidOutFor !== situation()) layout();
    if (host()) return drawInside(time, dt);
    if (onRoad()) return drawRoad(time, dt);
    const growing = [own, ...neighbours].filter((h) => h.shownFloors !== h.floors);
    if (growing.length && (reducedMotion || time - lastGrow > 70)) {
      for (const h of growing) h.shownFloors = reducedMotion ? h.floors : h.shownFloors + Math.sign(h.floors - h.shownFloors);
      lastGrow = time;
      if (growing.every((h) => h.shownFloors === h.floors)) layout(); else { drawHouses(); lastStreet = 0; }
    }
    if (dirty || time - lastBack > 60_000) { drawBackdrop(); drawHouses(); dirty = false; lastBack = time; lastStreet = 0; }
    if (!lastStreet || time - lastStreet > 200) { drawStreet(time); lastStreet = time; }

    animate(dt, time);
    if (backdrop) ctx.drawImage(back.c, 0, 0); else ctx.clearRect(0, 0, W, H);
    ctx.drawImage(street.c, 0, 0);

    const p = pen(ctx, ox, oy);
    for (const house of farToNear()) if (house.mood === 'asleep') drawCat(p, house, time);
    events.onTheWall(p, time);
    for (const person of people.outside()) drawPerson(p, person, time);
    if (parked?.there && parked.kind === 'van') { if (tour) drawTour(p, time); } else if (parked?.there) {
      const [a, b, shirt, hair] = parked.kind === 'engine' ? [1, 30, '#e9c46a', '#e9c46a'] : [12, 31, '#ff8a3c', '#f6ead8'];
      drawPerson(p, { a, b, shirt, hair, skin: '#d9a57c', pace: 1 }, time);
      if (parked.kind === 'engine') events.water(p, time);
    }
    events.barriers(p, time);
    // On each road the outer lane is nearer to us, so it is drawn last
    for (const outer of [false, true]) {
      if (!outer && parked) drawCar(p, parked, time);
      for (const car of cars) if (car.outer === outer) drawCar(p, car, time);
    }
    events.above(p, time, tiersFor(own.shownFloors).at(-1).top, parked?.kind === 'lorry' && parked.there);
    for (const house of farToNear()) drawAir(house);
    drawDip();
    if (!backdrop) {
      screen.clearRect(0, 0, canvas.width, canvas.height);
      screen.imageSmoothingEnabled = false;
      screen.drawImage(small.c, 0, 0, canvas.width, canvas.height);
    }
  }

  function arrive(to) {
    visiting = to;
    if (host()) inside.set(host(), true);
    layout();
  }

  function drawInside(time, dt) {
    if (dirty || time - lastBack > 60_000) { drawBackdrop(); dirty = false; lastBack = time; }
    animate(dt, time);
    ctx.drawImage(back.c, 0, 0);
    inside.draw(ctx, ox, oy, W, H, sky, time, dip ? 0 : dt);
    const { x, y } = inside.chimney();
    for (const s of host().smoke) if (!s.fire) drawSmoke(s, host(), ox + x, oy - y);
    drawDip();
  }

  function drawRoad(time, dt) {
    if (dirty || time - lastBack > 60_000) { drawBackdrop(); dirty = false; lastBack = time; }
    ctx.drawImage(back.c, 0, 0);
    road.draw(ctx, ox, oy, W, H, sky, time, dt, { ...stageOf(trip), to: trip.to }, travellers(trip.who));
    drawDip();
  }

  function drawDip() {
    if (!dip) return;
    ctx.fillStyle = `rgb(15 20 46 / ${1 - Math.abs(1 - dip.t)})`;
    ctx.fillRect(0, 0, W, H);
  }

  /** Smoke, and the little z's of a sleeping PC. */
  function drawAir(house) {
    const roof = tiersFor(house.shownFloors).at(-1);
    const chimneys = chimneysOf(house, roof);
    const x0 = ox + house.da - house.db, y0 = oy + (house.da + house.db) / 2;
    for (const s of house.smoke) {
      const { a, b, z } = s.fire ? { a: 12, b: HALF, z: 44 } : chimneys[Math.floor(s.from * chimneys.length)];
      drawSmoke(s, house, x0 + a - b, y0 + (a + b) / 2 - z);
    }
    for (const z of house.sleepers) {
      ctx.fillStyle = `rgb(246 234 216 / ${clamp(Math.min(z.age * 2, 4.5 - z.age), 0, 1)})`;
      const big = z.age > 2 ? 2 : 1;
      const zx = Math.round(x0 + 12 + z.age * 5 + Math.sin(z.age * 2) * 2), zy = Math.round(y0 - roof.top - 24 - z.age * 8);
      GLYPHS.Z.forEach((row, y) => [...row].forEach((bit, x) => { if (bit === '1') ctx.fillRect(zx + x * big, zy + y * big, big, big); }));
    }
  }

  function drawSmoke(s, house, x, y) {
    const size = Math.round(s.size + s.age * 1.5);
    const fade = (1 - s.age / s.life) * (house.mood === 'busy' ? 0.62 : 0.45);
    const tone = mix(mix([232, 222, 218], [120, 108, 122], s.tone), sky.shade, sky.night * 0.28).map((v) => Math.max(38, v));
    ctx.fillStyle = `rgb(${tone.map(Math.round).join(' ')} / ${fade})`;
    ctx.fillRect(Math.round(x + s.x - size / 2), Math.round(y - s.y - size), size, size);
  }

  /** Friends only send a mood, so how much light and smoke that means is made up here. */
  const GUESS = { calm: [8, 45], busy: [85, 85], gaming: [50, 70], asleep: [0, 30], off: [0, 0] };

  /** Everyone works this out from the same number, so a building looks the same on every screen. */
  const seedFrom = (id) => (id ? parseInt(id.slice(0, 7), 16) + 1 : 0);

  function setNeighbours(list) {
    neighbours = list.map((n, i) => {
      let house = neighbours.find((h) => h.id === n.id);
      if (!house) {
        house = createHouse(n.id, seedFrom(n.id), null);
        house.floors = house.shownFloors = n.floors;
      }
      const [cpu, memory] = GUESS[n.mood];
      if (n.color !== null) house.look = LOOKS[n.color];
      return Object.assign(house, { name: n.name, mood: n.mood, floors: n.floors, parts: n.parts, cpu, memory, rare: n.rare ?? NO_RARE, rooms: cleanRooms(n.rooms), finds: cleanFinds(n.finds), room: n.mood === 'gaming' && n.rooms?.arcade ? 'arcade' : null }, placeFor(i));
    });
    // Someone with an older version doesn't say which colour they have, so give them a free one
    const free = new Set(LOOKS.filter((look) => ![own, ...neighbours].some((h) => h.look === look)));
    for (const house of neighbours) if (!house.look) {
      const wish = LOOKS[house.seed % LOOKS.length];
      house.look = free.has(wish) ? wish : [...free][0] ?? wish;
      free.delete(house.look);
    }
  }

  layout();
  requestAnimationFrame(frame);

  return {
    set({ me, color, mood, floors, parts = NO_PARTS, cpu, memory, rooms, room = null, music = false, finds, rare = NO_RARE, trips = null, network: traffic, neighbours: list = [], visits: visited = [], events: happening = [] }) {
      const before = extent();
      const looks = () => JSON.stringify([own.mood, Object.values(events.now).map((e) => [e.kind, e.level]), neighbours.map((h) => [h.id, h.mood])]);
      const built = () => JSON.stringify([own, ...neighbours].map((h) => [h.parts, h.look, h.seed, h.rare]));
      const looked = looks(), was = built();
      trip = trips?.trip ?? null;
      Object.assign(own, { mood, floors, parts, rare, cpu, memory, rooms: cleanRooms(rooms), room, music, finds: cleanFinds(finds), crew: trips?.crew ?? 0, away: trip?.who ?? [], look: LOOKS[color] ?? LOOKS[0], seed: seedFrom(me) });
      network = traffic;
      events.set(happening);
      if (trip) playTour(trip.left, trip.who); else if (trips?.home) playTour(trips.home.at, trips.home.who, trips.home.find);
      setNeighbours(list);
      visits = visited;
      if (host()) inside.set(host());
      people.update([own, ...neighbours], visits);
      if (looks() !== looked) lastStreet = 0;
      if (built() !== was) dirty = true;
      // Make room before growing, so no roof ever leaves the screen
      const after = extent();
      if (after.height > before.height || (backdrop && after.height < before.height - 1) || after.left !== before.left || after.right !== before.right) layout();
    },
    /** Whose building is at this point of the page? Null means only air. */
    at(x, y) {
      const box = canvas.getBoundingClientRect();
      const px = Math.floor((x - box.left) / box.width * W), py = Math.floor((y - box.top) / box.height * H);
      if (!(px >= 0 && py >= 0 && px < W && py < H)) return null;
      if (host()) {
        const spot = inside.at(px - ox, oy - py);
        return spot && { ...spot, own: host() === own, crew: host().crew, x: box.left + (ox + spot.x) / W * box.width, y: box.top + (oy - spot.y) / H * box.height };
      }
      if (onRoad()) {
        const there = stageOf(trip).part === 'there';
        return road.at(px - ox, oy - py, there) ? { trip, crew: own.crew, x: box.left + (ox + (there ? 34 : 0)) / W * box.width, y: box.top + (oy - 40) / H * box.height } : null;
      }
      const spot = events.places(parked && !parked.leaving && parked.at > 0 ? parked.at + carTrip(parked).leftEnd - 8 : null).findLast(([, left, right, top, bottom, along]) => {
        const dx = px - ox, dy = py - oy - (along === undefined ? 0 : dx / 2 + along);
        return dx >= left && dx <= right && dy >= top && dy <= bottom;
      });
      if (spot) return { ...signFor(own), event: events.now[spot[0]] };
      const owner = owners[py * W + px];
      if (!owner) return null;
      const house = owner === 1 ? own : neighbours[owner - 2];
      if (house === own && events.now.battery) return { ...signFor(own), event: events.now.battery };
      return house ? signFor(house) : null;
    },
    /** Opens the wall of your own building (null) or a neighbour's (their id). 'road' follows the trip. Without anything you go back outside. */
    enter(to) {
      if ((dip && !dip.done ? dip.to : visiting) === to) return;
      if (reducedMotion) arrive(to); else dip = { to, t: 0 };
    },
    /** Is the van at the door right now? */
    touring: () => tour !== null || parked?.kind === 'van',
    /** Where a sign about your own building can hang. */
    home: () => signFor(own),
  };

  function signFor(house) {
    const box = canvas.getBoundingClientRect();
    const roof = tiersFor(house.shownFloors).at(-1);
    return {
      own: house === own, id: house.id, name: house.name, mood: house.mood, floors: house.floors,
      // Where a label can hang: just above the roof
      x: box.left + (ox + house.da - house.db) / W * box.width,
      y: box.top + (oy + (house.da + house.db) / 2 - roof.top - 30 - aboveRoof(house)) / H * box.height,
    };
  }
}
