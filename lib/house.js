// The plan of the house you can walk in: a living room, a hallway and a room for everyone on the
// street. The game and the studio that builds the pictures both use these numbers, so what you bump
// into is always what you see. All in metres: x goes right, y up, and the big window is at z = 0.

export const HOME = { w: 7.4, d: 6.2, h: 3 };
export const HALL = { from: 6.4, to: 8.2, w: 15, h: 2.6 };
export const ROOM = { w: 2.8, d: 4, h: 2.5 };
export const ARCH = { x: -0.62, w: 1.7, h: 2.25 };   // from the living room to the hallway
export const DOOR = { x: 0.62, w: 0.86, h: 2.05 };   // in the wall of a room, seen from its middle
export const WALL = 0.2;
export const MOST_ROOMS = 7;

/** Where every room is: the middle of its window, and whether it looks the other way. The first ones are close to the living room. */
export const ROOMS_AT = [
  ...[0, -3, 3].map((x) => ({ x, z: HALL.to + WALL + ROOM.d, turned: true })),
  ...[-5.3, 5.3].map((x) => ({ x, z: HOME.d - ROOM.d, turned: false })),
  ...[-6, 6].map((x) => ({ x, z: HALL.to + WALL + ROOM.d, turned: true })),
];

const turn = (x, z, yaw) => [x * Math.cos(yaw) + z * Math.sin(yaw), z * Math.cos(yaw) - x * Math.sin(yaw)];
/** From a place in a room, or next to a piece of furniture, to the house. */
export function fromPart({ x, z, yaw = 0 }, px, pz, face = 0) { const [a, b] = turn(px, pz, yaw); return { x: x + a, z: z + b, yaw: yaw + face }; }
export const roomSpot = (index) => { const { x, z, turned } = ROOMS_AT[index]; return { x, z, yaw: turned ? Math.PI : 0 }; };
/** From the house to a place in a room. */
export function intoRoom(index, x, z) { const at = roomSpot(index), [a, b] = turn(x - at.x, z - at.z, -at.yaw); return { x: a, z: b }; }

// The furniture. Studio/home.mjs and studio/corner.mjs have the same places, and a test compares them
export const SOFA = { x: 1.12, z: 2.05, yaw: -0.6 }, TV = { x: -1.62, z: 2.15, yaw: 0.98 }, ARMCHAIR = { x: 2.62, z: 3.02, yaw: -0.52 }, DESK = { x: -0.62, z: 0.86, yaw: 0.96 };
export const TABLE = { x: -0.42, z: 3.05, yaw: -0.35 }, ARCADE = { x: -3.24, z: 4.75, yaw: Math.PI / 2 }, WARDROBE = { x: 2.5, z: 5.9, yaw: Math.PI }, CLOSET = { x: 1.12, z: 2.35, yaw: -Math.PI / 2 }, BEANBAG = { x: -0.86, z: 3.2, yaw: 2.2 }, BENCH = { x: -2.55, z: 5.93, yaw: Math.PI };

/** Something in the way: a box with half sizes `a` and `b`, or round with radius `r`. `low` and `high` say how far up it goes. */
const box = (at, x, z, a, b, high, low = 0) => ({ ...fromPart(at, x, z), a, b, high, low });
const round = (x, z, r, high, low = 0) => ({ x, z, r, high, low });
const O = { x: 0, z: 0, yaw: 0 };

export const HOME_THINGS = [
  box(SOFA, 0, 0.08, 0.9, 0.38, 0.45), box(SOFA, 0, -0.38, 1.06, 0.13, 0.84), box(SOFA, -1, 0, 0.12, 0.47, 0.62), box(SOFA, 1, 0, 0.12, 0.47, 0.62),
  box(TV, 0, 0, 0.8, 0.22, 0.44), box(TV, 0, 0, 0.67, 0.05, 1.25, 0.4), round(TABLE.x, TABLE.z, 0.42, 0.4),
  box(ARMCHAIR, 0, 0.05, 0.3, 0.38, 0.46), box(ARMCHAIR, 0, -0.34, 0.42, 0.12, 0.96), box(ARMCHAIR, -0.4, 0, 0.1, 0.4, 0.61), box(ARMCHAIR, 0.4, 0, 0.1, 0.4, 0.61),
  box(O, 2.52, 0.24, 0.8, 0.26, 1.03), round(-1.62, 0.6, 0.36, 1.9), round(3.38, 1.75, 0.17, 1.75), round(1.62, 0.42, 0.19, 0.9), round(-3.02, 2.95, 0.21, 1.1),
  box(ARCADE, 0, -0.02, 0.33, 0.34, 1.84), box(WARDROBE, 0, 0, 0.66, 0.3, 2.1), box(BENCH, 0, 0, 0.7, 0.21, 0.46),
];
export const HALL_THINGS = [round(-7.1, 7.3, 0.2, 1), round(7.1, 7.3, 0.2, 1)];
export const ROOM_THINGS = [
  box(DESK, 0, 0, 0.77, 0.35, 0.76), box(DESK, 0, -0.2, 0.6, 0.1, 1.5, 0.7), box(DESK, 0, 0.7, 0.21, 0.2, 0.5), box(DESK, 0, 0.98, 0.2, 0.06, 0.95),
  box(O, 0.74, 0.17, 0.43, 0.17, 0.67), round(1.12, 0.62, 0.13, 0.9), box(CLOSET, 0, 0, 0.56, 0.28, 2.05), round(BEANBAG.x, BEANBAG.z, 0.36, 0.34),
];

