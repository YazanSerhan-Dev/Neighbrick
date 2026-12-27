// What the PCs of friends tell each other while they play. It goes straight from one to the other, many
// times a second, so it has to be short. And as everywhere: never trust what comes in, even from friends.
import { PATH, ROAD } from './block.js';
import { HOME, MOST_ROOMS } from './house.js';
import { cleanOutfit } from './outfit.js';
import { MOST_CODE, RIDES, readCode } from './ride.js';

export const LONGEST = 1000;                                 // letters in one message
export const DOORS = ['knock', 'open', 'closed'];            // what a friend can do at your door. Everybody starts with the first
export const GAMES = ['tower', 'snake', 'bricks'];           // on the arcade machine
export const ACT_IDS = ['slap', 'throw', 'use', 'knock', 'hurt'];
export const SOUNDS = ['bell', 'purr', 'horn', 'ring'];
export const VERSION = 2;                                    // what friends say when they play. Since number 2 there is a street outside, and before it was just "true"
export const PILLOWS = 4, BEST = 1_000_000;

const isId = (id) => typeof id === 'string' && /^[0-9a-f]{16}$/.test(id);
const isWhole = (n, least, most) => Number.isInteger(n) && n >= least && n <= most;
const isNumber = (n, most) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= most;
const areNumbers = (list, limits) => Array.isArray(list) && list.length === limits.length && list.every((n, i) => isNumber(n, limits[i]));
export const isPlace = ([x, y, z]) => Math.abs(x) <= ROAD.a + PATH.out + 1 && y >= -1 && y <= 6 && z >= ROAD.z - ROAD.b - PATH.out - 1 && z <= HOME.d + 1;
const read = (text) => { if (typeof text !== 'string' || text.length > LONGEST) return null; try { return JSON.parse(text); } catch { return null; } };
export const cleanDoor = (door) => (isWhole(door, 0, DOORS.length - 1) ? door : 0);
/** The best scores, one for every game. */
export const cleanBest = (best) => GAMES.map((_g, i) => (Array.isArray(best) && isWhole(best[i], 0, BEST) ? best[i] : 0));

// Where somebody is ----------------------------------------------------------------

const round = (n, k) => Math.round(n * k) / k;
/** `seat`, `move` and `hold` are numbers from their lists, or -1, and so is `ride` (see lib/ride.js). `at` is the time in milliseconds on the PC it comes from. */
export const packMove = ({ at, x, y, z, yaw, look, vx, vz, air, seat, move, moveT, hold, ride = -1 }) => JSON.stringify([Math.round(at), ...[x, y, z].map((n) => round(n, 1000)), round(yaw, 100), round(look[0], 100), round(look[1], 100), round(vx, 100), round(vz, 100), air ? 1 : 0, seat, move, round(moveT, 100), hold, ride]);
export function readMove(text) {
  const m = read(text); if (!Array.isArray(m) || m.length !== 15 || !m.every((n) => typeof n === 'number' && Number.isFinite(n))) return null;
  const [at, x, y, z, yaw, a, b, vx, vz, air, seat, move, moveT, hold, ride] = m;
  if (!isPlace([x, y, z]) || at < 0 || !isNumber(yaw, 1000) || !isNumber(a, 4) || !isNumber(b, 2) || !isNumber(vx, 20) || !isNumber(vz, 20) || !isWhole(seat, -1, 63) || !isWhole(move, -1, 31) || !isWhole(hold, -1, PILLOWS) || !isWhole(ride, -1, MOST_CODE) || (ride >= 0 && !readCode(ride))) return null;
  return { at, x, y, z, yaw, look: [a, b], vx, vz, air: air === 1, seat, move, moveT: Math.max(0, Math.min(1e5, moveT)), hold, ride };
}

// Things that everybody shares --------------------------------------------------------

// The lamps, the television, the record player, the front door, a light and a door for every room, the pillows, and the cars and bikes
const LEVELS = { lamp: 1, stand: 1, tv: 3, record: 1, front: 1, ...Object.fromEntries(Array.from({ length: MOST_ROOMS }, (_, i) => [[`light${i}`, 1], [`door${i}`, 1]]).flat()) };
const isPillow = (key) => /^pillow[0-3]$/.test(key) && Number(key.at(-1)) < PILLOWS;
const isRide = (key) => /^ride\d$/.test(key) && Number(key.at(-1)) < RIDES.length;
/** A pillow is with somebody (their number), or on its way: where it starts and how fast. A car or bike is driven by somebody, or stands somewhere: x, z and which way. */
const cleanValue = (key, value) => (Object.hasOwn(LEVELS, key) ? isWhole(value, 0, LEVELS[key]) : isRide(key) ? isId(value) || (areNumbers(value, [60, 60, 1000]) && isPlace([value[0], 0, value[1]])) : isPillow(key) && (isId(value) || (areNumbers(value, [60, 20, 60, 20, 15, 20]) && isPlace(value)))) ? value : null;

