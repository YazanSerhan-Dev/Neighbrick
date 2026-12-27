// Rare things. Nobody finds one by luck: each takes weeks, step by step, and you can always
// see how far you are. A single day counts only for so much, so sitting up all night doesn't
// help, and missing a day never takes anything away.
import { allFound, PLACES } from './trips.js';

const LONGEST_GAP = 10_000;  // a longer gap means the PC was asleep, so it doesn't count
const A_DAY = 0.5;           // hours at the PC until a day counts

/**
 * The steps to each thing, one after the other. `aDay` is how many hours of one day count.
 * `looks` says what has to be done before it looks different: which step, and how much of it.
 */
export const RARE = {
  lighthouse: { steps: [{ do: 'find', finds: PLACES.sea.finds }, { do: 'pieces', most: 5 }, { do: 'calm', most: 10, aDay: 2 }], looks: [[1, 1], [1, 5], [2, 10]] },
  arcade: { steps: [{ do: 'gaming', most: 100, aDay: 3 }], looks: [[0, 25], [0, 50], [0, 75], [0, 100]] },
  star: { steps: [{ do: 'find', finds: ['lights', 'hourglass', 'star'] }, { do: 'work', most: 30, aDay: 3 }], looks: [[0, 3], [1, 15], [1, 30]] },
  dragon: { steps: [{ do: 'find', finds: PLACES.nowhere.finds }, { do: 'days', most: 30 }], looks: [[0, 3], [1, 15], [1, 30]] },
  bell: { steps: [{ do: 'find', finds: PLACES.city.finds }, { do: 'friend', most: 1 }, { do: 'together', most: 5, aDay: 2 }], looks: [[0, 3], [2, 5]] },
};
export const RARE_IDS = Object.keys(RARE);
const COUNTED = ['pieces', 'calm', 'gaming', 'work', 'days', 'friend', 'together'];
const PER_DAY = ['calm', 'gaming', 'work', 'together', 'here'];
const WORK_ROOMS = ['office', 'lab', 'art'];

const mostOf = (step) => step.most ?? step.finds.length;
export const lastLook = (thing) => RARE[thing].looks.length;

// How far everything is, as one short text: a digit for each thing. 0 means that there is nothing to see yet
export const NO_RARE = '0'.repeat(RARE_IDS.length);
export const cleanRare = (code) => (typeof code === 'string' && code.length === RARE_IDS.length && RARE_IDS.every((thing, i) => /\d/.test(code[i]) && Number(code[i]) <= lastLook(thing)) ? code : NO_RARE);
export const lookOf = (code, thing) => Number(cleanRare(code)[RARE_IDS.indexOf(thing)]);
export const isDone = (code, thing) => lookOf(code, thing) === lastLook(thing);
export const doneIn = (code) => RARE_IDS.filter((thing) => isDone(code, thing));
export const withoutRare = (code, hidden) => RARE_IDS.map((thing) => (hidden.includes(thing) ? 0 : lookOf(code, thing))).join('');

/** Made-up things after so many weeks, for the examples. */
export const exampleRare = (weeks) => RARE_IDS.map((thing, i) => Math.min(lastLook(thing), Math.floor(weeks / (4 + i * 2)))).join('');

const count = (n, most) => (typeof n === 'number' && n >= 0 ? Math.min(n, most) : 0);
const dayOf = (now) => new Date(now).toLocaleDateString('sv');
const mostCounted = Object.fromEntries(Object.values(RARE).flatMap(({ steps }) => steps).filter((step) => step.most).map((step) => [step.do, step.most]));

/**
 * `saved` is whatever `save()` returned last time. The first time, the hours of gaming that the
 * building remembers count too, but no more of them than could have counted day by day.
 */
