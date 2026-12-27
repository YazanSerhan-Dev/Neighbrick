// What the building remembers: a few totals of hours, and what has grown from them.
// It never forgets and never shrinks.
import { cleanRoom, ROOMS } from './rooms.js';

export const FIRST_FLOORS = 5;
export const MAX_FLOORS = 34;
export const MAX_LEVEL = 2;

const KINDS = ['here', 'calm', 'busy', 'gaming', 'late'];
const LATE_UNTIL = 5;       // "late" means between midnight and five in the morning
const LONGEST_GAP = 10_000; // a longer gap means the PC was asleep, so it doesn't count

/** Each part opens after some hours of one kind, and grows once more later. */
export const PARTS = {
  arcade: { from: 'gaming', at: [3, 40] },
  cafe: { from: 'late', at: [3, 40] },
  workshop: { from: 'busy', at: [2, 30] },
  garden: { from: 'calm', at: [10, 120] },
};

// Quick at first, then slower. The top is reached after about 1000 hours, or 3 hours a day for a year.
const CURVE = Math.log(MAX_FLOORS - FIRST_FLOORS) / Math.log(1000);
const hoursForFloor = (floor) => (floor - FIRST_FLOORS) ** (1 / CURVE);

const count = (n) => (typeof n === 'number' && n >= 0 && n < 1e7 ? n : 0);

export function grown(hours) {
  let floors = FIRST_FLOORS;
  while (floors < MAX_FLOORS && hours.here >= hoursForFloor(floors + 1) - 1e-6) floors++;
  const parts = {};
  for (const [name, { from, at }] of Object.entries(PARTS)) parts[name] = at.filter((needed) => hours[from] >= needed).length;
  return { floors, parts };
}

/** Hours at the PC until the next floor, or null when it is as tall as it gets. */
export function untilNextFloor(hours) {
  const { floors } = grown(hours);
  return floors < MAX_FLOORS ? hoursForFloor(floors + 1) - hours.here : null;
}

export const COLORS = 7;
export const cleanColor = (n) => (Number.isInteger(n) && n >= 0 && n < COLORS ? n : null);

/** Turns anything into a full set of parts. Whatever doesn't make sense counts as not built. */
export function cleanParts(parts) {
  const level = (n) => (Number.isInteger(n) && n >= 0 && n <= MAX_LEVEL ? n : 0);
  return Object.fromEntries(Object.keys(PARTS).map((name) => [name, level(parts?.[name])]));
}

export const withoutHidden = (parts, hidden) => cleanParts({ ...parts, ...Object.fromEntries(hidden.map((name) => [name, 0])) });

/** A made-up life of so many weeks, for the examples. */
export const exampleHours = (weeks) => ({ here: weeks * 20, calm: weeks * 12, gaming: weeks * 6, busy: weeks * 2, late: weeks * 2 });

export function createLife(saved) {
  const hours = Object.fromEntries(KINDS.map((kind) => [kind, count(saved?.hours?.[kind])]));
  const since = /^\d{4}-\d\d-\d\d$/.test(saved?.since) ? saved.since : new Date().toLocaleDateString('sv');
  const rooms = Object.fromEntries(ROOMS.map((room) => [room, count(saved?.rooms?.[room])]));
  let last = null;
  return {
    hours,
    rooms,
    since,
    /** Called with every reading. Only the time since the previous one is added. */
    add({ mood, here, room = null, music = false }, now = Date.now(), hour = new Date(now).getHours()) {
      const gap = last === null ? 0 : now - last;
      last = now;
      if (gap <= 0 || gap > LONGEST_GAP) return;
      const time = gap / 3_600_000;
      if (mood === 'busy' || mood === 'gaming') hours[mood] += time;
      if (!here) return;
      hours.here += time;
      if (mood === 'calm') hours.calm += time;
      if (hour < LATE_UNTIL) hours.late += time;
      // The band plays along with whatever else you do
      for (const used of new Set([cleanRoom(room), music ? 'band' : null])) if (used) rooms[used] += time;
    },
    save: () => ({ v: 1, since, hours, rooms }),
  };
}
