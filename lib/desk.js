// The real desk in front of the PC, for the room: how many screens there are, how they stand
// next to each other, and whether it is a laptop. Friends get rounded sizes, never the exact
// resolution, and only when you share your desk.
import { ROOMS } from './rooms.js';

export const UNIT = 128;       // one step is this many dots, so a common screen is 15 by 8
export const MOST_SCREENS = 6;
const LONGEST = 60, FARTHEST = 200;

/** How many different people there are to choose from. The pictures are in public/room. */
export const PEOPLE = ['YOU', 'LEO', 'MIA', 'NORA', 'SAM', 'ZOE', 'MAX'];

export const PLAIN_DESK = { screens: [[0, 0, 15, 8]], laptop: false, tower: true };

const whole = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

/** Moves the screens so that the first ones start at zero. */
function fromZero(screens) {
  const left = Math.min(...screens.map((s) => s[0])), top = Math.min(...screens.map((s) => s[1]));
  return screens.map(([x, y, w, h]) => [x - left, y - top, w, h]);
}

/**
 * The screens in the order of the desk. The main screen comes first, except on a laptop: there it is
 * the laptop's own screen, because that one is drawn with a keyboard. `battery` is whatever the
 * sensors know about one, or null when there is none.
 */
export function screensOf(displays, mainId, battery = null) {
  const usable = displays.filter((d) => d?.bounds?.width > 0 && d.bounds.height > 0);
  const own = battery === null ? null : usable.find((d) => d.internal) ?? (usable.length === 1 ? usable[0] : null);
  const first = own ?? usable.find((d) => d.id === mainId) ?? usable[0];
  return { own, screens: first ? [first, ...usable.filter((d) => d !== first)].slice(0, MOST_SCREENS) : [] };
}

/** Turns what Windows says about the screens into a desk. */
export function deskOf(displays, mainId, battery = null) {
  const { own, screens: real } = screensOf(displays, mainId, battery);
  if (!real.length) return PLAIN_DESK;
  const step = (v) => Math.round(v / UNIT), size = (v) => Math.max(2, Math.min(LONGEST, step(v)));
  const screens = real.map(({ bounds: b }) => [step(b.x), step(b.y), size(b.width), size(b.height)]);
  return cleanDesk({ screens: fromZero(screens), laptop: own !== null, tower: battery === null }) ?? PLAIN_DESK;
}

/** Never trust what comes in. Gives back null when it makes no sense. */
export function cleanDesk(desk) {
  if (!desk || typeof desk !== 'object' || !Array.isArray(desk.screens) || !desk.screens.length || desk.screens.length > MOST_SCREENS) return null;
  for (const s of desk.screens) {
    if (!Array.isArray(s) || s.length !== 4) return null;
    if (!whole(s[0], 0, FARTHEST) || !whole(s[1], 0, FARTHEST) || !whole(s[2], 2, LONGEST) || !whole(s[3], 2, LONGEST)) return null;
  }
  const laptop = desk.laptop === true;
  return { screens: fromZero(desk.screens.map((s) => [...s])), laptop, tower: !laptop && desk.tower !== false };
}

export const cleanPerson = (person) => (whole(person, 0, PEOPLE.length - 1) ? person : null);

/** The kinds of apps on the screens as a short text, one number for each: 0 is nothing we know, 1 the first room. */
export const toShows = (kinds) => kinds.slice(0, MOST_SCREENS).map((room) => ROOMS.indexOf(room) + 1).join('');
export const cleanShows = (shows) => (typeof shows === 'string' && /^[0-8]{0,6}$/.test(shows) ? shows : '');
/** The other way round. Null when somebody doesn't say, or has an older version. */
export const kindsOf = (shows) => (cleanShows(shows) ? [...shows].map((n) => ROOMS[n - 1] ?? null) : null);

/** The same patience for every screen. Another number of screens starts from new. */
export function createShowing(needed) {
  let each = [];
  return (kinds, at = Date.now()) => {
    if (each.length !== kinds.length) each = kinds.map(() => createDoing(needed));
    return kinds.map((room, i) => each[i](room, at));
  };
}

/** What somebody does, as a kind of app. It has to last a while, so nobody runs around for a glance at a message. */
export function createDoing(needed = 20_000) {
  let now = null, next = null, since = 0;
  return (room, at = Date.now()) => {
    const seen = ROOMS.includes(room) ? room : null;
    if (seen !== next) { next = seen; since = at; }
    if (next !== now && (now === null || at - since >= needed)) now = next;
    return now;
  };
}
