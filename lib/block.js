// The plan of the street outside: a road around a block of houses, with a pavement on both sides. Your friends'
// buildings stand along the front of it, at real size. Like in house.js all of it is in metres, and what you
// bump into is always what you see: y = 0 is the pavement and every floor, and the road lies a little lower.
import { ACROSS, DOOR, FRONT, FRONT_DOOR, HOME, MOST_ROOMS, PLOTS, ROOM, WALL, fromPart, roomSpot } from './house.js';

/** The middle of the road is a rectangle with round corners. */
export const ROAD = { x: 0, z: -21.5, a: 41, b: 14, round: 8, wide: 3.5, deep: 0.12 };
export const PATH = { out: 7.3, in: 7 };            // how far the pavement goes, from the middle of the road
/** How far a place is from the middle of the road. Inside of the block it is less than zero. */
export function fromRoad(x, z) { const { a, b, round } = ROAD, u = Math.abs(x - ROAD.x) - a + round, v = Math.abs(z - ROAD.z) - b + round; return Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0) - round; }
export const isRoad = (x, z) => Math.abs(fromRoad(x, z)) < ROAD.wide;
/** How high the ground is, without anything that stands on it. */
export const groundAt = (x, z) => (isRoad(x, z) ? -ROAD.deep : 0);
/** Which way leads away from the road, or into the block. */
export function awayFrom(x, z) { const e = 0.01, a = fromRoad(x + e, z) - fromRoad(x - e, z), b = fromRoad(x, z + e) - fromRoad(x, z - e), l = Math.hypot(a, b) || 1; return [a / l, b / l]; }

// Buildings ------------------------------------------------------------------------

export const FLOOR = 2.9, LOBBY = 3.5;              // how high a floor is, and the one at the bottom
export const BUILDING = { wide: 10, deep: 10, half: [5, 4.1, 3.2] };
/** A building gets narrower twice on its way up, like on the desktop. Each part: how many floors, from where to where, and half its width. */
export function tiersOf(floors) {
  const first = Math.min(floors, Math.max(5, Math.ceil(floors * 0.45))), second = Math.min(floors - first, Math.ceil(floors * 0.33)), list = []; let y = LOBBY;
  [first, second, floors - first - second].forEach((count, i) => { if (count > 0) list.push({ count, half: BUILDING.half[i], y, top: y + count * FLOOR }); y += count * FLOOR; }); return list;
}
/** The front of a building: the middle of its door on the pavement, and which way it looks. */
export const frontOf = (i) => { const { x, across } = PLOTS[i]; return { x, z: across ? ACROSS : FRONT, yaw: across ? 0 : Math.PI }; };
/** The house with the living room, seen from above. */
export const COTTAGE = { a: HOME.w / 2 + 0.55, front: FRONT, back: HOME.d + 0.6, high: 5.6 };

// What stands on the street ------------------------------------------------------------

const row = (z, ...xs) => xs.map((x) => ({ x, z }));
export const LAMPS_AT = [...row(-3.6, -35, -21, -7, 7, 21, 35), ...row(-11.4, -28, -14, 0, 14, 28), ...row(-31.6, -21, -7, 7, 21), ...row(-39.4, -28, -14, 0, 14, 28), { x: -44.9, z: -15 }, { x: -44.9, z: -28 }, { x: 44.9, z: -15 }, { x: 44.9, z: -28 }];
export const TREES = [...row(-3.1, -31.5, -24.5, -17.5, -10.5, 10.5, 17.5, 24.5, 31.5), ...row(-11.9, -21, -7, 7, 21), ...row(-31.1, -28, -14, 0, 14, 28), ...row(-39.9, -21, -7, 7, 21), ...row(-26.6, -17.4, -6.2, 3.8, 12.9), { x: -45.4, z: -21.5 }, { x: 45.4, z: -21.5 }].map((t, i) => ({ ...t, r: 0.17, size: 0.86 + ((i * 7) % 5) * 0.07, look: i % 3 }));
/** Benches look away from the wall behind them. The numbers of their seats come after the ones in the rooms. */
export const BENCHES = [{ x: 6.6, z: -0.72, yaw: Math.PI }, { x: -7.2, z: -0.72, yaw: Math.PI }, { x: 7, z: -15.1, yaw: 0 }, { x: -20.1, z: -17.6, yaw: -Math.PI / 2 }, { x: 0, z: -25.6, yaw: Math.PI }];
export const BINS = [{ x: 8, z: -0.75 }, { x: -20, z: -15.3 }, { x: 20.3, z: -15.4 }], BOXES = [{ x: -5.2, z: -0.62, yaw: Math.PI }], TAPS = [{ x: 4.2, z: -3.55 }, { x: -24, z: -11.45 }]; // bins, a letter box, hydrants
/** Posts that keep the cars out of the place for skateboards. */
export const POSTS = Array.from({ length: 8 }, (_, i) => ({ x: -32.6 + i * 1.62, z: -14.75 }));

