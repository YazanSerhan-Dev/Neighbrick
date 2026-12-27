// Decides where everybody in the room is and which movement comes next. It knows nothing about pictures.
// A movement is called "place/what", and "place/a>b" is the way from a to b. public/room has a film of each.

const WAY_OUT = { corner: 'out', home: 'door' };
const HALLWAY = 18;            // pictures that somebody needs to get from one door to the other
const CROSSING = ['hub', 'door'];

/** What somebody wants, from the little that is known about them. */
export function wishOf({ mood, doing }) {
  if (mood === 'off') return 'gone';
  if (mood === 'asleep') return 'nap';
  if (doing === 'arcade' || (!doing && mood === 'gaming')) return 'game';
  if (doing === 'cinema') return 'sofa';
  if (doing === 'band') return 'dance';
  return ['lab', 'office'].includes(doing) || (!doing && mood === 'busy') ? 'type' : 'desk';
}

const SEATS = { game: ['game0', 'game1'], sofa: ['sofa0', 'sofa1'], dance: ['dance0', 'dance1'] };
const partOf = (spot) => spot.replace('game', 'sofa'); // playing and watching happen on the same sofa

/**
 * Gives everyone a place. Two people fit on the sofa and two can dance. Whoever comes later stays at
 * their own desk. `before` is what this gave back last time, so nobody loses a seat.
 */
export function seatsFor(wishes, before = new Map()) {
  const taken = new Map(), seats = new Map();
  const free = (spot) => !taken.has(partOf(spot));
  const sit = (id, spot) => { taken.set(partOf(spot), id); seats.set(id, { place: 'home', spot }); };
  const guests = [...wishes].filter(([, wish]) => SEATS[wish]);
  for (const [id, wish] of guests) {
    const old = before.get(id);
    const same = old?.place === 'home' && SEATS[wish].find((spot) => partOf(spot) === partOf(old.spot));
    if (same && free(same)) sit(id, same);
  }
  for (const [id, wish] of guests) if (!seats.has(id)) { const spot = SEATS[wish].find(free); if (spot) sit(id, spot); }
  for (const [id, wish] of wishes) if (!seats.has(id)) seats.set(id, wish === 'gone' ? null : { place: 'corner', spot: SEATS[wish] ? 'desk' : wish });
  return seats;
}

/** Everyone gets a different person if possible. The outcome is the same on every PC of the street. */
export function castOf(people, count) {
  const cast = new Map(), taken = new Set();
  for (const { id, person } of people) if (person !== null && person !== undefined) { cast.set(id, person); taken.add(person); }
  for (const { id } of [...people].sort((a, b) => (String(a.id) < String(b.id) ? -1 : 1))) {
    if (cast.has(id)) continue;
    let person = (parseInt(String(id ?? '').slice(0, 8), 16) || 0) % count;
    for (let i = 0; i < count && taken.has(person); i++) person = (person + 1) % count;
    cast.set(id, person); taken.add(person);
  }
  return cast;
}

/** Only one person at a time crosses the living room, so nobody walks through anybody. */
export function createWalkway() {
  let by = null;
  return { take: (who) => { if (by === null || by === who) { by = who; return true; } return false; }, leave: (who) => { if (by === who) by = null; }, get by() { return by; } };
}

/** `clips` says for each movement how many pictures it has and whether it can go on forever. */
export function createActor(id, clips, walkway, random = Math.random) {
  const names = Object.keys(clips);
  let at = null;       // { place, spot }, or null when they are not at home
  let goal = null;
  let clip = null, i = 0, pause = 0, plain = 0;

  function firstStep(place, from, to) {
    const queue = [[from, null]], seen = new Set([from]);
    while (queue.length) {
      const [spot, first] = queue.shift();
      if (spot === to) return first;
      for (const name of names) {
        const [where, way] = name.split('/'), [a, b] = way.split('>');
        if (where !== place || a !== spot || !b || seen.has(b)) continue;
        seen.add(b);
        queue.push([b, first ?? name]);
      }
    }
    return null;
  }
  const rest = () => { // go on with what they are doing, now and then with something special in it
    const name = `${at.place}/${at.spot}`, special = `${name}!`;
    plain = clips[special] && plain > 0 && random() < 0.45 ? 0 : plain + 1;
    return plain === 0 ? special : name;
  };
  const crossing = (name) => name.startsWith('home/') && name.split('/')[1].split('>').some((s) => CROSSING.includes(s));

  function decide() {
    if (at === null) {
      if (goal === null) return null;
      // Coming back from outside, or from the hallway between two doors
      if (goal.place === 'home' && !walkway.take(id)) return null;
      at = { place: goal.place, spot: WAY_OUT[goal.place] };
    }
    const target = goal?.place === at.place ? goal.spot : WAY_OUT[at.place];
    if (at.spot === target) {
      if (target !== WAY_OUT[at.place]) { walkway.leave(id); return rest(); }
      // At the door, on the way to the other place or out of the house
      walkway.leave(id);
      at = null; pause = HALLWAY;
      return null;
    }
    const step = firstStep(at.place, at.spot, target);
    if (!step) { at.spot = target; return rest(); } // there is no such way, so just be there
    const leavesForHome = at.place === 'corner' && goal?.place === 'home' && step.endsWith('>out');
    if ((crossing(step) || leavesForHome) && !walkway.take(id)) return rest();
    return step;
  }

  return {
    id,
    /** Where they should be. The first time they are there at once. */
    go(next, atOnce = false) {
      goal = next;
      if (atOnce) { walkway.leave(id); at = next && { ...next }; clip = null; i = 0; pause = 0; }
    },
    /** The next picture to show: which movement, and which picture of it. Null when they are nowhere to be seen. */
    next() {
      if (clip && i < clips[clip].n) return { clip, i: i++ };
      if (clip) { const way = clip.split('/')[1].split('>'); if (way[1]) at.spot = way[1]; clip = null; }
      if (pause > 0) { pause--; return null; }
      clip = decide(); i = 0;
      return clip ? { clip, i: i++ } : null;
    },
    /** Starts the movement again from its first picture, for when a picture got lost. */
    again() { i = 0; },
    leave() { walkway.leave(id); },
    get at() { return at && { ...at }; },
    /** Gone for good: neither here nor on the way. */
    get away() { return at === null && goal === null && clip === null; },
  };
}