const X = HOME.w / 2, F = HOME.d, H = HALL.w / 2, W = WALL / 2;
/** A wall from one point to another, both along x or along z. */
const wall = (x0, z0, x1, z1, high = 9, low = 0) => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, yaw: 0, a: Math.abs(x1 - x0) / 2 + (x0 === x1 ? W : 0), b: Math.abs(z1 - z0) / 2 + (z0 === z1 ? W : 0), high, low, wall: true });

export const HOUSE_WALLS = [
  wall(-X, -W, X, -W), wall(-X - W, 0, -X - W, F), wall(X + W, 0, X + W, F),
  wall(-X, F + W, ARCH.x - ARCH.w / 2, F + W), wall(ARCH.x + ARCH.w / 2, F + W, X, F + W), wall(ARCH.x - ARCH.w / 2, F + W, ARCH.x + ARCH.w / 2, F + W, 9, ARCH.h),
  wall(-H - W, HALL.from, -H - W, HALL.to), wall(H + W, HALL.from, H + W, HALL.to),
];
const L = -ROOM.w / 2, R = ROOM.w / 2, D0 = DOOR.x - DOOR.w / 2, D1 = DOOR.x + DOOR.w / 2;
export const ROOM_WALLS = [
  wall(L, -W, R, -W), wall(L - W, 0, L - W, ROOM.d), wall(R + W, 0, R + W, ROOM.d),
  wall(L - WALL, ROOM.d + W, D0, ROOM.d + W), wall(D1, ROOM.d + W, R + WALL, ROOM.d + W), wall(D0, ROOM.d + W, D1, ROOM.d + W, 9, DOOR.h),
];
/** The door itself, when it is closed. */
export const CLOSED_DOOR = wall(D0, ROOM.d + W, D1, ROOM.d + W, DOOR.h);
/** What is left of the hallway's walls between the rooms. */
export const HALL_WALLS = (() => {
  const walls = [];
  for (const [z, turned] of [[HALL.to + W, true], [HALL.from - W, false]]) {
    const taken = [...ROOMS_AT.filter((r) => r.turned === turned).map((r) => [r.x - ROOM.w / 2 - WALL, r.x + ROOM.w / 2 + WALL]), ...(turned ? [] : [[-X, X]])].sort((a, b) => a[0] - b[0]);
    let x = -H; for (const [a, b] of [...taken, [H, H]]) { if (a > x + 0.01) walls.push(wall(x, z, a, z)); x = Math.max(x, b); }
  }
  return walls;
})();

/** Places to sit. `x`, `z` is where the hips are, `y` how high, `out` how far you step away from it. */
export const SEATS = [
  { id: 'sofa0', kind: 'sofa', y: 0.565, ...fromPart(SOFA, -0.42, 0.12), out: 0.62 }, { id: 'sofa1', kind: 'sofa', y: 0.565, ...fromPart(SOFA, 0.44, 0.12), out: 0.62 },
  { id: 'chair', kind: 'lounge', y: 0.565, ...fromPart(ARMCHAIR, 0, 0.04), out: 0.68 }, { id: 'bench0', kind: 'bench', y: 0.55, ...fromPart(BENCH, -0.32, -0.02), out: 0.5 }, { id: 'bench1', kind: 'bench', y: 0.55, ...fromPart(BENCH, 0.32, -0.02), out: 0.5 },
];
export const ROOM_SEATS = [
  { id: 'desk', kind: 'desk', y: 0.58, ...fromPart(DESK, 0, 0.68, Math.PI), out: 0.75, side: 1 }, { id: 'bean', kind: 'bean', y: 0.36, ...fromPart(BEANBAG, 0, 0), out: 0.62 },
];