/** Smooth ground for skateboards, on the corner that nobody lives on. */
export const SKATE = { x0: -33.4, x1: -20.8, z0: -28, z1: -15 };
/** Something that goes up: along its own z, from nothing at the start to `high` at the end. `bend` makes it steeper on the way. */
export const RAMPS = [
  { x: -32.3, z: -21.4, yaw: -Math.PI / 2, a: 3.6, b: 1.05, high: 1.15, bend: 1 },
  { x: -28.55, z: -18.6, yaw: Math.PI / 2, a: 1.3, b: 1.05, high: 0.62, bend: 0 }, { x: -24.95, z: -18.6, yaw: -Math.PI / 2, a: 1.3, b: 1.05, high: 0.62, bend: 0 },
  { x: -26.2, z: -25.4, yaw: Math.PI / 2, a: 1, b: 0.8, high: 0.5, bend: 0 },
];
export const BLOCKS = [{ x: -26.75, z: -18.6, yaw: 0, a: 0.75, b: 1.3, high: 0.62 }, { x: -26, z: -22.4, yaw: 0, a: 1.9, b: 0.22, high: 0.42 }, { x: -33.45, z: -21.4, yaw: 0, a: 0.1, b: 3.7, high: 2.3, wall: true }];
/** Where cars can stand, on the other corner. */
export const PARKING = { x0: 21, x1: 33.4, z0: -24, z1: -14.5 };

const box = (x, z, a, b, high, low = 0, yaw = 0) => ({ x, z, a, b, high, low, yaw }), span = (x0, x1, z0, z1, high, low = 0) => box((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, high, low), round = ({ x, z }, r, high) => ({ x, z, r, high, low: 0 });
/** Walls and hedges between the buildings on this side, so that nobody ends up behind them. */
export const HEDGES = (() => { const taken = [[-COTTAGE.a, COTTAGE.a], ...PLOTS.filter((p) => !p.across).map((p) => [p.x - BUILDING.wide / 2, p.x + BUILDING.wide / 2])].sort((a, b) => a[0] - b[0]), list = []; let x = -40; for (const [a, b] of [...taken, [40, 40]]) { if (a > x + 0.01) list.push(span(x, a, FRONT, FRONT + 0.3, 1.5)); x = b; } return list; })();
/** A place where nobody lives yet has a low fence around it. */
export const plotBox = (i) => { const f = frontOf(i); return { ...fromPart(f, 0, -BUILDING.deep / 2), a: BUILDING.wide / 2, b: BUILDING.deep / 2, high: 1.05, low: 0 }; };

/** The building around a room: everything next to it, behind it and above it. */
export function buildingAround(i) {
  const at = roomSpot(i), front = ROOM.d + WALL, back = front - BUILDING.deep, side = ROOM.w / 2 + WALL, l = DOOR.x - BUILDING.wide / 2, r = DOOR.x + BUILDING.wide / 2;
  return [span(l, -side, back, front, 40), span(side, r, back, front, 40), span(-side, side, back, -WALL, 40), span(-side, side, -WALL, front, 40, ROOM.h + 0.05)].map((t) => ({ ...t, ...fromPart(at, t.x, t.z) }));
}

/** Everything that is in the way out there. `lives(i)` says whether somebody lives on plot number i. */
export function outsideSolids(lives = () => true) {
  const list = [...HEDGES, ...LAMPS_AT.map((p) => round(p, 0.09, 4.4)), ...TREES.map((t) => round(t, t.r, 2.4)), ...BENCHES.map((b) => box(b.x, b.z, 0.8, 0.24, 0.46, 0, b.yaw)), ...BINS.map((b) => round(b, 0.26, 0.95)), ...BOXES.map((b) => box(b.x, b.z, 0.26, 0.2, 1.25, 0, b.yaw)), ...TAPS.map((t) => round(t, 0.15, 0.75)), ...POSTS.map((p) => round(p, 0.07, 0.9)), ...RAMPS.map((r) => ({ ...r, low: 0, ramp: true })), ...BLOCKS.map((b) => ({ ...b, low: 0 }))];
  // The house with the living room. Its own walls are in house.js, this is what is around and above them
  const X = HOME.w / 2 + WALL; list.push(span(-COTTAGE.a, -X, FRONT, COTTAGE.back, COTTAGE.high), span(X, COTTAGE.a, FRONT, COTTAGE.back, COTTAGE.high), span(-X, X, HOME.d + WALL, COTTAGE.back, COTTAGE.high), span(-X, X, FRONT, HOME.d + WALL, COTTAGE.high, HOME.h + 0.05));
  for (let i = 0; i < MOST_ROOMS; i++) list.push(...(lives(i) ? buildingAround(i) : [plotBox(i)])); return list;
}

/** Is this a way through the front of the houses on this side? */
export const inDoorway = (x, z) => z > FRONT - 0.5 && [FRONT_DOOR.x, ...PLOTS.filter((p) => !p.across).map((p) => p.x)].some((d) => Math.abs(x - d) < DOOR.w / 2);
/** Nobody leaves the street. Moves `me` back when they are too far out, with the space `wide` around them. */
export function keepIn(me, wide, doors = true) {
  const over = fromRoad(me.x, me.z) - PATH.out + wide; if (over <= 0 || (doors && inDoorway(me.x, me.z))) return false; const [a, b] = awayFrom(me.x, me.z); me.x -= a * over; me.z -= b * over; return [a, b];
}
