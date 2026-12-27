// The residents. They walk along the pavement in front of the buildings.
// A place on the street is one number: 0 is the corner, less than 0 is along the left road,
// more than 0 along the right one. `out` is 0 at a door and 1 on the pavement.

const DOOR_AT = 22;  // how far the walls stand from the middle of a building
const WALK_AT = 33;  // how far the line that people walk on does
const FRESH_MS = 60_000; // later than this, a visitor has already gone home

const SHIRTS = ['#d9705a', '#5fa8a0', '#e9c46a', '#8a7fc0', '#e8dcc8', '#7fa85f', '#d28aa8', '#5f86b8'];
const SKINS = ['#f0c8a0', '#d9a57c', '#a87452', '#7a5038'];
const HAIR = ['#3a2a2c', '#6b4630', '#c9a05c', '#2c2b38', '#a5553c'];

const random = (from, to) => from + Math.random() * (to - from);
const any = (list) => list[Math.floor(Math.random() * list.length)];

/** Ground coordinates of a place on the street. */
export function groundAt(s, out) {
  const deep = DOOR_AT + (WALK_AT - DOOR_AT) * out;
  return s < 0 ? [WALK_AT + s, deep] : [deep, WALK_AT - s];
}

export const doorsOf = ({ side, da, db }) => (side === 'right' ? [WALK_AT + 11 - db] : side === 'left' ? [da - WALK_AT + 14] : [14 - WALK_AT, WALK_AT + 11]);
const rangeOf = ({ side, da, db }) => (side === 'right' ? [WALK_AT - db - 36, WALK_AT - db + 36] : side === 'left' ? [da - WALK_AT - 36, da - WALK_AT + 36] : [-64, 64]);

/** Bigger buildings have more residents. Neighbours' streets would get crowded, so they show fewer. */
export const residentsIn = ({ side, shownFloors }) => (side === 'corner' ? Math.min(10, 2 + Math.floor(shownFloors / 4)) : Math.min(4, 2 + Math.floor(shownFloors / 10)));

export function createPeople({ reducedMotion }) {
  let people = [];
  const seen = new Set();     // visits that have been acted out, or were too old for it
  const onTheWay = new Set(); // gifts that are still being carried

  function newPerson(house) {
    const [from, to] = rangeOf(house);
    return {
      house, door: any(doorsOf(house)), shirt: any(SHIRTS), skin: any(SKINS), hair: any(HAIR), speed: 8, pace: random(0.85, 1.2),
      s: random(from, to), out: 1, plan: [], walking: false, act: null, carries: null, guest: false,
    };
  }

  const home = (p) => [{ s: p.door }, { out: 0 }];

  function whatNow(p) {
    const { mood } = p.house;
    if (p.guest) return null;
    if (p.out > 0 && p.out < 1) return [{ out: Math.round(p.out) }];
    if (mood === 'off' || mood === 'asleep') return p.out ? home(p) : [{ wait: 3 }];
    if (!p.out) return [{ wait: random(1, mood === 'busy' ? 3 : 7) }, { out: 1 }];
    const [from, to] = rangeOf(p.house);
    p.speed = mood === 'busy' ? 18 : 8;
    p.carries = mood === 'busy' ? 'bag' : null;
    if (mood === 'gaming') return Math.random() < 0.1 ? home(p) : [{ s: Math.max(from, Math.min(to, p.door + random(-26, 26))) }, { wait: random(5, 12), act: 'dance' }];
    if (Math.random() < (mood === 'busy' ? 0.35 : 0.2)) return home(p);
    return [{ s: random(from, to) }, { wait: mood === 'busy' ? 0.3 : random(1, 6) }];
  }

  function move(p, key, goal, step) {
    const left = goal - p[key];
    p.walking = Math.abs(left) > 0.01;
    p[key] = Math.abs(left) <= step ? goal : p[key] + Math.sign(left) * step;
    return p[key] === goal;
  }

  function live(p, dt) {
    if (p.wasMood !== p.house.mood) { p.wasMood = p.house.mood; if (!p.guest) { p.plan = []; p.act = null; } }
    if (!p.plan.length) {
      p.plan = whatNow(p) ?? [];
      if (!p.plan.length) { p.gone = true; return; }
    }
    const now = p.plan[0], pace = p.speed * p.pace * dt;
    let done;
    if ('s' in now) done = move(p, 's', now.s, pace);
    else if ('out' in now) done = move(p, 'out', now.out, pace / (WALK_AT - DOOR_AT));
    else { p.walking = false; p.act = now.act ?? null; done = (now.wait -= dt) <= 0; }
    if (!done) return;
    p.plan.shift();
    p.act = null;
    if (now.then) now.then();
  }

  /** Someone from one building walks over to another, knocks, and goes home again. */
  function sendVisitor(from, to, visit) {
    const p = newPerson(from), nearest = doorsOf(to).reduce((a, b) => (Math.abs(a - p.door) < Math.abs(b - p.door) ? a : b));
    if (visit.what !== 'knock') { p.carries = visit.what; onTheWay.add(visit.key); }
    Object.assign(p, { s: p.door, out: 0, speed: 26, guest: true });
    p.plan = [{ out: 1 }, { s: nearest }, { out: 0.3 }, { wait: 3, act: 'knock', then: () => { p.carries = null; onTheWay.delete(visit.key); } }, { out: 1 }, { s: p.door }, { out: 0 }];
    people.push(p);
  }

  return {
    /** Keeps the residents in step with the buildings, and starts new visits. */
    update(houses, visits) {
      people = people.filter((p) => houses.includes(p.house));
      for (const house of houses) {
        const mine = people.filter((p) => p.house === house && !p.guest), wanted = residentsIn(house);
        for (let i = mine.length; i < wanted; i++) people.push(newPerson(house));
        if (mine.length > wanted) people = people.filter((p) => !mine.slice(wanted).includes(p));
      }
      for (const visit of visits) {
        if (seen.has(visit.key)) continue;
        seen.add(visit.key);
        const from = houses.find((h) => h.id === visit.from), to = houses.find((h) => h.id === visit.to);
        if (from && to && !reducedMotion && Date.now() - visit.at < FRESH_MS) sendVisitor(from, to, visit);
      }
    },
    /** Has this gift reached the door yet? */
    delivered: (visit) => !onTheWay.has(visit.key),
    step(dt) {
      if (reducedMotion) return;
      for (const p of people) live(p, dt);
      if (people.some((p) => p.gone)) people = people.filter((p) => !p.gone);
    },
    /** Everyone who is outside, from back to front. */
    outside() {
      const quiet = (p) => p.house.mood === 'asleep' || p.house.mood === 'off';
      return people.filter((p) => (reducedMotion ? !quiet(p) : p.out > 0)).map((p) => {
        const [a, b] = groundAt(p.s, p.out);
        return { ...p, a, b };
      }).sort((p, q) => p.a + p.b - q.a - q.b);
    },
  };
}