/**
 * Everybody has a copy of these things, and nobody is in charge. Every change has a number that only goes up. The
 * higher one counts, and if two people do something at the same time, all PCs still agree on who was first.
 */
export function createShared(me) {
  const all = new Map(); let clock = 0;
  const newer = (a, b) => !b || a.n > b.n || (a.n === b.n && a.by > b.by);
  return {
    get: (key, otherwise) => all.get(key)?.v ?? otherwise,
    who: (key) => all.get(key)?.by ?? null,
    /** You change something. Gives back what to tell the others. */
    set(key, v) { clock++; const one = { v, n: clock, by: me }; all.set(key, one); return { k: 'set', key, ...one }; },
    /** Somebody else did. Gives back whether it counts. */
    hear({ key, v, n, by }) { clock = Math.max(clock, n); if (!newer({ n, by }, all.get(key))) return false; all.set(key, { v, n, by }); return true; },
    /** Everything that isn't as it was at the start, for somebody who just came in. */
    all: () => [...all].map(([key, one]) => ({ k: 'set', key, ...one })),
  };
}

// What happens -----------------------------------------------------------------------

const READ = {
  /** Hello: what I wear and my best scores. */
  hi: (m) => { const fit = cleanOutfit(m.fit); return fit && { fit, best: cleanBest(m.best) }; },
  set: (m) => (typeof m.key === 'string' && cleanValue(m.key, m.v) !== null && isWhole(m.n, 1, 1e9) && isId(m.by) ? { key: m.key, v: m.v, n: m.n, by: m.by } : null),
  act: (m) => (ACT_IDS.includes(m.a) ? { a: m.a } : null),
  /** I slap you. Your own PC decides whether that hit you. `at` is the moment, on your clock, that I saw you in. */
  slap: (m) => (areNumbers(m.d, [1.01, 1.01]) ? { d: m.d, at: isNumber(m.at, 1e12) ? m.at : null } : null),
  corn: (m) => (areNumbers(m.p, [60, 20, 60]) && isPlace(m.p) && areNumbers(m.v, [20, 15, 20]) && isWhole(m.s, 0, 1e6) ? { p: m.p, v: m.v, s: m.s } : null),
  knock: (m) => (isWhole(m.room, 0, MOST_ROOMS - 1) ? { room: m.room } : null),
  sound: (m) => (SOUNDS.includes(m.s) ? { s: m.s } : null),
  /** A new best score. */
  best: (m) => (isWhole(m.g, 0, GAMES.length - 1) && isWhole(m.n, 1, BEST) ? { g: m.g, n: m.n } : null),
  ping: (m) => (isWhole(m.t, 0, 1e12) ? { t: m.t } : null),
  pong: (m) => (isWhole(m.t, 0, 1e12) ? { t: m.t } : null),
};
export function readAct(text) { const m = read(text); if (!m || typeof m !== 'object' || typeof m.k !== 'string' || !Object.hasOwn(READ, m.k)) return null; const clean = READ[m.k](m); return clean && { k: m.k, ...clean }; }

/** Not more than this many things from one friend in one second, so that nobody can flood you. */
export function createLimit(most = 60) { let since = 0, count = 0; return (now) => { if (now - since >= 1000) { since = now; count = 0; } return ++count <= most; }; }

// The rules -----------------------------------------------------------------------------

export const REACH = 1.75; // metres that an arm and a step can reach
/** Does a slap from somebody at `a`, who looks along `d`, hit somebody at `b`? */
export function hits(a, d, b, reach = REACH) { const x = b.x - a.x, z = b.z - a.z, far = Math.hypot(x, z); return Math.abs(a.y - b.y) < 1.1 && (far < 0.45 || (far <= reach && (x * d[0] + z * d[1]) / far > 0.5)); }

/** What somebody who is not in the room can do at a closed door: 'open', 'knock' or 'closed'. From the inside every door opens. */
export function doorFor({ rule, owner, inside }) { return owner || inside ? 'open' : DOORS[cleanDoor(rule)]; }

/** Everybody on the street gets a room. All PCs come to the same answer, because the numbers decide. */
export const roomsFor = (ids) => new Map([...ids].sort().slice(0, MOST_ROOMS).map((id, i) => [id, i]));

/** How long a message needs, to there and back. Keeps the last few, and says the one in the middle. */
export function createPing() { const last = []; return { add(ms) { last.push(ms); if (last.length > 7) last.shift(); }, get ms() { return last.length ? Math.round([...last].sort((a, b) => a - b)[last.length >> 1]) : null; } }; }
/** One to five bars, or none when we don't know. */
export const barsFor = (ms) => (ms === null ? 0 : ms < 60 ? 5 : ms < 120 ? 4 : ms < 200 ? 3 : ms < 350 ? 2 : 1);
