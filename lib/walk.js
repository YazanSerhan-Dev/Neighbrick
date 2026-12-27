// Walking around, inside and on the street: what is in the way, what you can stand on, and what you can see. No pictures here.
import { BENCHES, PATH, fromRoad, groundAt, inDoorway, keepIn, outsideSolids } from './block.js';
import { ARCADE, CLOSED_DOOR, CLOSED_FRONT, DOOR, FRONT_DOOR, HOME, HOME_THINGS, HOUSE_WALLS, MOST_ROOMS, ROOM, ROOM_SEATS, ROOM_THINGS, ROOM_WALLS, SEATS, WALL, fromPart, intoRoom, roomSpot } from './house.js';

export const BODY = 0.23, HEIGHT = 1.72, STEP = 0.13;   // how wide and high somebody is, and what they step over without jumping
export const SPEED = { walk: 2.3, run: 4.4 };
const GRAVITY = 11, JUMP = 3.75, LONGEST = 1 / 30;

const moved = (at, thing) => ({ ...thing, ...fromPart(at, thing.x, thing.z, thing.yaw ?? 0) });
/** For everything that is a box, how it is turned. */
export const ready = (t) => (t.r ? t : { ...t, c: Math.cos(t.yaw ?? 0), s: Math.sin(t.yaw ?? 0) });
/** Everything that is in the way. `open(i)` says whether the door of room number i is open, or the one of the living room, "front". `lives(i)` says whether there is a building at all. */
export function solidsOf(open = () => false, lives = () => true) {
  const list = [...HOUSE_WALLS, ...HOME_THINGS, ...outsideSolids(lives)]; if (!open('front')) list.push({ ...CLOSED_FRONT, door: 'front' });
  for (let i = 0; i < MOST_ROOMS; i++) { if (!lives(i)) continue; const at = roomSpot(i); for (const t of [...ROOM_WALLS, ...ROOM_THINGS]) list.push(moved(at, t)); if (!open(i)) list.push(moved(at, { ...CLOSED_DOOR, door: i })); }
  return list.map(ready);
}
/** Every seat, inside and outside, and the place at the arcade machine. */
export const seatsOf = () => [...SEATS, { id: 'arcade', kind: 'arcade', y: 0.9, ...fromPart(ARCADE, 0, 0.68, Math.PI), out: -0.35 }, ...Array.from({ length: MOST_ROOMS }, (_, i) => ROOM_SEATS.map((s) => ({ ...s, id: `${s.id}${i}`, ...fromPart(roomSpot(i), s.x, s.z, s.yaw), room: i }))).flat(), ...BENCHES.flatMap((b, i) => [-0.36, 0.36].map((x, k) => ({ id: `out${i}${k}`, kind: 'bench', y: 0.55, ...fromPart(b, x, 0), out: 0.52, room: 'street' })))];

/** Where a place is: the number of a room, or "home", or "street". */
export function whereIs(x, z) {
  if (z > -0.1 && z < HOME.d + WALL / 2 && Math.abs(x) <= HOME.w / 2 + 0.05) return 'home';
  for (let i = 0; i < MOST_ROOMS; i++) { const p = intoRoom(i, x, z); if (Math.abs(p.x) <= ROOM.w / 2 + 0.05 && p.z >= -0.05 && p.z <= ROOM.d + WALL / 2) return i; }
  return 'street';
}
const ceiling = (x, z) => { const at = whereIs(x, z); return at === 'home' ? HOME.h : at === 'street' ? Infinity : ROOM.h; };
/** The middle of a door, and which way you look when you come in. */
export const doorSpot = (i) => (i === 'front' ? { x: FRONT_DOOR.x, z: -WALL / 2, yaw: 0 } : fromPart(roomSpot(i), DOOR.x, ROOM.d + WALL / 2, Math.PI));

