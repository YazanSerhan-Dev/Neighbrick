// Cars, bikes and skateboards: how they drive, and where people sit on them. No pictures here either.
import { fromRoad, keepIn } from './block.js';
import { CLOSED_DOOR, CLOSED_FRONT, MOST_ROOMS, fromPart, roomSpot } from './house.js';
import { floorAt, heightOn, out, ready, whereIs } from './walk.js';

/**
 * Every kind of ride. `top` is how fast it gets in metres a second, `go` and `stop` how quickly it gets there and
 * back, `base` the distance between the wheels, `turn` how far they turn. `body` are circles from front to back,
 * and `box` is half of its size. `seats`: where the hips are, and the first one drives.
 */
export const KINDS = {
  car: { top: 13.5, back: 4.5, go: 6.2, stop: 15, roll: 1.1, base: 2.3, turn: 0.62, grip: 5.5, body: [[1.05, 0.72], [0, 0.72], [-1.05, 0.72]], box: [0.78, 1.78], high: 0.95,
    seats: [{ x: 0.35, y: 0.5, z: -0.16, kind: 'drive', out: 1.25 }, { x: -0.35, y: 0.5, z: -0.16, kind: 'ride', out: -1.25 }, { x: 0.34, y: 0.56, z: -0.98, kind: 'ride', out: 1.25 }, { x: -0.34, y: 0.56, z: -0.98, kind: 'ride', out: -1.25 }] },
  bike: { top: 8.4, back: 1.2, go: 4.2, stop: 10, roll: 0.5, base: 1.06, turn: 0.7, grip: 8, hop: 3.1, body: [[0.5, 0.26], [-0.5, 0.26]], box: [0.26, 0.86], high: 0.9,
    seats: [{ x: 0, y: 0.94, z: -0.2, kind: 'pedal', out: 0.62 }, { x: 0, y: 0.84, z: -0.62, kind: 'back', out: 0.62 }] },
  board: { top: 7.4, back: 0, go: 3.4, stop: 7, roll: 0.22, base: 0.5, turn: 0.34, grip: 9, hop: 3.9, body: [[0, 0.24]], box: [0.11, 0.4], high: 0.12, seats: [{ x: 0, y: 0.12, z: 0, kind: 'board', out: 0 }] },
};
/** Where the cars and bikes stand at the beginning. */
export const RIDES = [
  { kind: 'car', x: 5.8, z: -5.05, yaw: Math.PI / 2 }, { kind: 'car', x: 24.6, z: -18.6, yaw: 0 },
  { kind: 'bike', x: 1.1, z: -0.95, yaw: Math.PI / 2 }, { kind: 'bike', x: 3.05, z: -0.95, yaw: Math.PI / 2 }, { kind: 'bike', x: -20.0, z: -13.0, yaw: -Math.PI / 2 },
];
const MOST_SEATS = 4;
/** What somebody rides, as one number: -1 nothing, 0 their skateboard, then every seat of every car and bike. */
export const MOST_CODE = RIDES.length * MOST_SEATS;
export const codeOf = (ride, seat = 0) => (ride === 'board' ? 0 : 1 + ride * MOST_SEATS + seat);
export function readCode(code) { if (!Number.isInteger(code) || code < 0 || code > MOST_CODE) return null; if (code === 0) return { ride: 'board', seat: 0, ...KINDS.board.seats[0] }; const ride = Math.floor((code - 1) / MOST_SEATS), seat = (code - 1) % MOST_SEATS, one = KINDS[RIDES[ride].kind].seats[seat]; return one ? { ride, seat, ...one } : null; }
export const kindOf = (ride) => (ride === 'board' ? 'board' : RIDES[ride].kind);

const LONGEST = 1 / 60, GRAVITY = 11;
/** Everything that stops a ride: what stops people too, and every door, because nobody rides into a house. */
export const forRides = (solids) => [...solids.filter((t) => t.door === undefined), ...[CLOSED_FRONT, ...Array.from({ length: MOST_ROOMS }, (_, i) => ({ ...CLOSED_DOOR, ...fromPart(roomSpot(i), CLOSED_DOOR.x, CLOSED_DOOR.z) }))].map((d) => ready({ ...d, high: 9 }))];
/** A car or a bike that stands somewhere, as something in the way. */
export const asSolid = (kind, { x, y = 0, z, yaw }) => ready({ x, z, yaw, a: KINDS[kind].box[0], b: KINDS[kind].box[1], low: y, high: y + KINDS[kind].high, ride: true });

/**
 * Moves a ride a little. `q` has x, y, z, yaw and `speed`, forward or back. `want`: `go` and `turn` from -1 to 1
 * (right is 1), `brake` and `hop`. Gives back how hard it hit something, in metres a second.
 */