export function createRare(saved, life = null, now = Date.now()) {
  const before = saved || !life ? 0 : Math.min(life.hours.gaming, RARE.arcade.steps[0].aDay * (1 + Math.max(0, (Date.parse(dayOf(now)) - Date.parse(life.since)) / 86_400_000 || 0)));
  const counts = Object.fromEntries(COUNTED.map((kind) => [kind, count(saved ? saved.counts?.[kind] : kind === 'gaming' ? before : 0, mostCounted[kind])]));
  let day = typeof saved?.day === 'string' ? saved.day : '';
  let today = Object.fromEntries(PER_DAY.map((kind) => [kind, count(saved?.today?.[kind], 24)]));
  let finds = null, last = null;

  const have = (step) => (step.finds ? allFound(finds ?? '').filter((find) => step.finds.includes(find)).length : counts[step.do]);
  /** The step that a thing is at, or -1 when it is finished. */
  const stepOf = (thing) => RARE[thing].steps.findIndex((step) => have(step) < mostOf(step) - 1e-9);
  const lookNow = (thing) => {
    const at = stepOf(thing), { steps, looks } = RARE[thing];
    return looks.filter(([step, needed]) => at === -1 || step < at || (step === at && have(steps[step]) >= needed - 1e-9)).length;
  };
  const code = () => RARE_IDS.map(lookNow).join('');

  /** Adds to a step, but only if something is at that step now. */
  function add(kind, amount) {
    const step = RARE_IDS.map((thing) => RARE[thing].steps[stepOf(thing)]).find((one) => one?.do === kind);
    if (!step) return;
    const more = Math.min(amount, step.most - counts[kind], step.aDay ? Math.max(0, step.aDay - today[kind]) : Infinity);
    counts[kind] += more;
    if (step.aDay) today[kind] += more;
  }

  return {
    /** Called with every reading. Gives back what is new: a piece that was brought home, or a thing that looks different now. */
    step({ mood, here, room = null, hanging = false, travelled = [], friends = [], finds: found }, now = Date.now()) {
      const first = finds === null, time = last === null || now <= last || now - last > LONGEST_GAP ? 0 : (now - last) / 3_600_000;
      last = now;
      if (first) finds = found;
      const looked = code(), news = [];
      if (day !== dayOf(now)) { day = dayOf(now); today = Object.fromEntries(PER_DAY.map((kind) => [kind, 0])); }
      // A piece counts only for a trip that had nothing else left to find
      if (travelled.some(({ kind, to, find }) => kind === 'home' && to === 'sea' && !find)) {
        const pieces = counts.pieces;
        add('pieces', 1);
        if (counts.pieces > pieces) news.push({ kind: 'piece', have: counts.pieces, most: mostCounted.pieces });
      }
      finds = found;
      if (here && time) {
        if (mood === 'calm') add('calm', time);
        if (mood === 'gaming') add('gaming', time);
        if (mood === 'busy' || (mood !== 'gaming' && WORK_ROOMS.includes(room))) add('work', time);
        const early = today.here < A_DAY;
        today.here += time;
        if (early && today.here >= A_DAY) add('days', 1);
      }
      // Both halves of the bell have to be there, and then both of you
      const other = friends.filter((friend) => lookOf(friend.rare, 'bell') > 0);
      if (other.length) add('friend', 1);
      if (here && time && hanging && other.some((friend) => friend.hang && !friend.away && friend.mood !== 'off')) add('together', time);
      const looks = code();
      for (const thing of RARE_IDS) if (lookOf(looks, thing) > lookOf(looked, thing)) news.push({ kind: 'rare', thing, look: lookOf(looks, thing), done: isDone(looks, thing) });
      return news;
    },
    code,
    /** For your own window: every step, and how much of it is done. */
    view: () => ({ code: code(), things: Object.fromEntries(RARE_IDS.map((thing) => {
      const at = stepOf(thing);
      return [thing, { at, steps: RARE[thing].steps.map((step, i) => ({ most: mostOf(step), have: at === -1 || i < at ? mostOf(step) : i === at ? have(step) : 0, enough: i === at && step.aDay !== undefined && today[step.do] >= step.aDay - 1e-9 })) }];
    })) }),
    save: () => ({ v: 1, counts, day, today }),
  };
}

/**
 * What is new about your friends' things: somebody finished one, or came back while you both have
 * the bell. `known` is a map that remembers them from one time to the next.
 */
export function newsOfFriends(known, friends, mine) {
  const news = [];
  for (const { id, name, rare, mood } of friends) {
    const before = known.get(id), told = before?.told ?? new Set(doneIn(rare)), on = mood !== 'off';
    for (const thing of doneIn(rare)) if (!told.has(thing)) { told.add(thing); news.push({ kind: 'theirs', name, thing }); }
    if (before && !before.on && on && isDone(mine, 'bell') && isDone(rare, 'bell')) news.push({ kind: 'ring', name });
    known.set(id, { told, on });
  }
  return news;
}