/** How far a point is inside of something, and the shortest way out: [x, z, how far]. Null when it is outside. */
export function out(t, x, z, wide) {
  const dx = x - t.x, dz = z - t.z;
  if (t.r) { const d = Math.hypot(dx, dz), far = t.r + wide - d; return far <= 0 ? null : d > 1e-6 ? [dx / d, dz / d, far] : [1, 0, far]; }
  const u = dx * t.c - dz * t.s, v = dx * t.s + dz * t.c, nu = Math.max(-t.a, Math.min(t.a, u)), nv = Math.max(-t.b, Math.min(t.b, v)), eu = u - nu, ev = v - nv, d = Math.hypot(eu, ev);
  let a, b, far; if (d > 1e-6) { far = wide - d; if (far <= 0) return null; a = eu / d; b = ev / d; } else { const pu = t.a - Math.abs(u), pv = t.b - Math.abs(v); if (pu < pv) { a = u < 0 ? -1 : 1; b = 0; far = pu + wide; } else { a = 0; b = v < 0 ? -1 : 1; far = pv + wide; } }
  return [a * t.c + b * t.s, b * t.c - a * t.s, far];
}
/** How high something is at a place. Only ramps are not the same everywhere. */
export function heightOn(t, x, z) { if (!t.ramp) return t.high; const k = Math.max(0, Math.min(1, (((x - t.x) * t.s + (z - t.z) * t.c) / t.b + 1) / 2)); return t.high * (t.bend ? k ** 1.9 : k); }
const UPHILL = STEP + 0.12; // on a ramp the next step is always a little higher
const under = (t, x, z, y) => heightOn(t, x, z) <= y + (t.ramp ? UPHILL : STEP) + 1e-6;
/** The highest thing under somebody's feet, that isn't higher than they can step. */
export function floorAt(solids, x, z, y, wide = BODY * 0.6) { let best = whereIs(x, z) === 'street' ? groundAt(x, z) : 0; for (const t of solids) if (t.low <= y + 1 && t.high > best && under(t, x, z, y) && out(t, x, z, wide)) best = Math.max(best, heightOn(t, x, z)); return best; }

/** Nobody can ever get out of the street. If it happens anyway, they start again in the living room. */
export const isLost = ({ x, y, z }) => !(y > -1 && y < 60 && (whereIs(x, z) !== 'street' || fromRoad(x, z) < PATH.out + 0.1 || inDoorway(x, z)));

/**
 * Moves somebody a little. `me` has x, y, z and the speeds vx, vy, vz. `want` is where they want to go: x and z
 * up to 1, `run` and `jump`. Being slapped only changes the speeds, so this also lets people stumble.
 */
export function walk(me, want, time, solids) {
  for (let left = Math.min(time, 0.25); left > 1e-5;) {
    const dt = Math.min(left, LONGEST); left -= dt; let { x: wx = 0, z: wz = 0 } = want; const l = Math.hypot(wx, wz); if (l > 1) { wx /= l; wz /= l; }
    const fast = want.run ? SPEED.run : SPEED.walk, grip = 1 - Math.exp(-dt * (me.dizzy > 0 ? 2.2 : me.ground ? 13 : 3.2)); me.vx += (wx * fast - me.vx) * grip; me.vz += (wz * fast - me.vz) * grip; me.dizzy = Math.max(0, (me.dizzy ?? 0) - dt);
    if (want.jump && me.ground && !(me.dizzy > 0)) { me.vy = JUMP; me.ground = false; }
    me.vy -= GRAVITY * dt; me.x += me.vx * dt; me.z += me.vz * dt;
    for (let round = 0; round < 3; round++) for (const t of solids) { if (t.high <= me.y + STEP || t.low >= me.y + HEIGHT || (t.ramp && under(t, me.x, me.z, me.y))) continue; const o = out(t, me.x, me.z, BODY); if (!o) continue; me.x += o[0] * o[2]; me.z += o[1] * o[2]; const into = me.vx * o[0] + me.vz * o[1]; if (into < 0) { me.vx -= o[0] * into; me.vz -= o[1] * into; } }
    const ground = floorAt(solids, me.x, me.z, me.y); me.y += me.vy * dt; const down = me.ground && me.y > ground && me.y - ground < 0.16 && me.vy <= 0; // small steps down don't make you fly
    if (me.y <= ground || down) { me.y = me.y < ground - 0.02 && me.ground ? Math.min(ground, me.y + dt * 3.2 + 0.02) : ground; me.vy = 0; me.ground = true; } else me.ground = false;
    if (whereIs(me.x, me.z) === 'street') keepIn(me, BODY); const top = ceiling(me.x, me.z); if (me.y + HEIGHT > top) { me.y = top - HEIGHT; me.vy = Math.min(0, me.vy); }
  }
  if (isLost(me)) Object.assign(me, { x: -0.6, y: 0, z: 5.2, vx: 0, vy: 0, vz: 0 }); return me;
}