export function drive(q, kind, want, time, solids) {
  const k = KINDS[kind]; let crash = 0; q.vy ??= 0; q.steer ??= 0; q.speed ??= 0; q.pitch ??= 0;
  for (let left = Math.min(time, 0.25); left > 1e-5;) {
    const dt = Math.min(left, LONGEST), go = want.brake ? 0 : want.go ?? 0; left -= dt; q.steer += ((want.turn ?? 0) - q.steer) * (1 - Math.exp(-dt * k.grip));
    if (q.ground !== false) {
      const same = go * q.speed >= -0.05, most = Math.max(0.01, go < 0 ? k.back : k.top); if (want.brake || !same) q.speed -= Math.sign(q.speed) * Math.min(Math.abs(q.speed), k.stop * dt); else if (go) q.speed += go * k.go * Math.max(0, 1 - Math.abs(q.speed) / most) * dt * 1.6; q.speed -= Math.sign(q.speed) * Math.min(Math.abs(q.speed), (k.roll + Math.abs(q.speed) * 0.05) * dt);
      q.speed -= Math.sin(q.pitch) * GRAVITY * 0.7 * dt; if (isGrass(q) && Math.abs(q.speed) > 4) q.speed *= 1 - dt * 1.4;
      // The faster it goes, the less the wheels turn
      const angle = q.steer * k.turn / (1 + Math.max(0, Math.abs(q.speed) - 2) * 0.16); q.yaw -= q.speed / k.base * Math.tan(angle) * dt; if (want.hop && k.hop) { q.vy = k.hop + Math.max(0, q.vy); q.ground = false; }
    }
    const sin = Math.sin(q.yaw), cos = Math.cos(q.yaw); q.x += sin * q.speed * dt; q.z += cos * q.speed * dt;
    const push = (nx, nz, far) => { q.x += nx * far; q.z += nz * far; const into = (sin * nx + cos * nz) * q.speed; if (into < 0) { crash = Math.max(crash, -into); q.speed *= 1 - 0.92 * Math.abs(sin * nx + cos * nz); } };
    for (let round = 0; round < 2; round++) for (const [at, wide] of k.body) { const p = { x: q.x + sin * at, z: q.z + cos * at }; for (const t of solids) { if (t.high <= q.y + 0.16 || t.low >= q.y + 1.5) continue; if (t.ramp && heightOn(t, p.x, p.z) <= q.y + 0.3) continue; const o = out(t, p.x, p.z, wide); if (!o) continue; push(...o); p.x += o[0] * o[2]; p.z += o[1] * o[2]; } const from = { ...p }, edge = keepIn(p, wide, false); if (edge) push(-edge[0], -edge[1], Math.hypot(p.x - from.x, p.z - from.z)); }
    // Up, down, and over the ramps
    const ground = floorAt(solids, q.x, q.z, q.y, 0.05), before = q.y;
    if (q.ground !== false) { const rise = (ground - q.y) / dt; if (rise < q.vy - GRAVITY * dt * 2.2 && (q.vy > 1.2 || (q.vy > 0.4 && q.y - ground > 0.03))) q.ground = false; else { q.y = Math.abs(ground - q.y) < 0.2 ? ground : ground < q.y ? Math.max(ground, q.y - 4 * dt) : ground; q.vy = Math.max(-6, Math.min(5, (q.y - before) / dt)); if (Math.abs(ground - before) > 0.09 && Math.abs(rise) > 3) q.vy = 0; } }
    if (q.ground === false) { q.vy -= GRAVITY * dt; q.y += q.vy * dt; if (q.y <= ground) { q.y = ground; q.vy = 0; q.ground = true; q.landed = true; } }
    // It leans with the ground under its wheels
    const l = k.base / 2, front = floorAt(solids, q.x + sin * l, q.z + cos * l, q.y + 0.1, 0.04), rear = floorAt(solids, q.x - sin * l, q.z - cos * l, q.y + 0.1, 0.04), lean = q.ground === false ? Math.max(-0.3, Math.min(0.4, q.vy * 0.07)) : Math.atan2(front - rear, k.base); q.pitch += (lean - q.pitch) * (1 - Math.exp(-dt * 14));
  }
  if (!(Number.isFinite(q.x + q.z + q.y + q.speed) && fromRoad(q.x, q.z) < 9 && q.y > -1 && q.y < 9)) Object.assign(q, { x: 0, y: 0, z: -2, speed: 0, vy: 0, ground: true });
  return crash;
}
const isGrass = (q) => { const d = fromRoad(q.x, q.z); return d < -7 && q.x > -20.5 && q.x < 20.5 && whereIs(q.x, q.z) === 'street'; };

/** Where a seat is, when the ride stands at `q`. */
export function seatAt(q, seat) { const at = fromPart(q, seat.x, seat.z); return { x: at.x, y: q.y - Math.sin(q.pitch ?? 0) * -seat.z, z: at.z, yaw: q.yaw }; }
/** A free place next to the ride to get off, or behind it. */
export function stepOff(q, kind, seat, solids, free) {
  const { box } = KINDS[kind], side = Math.sign(seat.out) || 1, tries = [[side * (box[0] + 0.45), seat.z], [-side * (box[0] + 0.45), seat.z], [0, -box[1] - 0.45], [0, box[1] + 0.45], [side * (box[0] + 0.45), seat.z - 0.9], [side * (box[0] + 0.45), seat.z + 0.9]];
  for (const [x, z] of tries) { const p = fromPart(q, x, z); if (!solids.some((t) => t.high > q.y + 0.2 && t.low < q.y + 1.6 && out(t, p.x, p.z, 0.24)) && free(p)) return p; } return fromPart(q, tries[0][0], tries[0][1]);
}
/** Does something that drives at `q` run into somebody at `p`? Gives back which way they fly, or null. */
export function bumps(q, kind, p, least = 2.2) {
  if (Math.abs(q.speed) < least || Math.abs(p.y - q.y) > 0.9) return null; const { box } = KINDS[kind], t = ready({ x: q.x, z: q.z, yaw: q.yaw, a: box[0], b: box[1] }), o = out(t, p.x, p.z, 0.26); if (!o) return null;
  const way = Math.sign(q.speed), f = [Math.sin(q.yaw) * way, Math.cos(q.yaw) * way]; if ((p.x - q.x) * f[0] + (p.z - q.z) * f[1] < -box[1] * 0.4) return null; const d = [f[0] + o[0] * 0.8, f[1] + o[1] * 0.8], l = Math.hypot(...d) || 1; return d.map((v) => v / l);
}
