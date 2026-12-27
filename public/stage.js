// Decides where everybody in the room is and which movement comes next. It knows nothing about pictures.
// A movement is called "place/what", and "place/a>b" is the way from a to b. public/room has a film of each.

const WAY_OUT = { corner: 'out', home: 'door' };
const HALLWAY = 18;            // pictures that somebody needs to get from one door to the other
const CROSSING = ['hub', 'door'];

/** What brings somebody to the living room, even if they don't hang out there: a game, a film or music. */
export const pullOf = ({ mood, doing }) => (doing === 'arcade' || (!doing && mood === 'gaming') ? 'game' : { cinema: 'sofa', band: 'dance' }[doing] ?? null);

/**
 * What somebody wants, from the little that is known about them. `hang` says that they came over to be with
 * the others, and `stay` that they went back to their desk, so nothing takes them away from it.
 */
export function wishOf({ mood, doing, hang, stay, away }) {
  if (mood === 'off') return 'gone';
  if (mood === 'asleep' || away) return 'nap'; // a PC can work hard without anybody there
  const pull = pullOf({ mood, doing });
  if (pull && (hang || !stay)) return pull;
  // A busy PC alone doesn't bring the laptop out: it can be rendering while its owner just talks
  if (hang) return ['lab', 'office', 'art'].includes(doing) ? 'hangWork' : ['library', 'radio'].includes(doing) ? 'hangPhone' : 'hang';
  return ['lab', 'office'].includes(doing) || (!doing && mood === 'busy') ? 'type' : 'desk';
}

// The first free one is taken. The sofa comes late, so that there is still a seat for whoever wants to play
const HANG = ['chair', 'sofa1', 'win1', 'win0', 'deck', 'sofa0', 'rug'];
const SITTING = ['chair', 'sofa1', 'sofa0', 'rug']; // where there are knees for a laptop
const SEATS = { game: ['game0', 'game1'], sofa: ['sofa0', 'sofa1'], dance: ['dance0', 'dance1'], hang: HANG, hangPhone: HANG, hangWork: SITTING };
const partOf = (spot) => spot.replace('game', 'sofa').replace(/Work|Phone/, ''); // playing and watching happen on the same sofa

/**
 * Gives everyone a place. Two people fit on the sofa and two can dance. Whoever comes later stays at
 * their own desk, or somewhere else in the living room if they are in `hanging`. There is a place for
 * seven. `before` is what this gave back last time, so nobody loses a seat.
 */
export function seatsFor(wishes, before = new Map(), hanging = new Set()) {
  const taken = new Map(), seats = new Map();
  // Whoever sits on the rug is in the way of the dancers. They get up for them, because there is always another place then
  const free = (spot) => !taken.has(partOf(spot)) && !(spot === 'rug' && SEATS.dance.some((d) => taken.has(d)));
  const sit = (id, spot) => { taken.set(partOf(spot), id); seats.set(id, { place: 'home', spot }); };
  const guests = [...wishes].filter(([, wish]) => SEATS[wish]);
  const keep = (id, spots) => {
    const old = before.get(id), same = old?.place === 'home' && spots.find((spot) => partOf(spot) === partOf(old.spot));
    if (same && !seats.has(id) && free(same)) sit(id, same);
  };
  const find = (id, spots) => { const spot = !seats.has(id) && spots.find(free); if (spot) sit(id, spot); };
  for (const [id, wish] of guests) keep(id, SEATS[wish].filter((spot) => spot !== 'rug'));
  for (const [id, wish] of guests) if (!wish.startsWith('hang')) find(id, SEATS[wish]);
  const others = guests.filter(([id, wish]) => wish.startsWith('hang') || hanging.has(id));
  for (const [id, wish] of others) if (wish !== 'hangWork') keep(id, HANG);
  // Whoever stands with a laptop sits down as soon as there is a seat
  for (const [id, wish] of others) if (wish === 'hangWork') { keep(id, SITTING); find(id, SITTING); keep(id, HANG); }
  for (const [id] of others) find(id, HANG);
  for (const [id, wish] of others) {
    const seat = seats.get(id), tool = wish === 'hangPhone' ? 'Phone' : wish === 'hangWork' && SITTING.includes(seat?.spot) ? 'Work' : '';
    if (tool) seat.spot += tool;
  }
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
  let speaks = null;   // whether they say something, or null when nobody can know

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
    // Somebody who just sits there moves the mouth only if there is a voice to it
    if (speaks !== null && clips[special] && HANG.includes(at.spot.replace(/Work|Phone/, ''))) return speaks ? special : name;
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
    /** True while they are saying something, false when their microphone is quiet, null when they aren't on the line. */
    speak(does) { speaks = does; },
    /** Starts the movement again from its first picture, for when a picture got lost. */
    again() { i = 0; },
    leave() { walkway.leave(id); },
    get at() { return at && { ...at }; },
    /** Gone for good: neither here nor on the way. */
    get away() { return at === null && goal === null && clip === null; },
  };
}
