// Now and then two residents take the van somewhere and bring something strange home.
// All of it is made up: it depends on the clock and on chance, never on what you do at the PC.

const HOUR = 3_600_000;
const MOST_RESIDENTS = 10;
export const PACKING_MS = HOUR / 4; // how long they pack, so you can still say where to
export const REST_MS = 3 * HOUR;    // how long they stay home between two trips

/** How many hours a trip takes, after how many trips the place is on the map, and what can be found there. */
export const PLACES = {
  sea: { hours: 2, after: 0, finds: ['shell', 'bottle', 'octopus'] },
  forest: { hours: 5, after: 0, finds: ['mushrooms', 'door', 'owl'] },
  mountains: { hours: 12, after: 2, finds: ['cloud', 'goat', 'lights'] },
  desert: { hours: 24, after: 4, finds: ['cactus', 'hourglass', 'star'] },
  city: { hours: 48, after: 6, finds: ['television', 'signal', 'telephone'] },
  nowhere: { hours: 72, after: null, finds: ['model', 'hole', 'moon'] }, // needs a find from every other place
};
export const PLACE_IDS = Object.keys(PLACES);
export const ALL_FINDS = PLACE_IDS.flatMap((place) => PLACES[place].finds);
const isPlace = (place) => typeof place === 'string' && Object.hasOwn(PLACES, place);

/** How many people live inside a building. People on the street are drawn in public/people.js. */
export const residentsInside = (floors) => Math.min(MOST_RESIDENTS, 3 + Math.floor(floors / 4));

// All finds together are one short text: a digit for each place, with one bit for each find
export const NO_FINDS = '0'.repeat(PLACE_IDS.length);
export const cleanFinds = (code) => (typeof code === 'string' && code.length === PLACE_IDS.length && /^[0-7]+$/.test(code) ? code : NO_FINDS);
export const toCode = (finds) => PLACE_IDS.map((place) => PLACES[place].finds.reduce((sum, find, n) => sum + (finds.includes(find) ? 1 << n : 0), 0)).join('');
export const foundAt = (code, place) => PLACES[place].finds.filter((_find, n) => Number(code[PLACE_IDS.indexOf(place)]) >> n & 1);
export const allFound = (code) => PLACE_IDS.flatMap((place) => foundAt(code, place));

/** Made-up finds after so many weeks, for the examples. */
export const exampleFinds = (weeks) => toCode(ALL_FINDS.slice(0, Math.floor(weeks * 2.5)));

export function placesOpen(done, code) {
  const others = PLACE_IDS.filter((place) => PLACES[place].after !== null);
  return PLACE_IDS.filter((place) => (PLACES[place].after === null ? others.every((other) => foundAt(code, other).length) : done >= PLACES[place].after));
}

/** How far along a trip is. They drive there, stay a while and drive back. */
export function stageOf({ to, left, back }, now = Date.now()) {
  const through = Math.max(0, Math.min(1, (now - left) / (back - left)));
  const part = through < 0.3 ? 'going' : through < 0.7 ? 'there' : 'returning';
  // Close to home there are only fields along the road
  return { through, part, around: through < 0.06 || through > 0.94 ? 'country' : to };
}

const whole = (n, most) => (Number.isInteger(n) && n >= 0 && n <= most ? n : null);
const cleanPair = (who) => (Array.isArray(who) && who.length === 2 && who[0] !== who[1] && who.every((i) => whole(i, MOST_RESIDENTS - 1) !== null) ? [who[0], who[1]] : null);
function cleanTrip(trip) {
  const who = cleanPair(trip?.who);
  if (!who || !isPlace(trip.to) || !Number.isFinite(trip.left) || !Number.isFinite(trip.back)) return null;
  const length = trip.back - trip.left;
  return length > 0 && length <= PLACES[trip.to].hours * 1.2 * HOUR ? { to: trip.to, who, left: trip.left, back: trip.back } : null;
}

/** `saved` is whatever `save()` returned last time. Anything in it that makes no sense is left out. */
export function createTrips(saved, random = Math.random) {
  const any = (list) => list[Math.floor(random() * list.length)];
  const crew = whole(saved?.crew, 999_999) ?? Math.floor(random() * 1_000_000); // decides who lives here
  let done = whole(saved?.done, 1e6) ?? 0;
  let finds = cleanFinds(saved?.finds);
  let alone = saved?.alone !== false;              // may they leave without being told to?
  let wish = isPlace(saved?.wish) ? saved.wish : null; // where you want them to go
  let trip = cleanTrip(saved?.trip);
  let next = cleanPair(saved?.next);
  let leaveAt = Number.isFinite(saved?.leaveAt) ? saved.leaveAt : 0;
  let packing = false;
  let home = null;                                 // the last homecoming since the app started

  function leave(now = Date.now()) {
    if (trip || !next) return null;
    const open = placesOpen(done, finds), unfinished = open.filter((place) => foundAt(finds, place).length < PLACES[place].finds.length);
    const to = open.includes(wish) ? wish : any(unfinished.length ? unfinished : open);
    trip = { to, who: next, left: now, back: now + PLACES[to].hours * HOUR * (0.9 + 0.2 * random()) };
    next = wish = null;
    packing = false;
    return { kind: 'left', to, who: trip.who };
  }

  function comeHome(now) {
    const { to, who } = trip, before = placesOpen(done, finds), had = foundAt(finds, to);
    const find = any(PLACES[to].finds.filter((one) => !had.includes(one))) ?? null;
    if (find) finds = toCode([...allFound(finds), find]);
    done++;
    trip = null;
    home = { at: now, to, who, find };
    leaveAt = now + REST_MS;
    return [{ kind: 'home', to, who, find }, ...placesOpen(done, finds).filter((place) => !before.includes(place)).map((place) => ({ kind: 'map', to: place }))];
  }

  return {
    /** Called with every reading. Gives back what just happened. They come and go only while someone is there to see it. */
    step({ here, floors }, now = Date.now()) {
      const news = [];
      if (trip) {
        // Someone set the clock back: they are as long away as they were going to be
        if (now < trip.left) trip = { ...trip, left: now, back: now + trip.back - trip.left };
        if (now < trip.back || !here) return news;
        news.push(...comeHome(now));
      }
      const residents = residentsInside(floors);
      if (!next || next.some((i) => i >= residents)) {
        const all = Array.from({ length: residents }, (_, i) => i), rested = all.filter((i) => !home?.who.includes(i));
        const from = rested.length > 1 ? rested : all, first = any(from);
        next = [first, any(from.filter((i) => i !== first))];
      }
      leaveAt = Math.min(leaveAt, now + REST_MS);
      if (!alone) packing = false;
      if (!alone || !here) return news;
      if (!packing && now >= leaveAt - PACKING_MS) {
        packing = true;
        leaveAt = Math.max(leaveAt, now + PACKING_MS);
        news.push({ kind: 'packing', who: next });
      }
      if (packing && now >= leaveAt) news.push(leave(now));
      return news;
    },
    leave,
    wishFor(place) { wish = isPlace(place) && placesOpen(done, finds).includes(place) ? place : null; },
    mayLeaveAlone(on) { alone = on === true; if (!alone) packing = false; },
    view: () => ({ crew, done, finds, alone, wish, next, packing, leaveAt, trip, home, open: placesOpen(done, finds) }),
    save: () => ({ v: 1, crew, done, finds, alone, wish, leaveAt, next, trip }),
  };
}