/** How far you can look from a point before something is in the way. `d` has the length 1. */
export function lookFar(solids, [x, y, z], [dx, dy, dz], most, wide = 0) {
  let best = most;
  for (const t of solids) {
    let near = 0, far = best; const slab = (p, d, lo, hi) => { if (Math.abs(d) < 1e-9) return p >= lo && p <= hi; let a = (lo - p) / d, b = (hi - p) / d; if (a > b) [a, b] = [b, a]; near = Math.max(near, a); far = Math.min(far, b); return near <= far; };
    if (!slab(y, dy, t.low - wide, (t.ramp ? t.high * 0.5 : t.high) + wide)) continue;
    if (t.r) { const ox = x - t.x, oz = z - t.z, r = t.r + wide, a = dx * dx + dz * dz, b = ox * dx + oz * dz, c = ox * ox + oz * oz - r * r; if (a < 1e-9) { if (c > 0) continue; } else { const q = b * b - a * c; if (q < 0) continue; const s = Math.sqrt(q); near = Math.max(near, (-b - s) / a); far = Math.min(far, (-b + s) / a); if (near > far) continue; } }
    else { const ox = x - t.x, oz = z - t.z; if (!slab(ox * t.c - oz * t.s, dx * t.c - dz * t.s, -t.a - wide, t.a + wide) || !slab(ox * t.s + oz * t.c, dx * t.s + dz * t.c, -t.b - wide, t.b + wide)) continue; }
    if (near < best) best = near;
  }
  const top = ceiling(x, z), ground = whereIs(x, z) === 'street' ? groundAt(x, z) : 0; if (dy > 1e-6) best = Math.min(best, Math.max(0, (top - wide - y) / dy)); else if (dy < -1e-6) best = Math.min(best, Math.max(0, (ground + wide - y) / dy)); return Math.max(0, best);
}

/** A thing that flies and falls: `p` where, `v` how fast. Gives back true when it hit something hard. */
export function fly(thing, time, solids, { size = 0.1, bounce = 0.35, heavy = 1 } = {}) {
  let hit = false; for (let left = Math.min(time, 0.25); left > 1e-5;) {
    const dt = Math.min(left, 1 / 90); left -= dt; const { p, v } = thing; if (thing.still) return hit; v[1] -= 9 * heavy * dt; for (let k = 0; k < 3; k++) p[k] += v[k] * dt;
    for (const t of solids) { if (p[1] - size > t.high || p[1] + size < t.low) continue; const o = out(t, p[0], p[2], size), high = heightOn(t, p[0], p[2]); if (!o || p[1] - size > high) continue; const over = high + size - p[1]; if (v[1] < 0 && over < Math.max(0.09, -v[1] * dt * 2) && over < o[2] + 0.1) { p[1] = high + size; hit ||= -v[1] > 1; v[1] *= -bounce; v[0] *= 0.55; v[2] *= 0.55; continue; } p[0] += o[0] * o[2]; p[2] += o[1] * o[2]; const into = v[0] * o[0] + v[2] * o[1]; if (into < 0) { hit ||= into < -1; v[0] -= o[0] * into * (1 + bounce); v[2] -= o[1] * into * (1 + bounce); } }
    const ground = whereIs(p[0], p[2]) === 'street' ? groundAt(p[0], p[2]) : 0; if (p[1] < ground + size) { p[1] = ground + size; hit ||= v[1] < -1; v[1] *= -bounce; v[0] *= 0.6; v[2] *= 0.6; } const top = ceiling(p[0], p[2]); if (p[1] > top - size) { p[1] = top - size; v[1] = -Math.abs(v[1]) * bounce; }
    if (Math.hypot(...v) < 0.22 && (p[1] <= ground + size + 0.02 || solids.some((t) => Math.abs(p[1] - heightOn(t, p[0], p[2]) - size) < 0.02 && out(t, p[0], p[2], size)))) { thing.still = true; v.fill(0); }
    if (whereIs(p[0], p[2]) === 'street' && !(fromRoad(p[0], p[2]) < PATH.out + 0.6)) { p[0] = -0.6; p[1] = 1; p[2] = 5; v.fill(0); } // over the wall: somebody brings it back
  } return hit;
}
