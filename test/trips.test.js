import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openTrips } from '../desktop/life-file.js';
import { planOf, cleanRooms, UNITS } from '../lib/rooms.js';
import { ALL_FINDS, allFound, cleanFinds, createTrips, exampleFinds, foundAt, NO_FINDS, PACKING_MS, PLACE_IDS, PLACES, placesOpen, residentsInside, REST_MS, stageOf, toCode } from '../lib/trips.js';
import { describeRoom, diaryOf, FIND_WORDS, PLACE_NAMES, residentName, tripNews } from '../public/words.js';

const HOUR = 3_600_000, START = 1_800_000_000_000;
const here = { here: true, floors: 5 }, away = { here: false, floors: 5 };
/** The same "chance" every time. */
function dice(seed = 1) { let n = seed; return () => { n = (n * 16807) % 2147483647; return n / 2147483647; }; }
const kinds = (news) => news.map(({ kind }) => kind);

test('they pack, leave by themselves, and come home with something', () => {
  const trips = createTrips(null, dice());
  let now = START;
  const [packing] = trips.step(here, now);
  assert.equal(packing.kind, 'packing');
  assert.deepEqual(trips.step(here, now + PACKING_MS - 1000), []);
  const [left] = trips.step(here, now += PACKING_MS);
  assert.deepEqual([left.kind, left.who], ['left', packing.who]);
  const { trip } = trips.view(), long = trip.back - trip.left;
  assert.ok(long >= PLACES[trip.to].hours * HOUR * 0.9 && long <= PLACES[trip.to].hours * HOUR * 1.1);
  assert.deepEqual(trips.step(here, trip.back - 1), []);
  // Nobody is there, so they wait with coming home
  assert.deepEqual(trips.step(away, trip.back + 5 * HOUR), []);
  const [home] = trips.step(here, now = trip.back + 6 * HOUR);
  assert.deepEqual([home.kind, home.to, home.who], ['home', trip.to, trip.who]);
  assert.ok(PLACES[trip.to].finds.includes(home.find));
  assert.deepEqual(allFound(trips.view().finds), [home.find]);
  // Then they rest, and two others go
  assert.deepEqual(trips.step(here, now + REST_MS - PACKING_MS - 1000), []);
  const [again] = trips.step(here, now + REST_MS - PACKING_MS);
  assert.equal(again.kind, 'packing');
  assert.ok(again.who.every((i) => !trip.who.includes(i)));
});

test('you decide where to, but only to places on the map', () => {
  const trips = createTrips(null, dice(5));
  assert.equal(trips.leave(START), null); // nobody is ready yet
  trips.step(here, START);
  trips.wishFor('city');
  assert.equal(trips.view().wish, null);
  trips.wishFor('__proto__');
  assert.equal(trips.view().wish, null);
  trips.wishFor('forest');
  assert.equal(trips.leave(START).to, 'forest');
  assert.equal(trips.leave(START), null); // they are gone already
  assert.equal(trips.view().wish, null);
});

test('they stay home when they may not leave by themselves', () => {
  const trips = createTrips(null, dice());
  trips.mayLeaveAlone(false);
  for (let t = 0; t < 40 * HOUR; t += HOUR / 4) assert.deepEqual(trips.step(here, START + t), []);
  assert.equal(trips.leave(START + 40 * HOUR).kind, 'left');
});

test('after 18 trips everything is found, never twice, and the map opens step by step', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const trips = createTrips(null, dice(seed)), found = [], opened = [];
    let now = START, count = 0;
    while (found.length < ALL_FINDS.length) {
      trips.step(here, now += HOUR);
      trips.leave(now);
      const { trip } = trips.view();
      assert.ok(placesOpen(count, trips.view().finds).includes(trip.to));
      const news = trips.step(here, now = trip.back);
      found.push(news[0].find);
      opened.push(...news.slice(1).map(({ to }) => to));
      assert.ok(++count <= ALL_FINDS.length, 'every trip brings something new while there is something left');
    }
    assert.deepEqual([...found].sort(), [...ALL_FINDS].sort());
    assert.deepEqual([...opened].sort(), PLACE_IDS.filter((place) => PLACES[place].after !== 0).sort());
    assert.equal(opened.at(-1), 'nowhere');
    // They keep going, they just come back with empty hands
    trips.step(here, now += HOUR); trips.leave(now);
    assert.equal(trips.step(here, trips.view().trip.back)[0].find, null);
    assert.equal(allFound(trips.view().finds).length, ALL_FINDS.length);
  }
});

test('a clock that is set back does not keep them away for years', () => {
  const trips = createTrips(null, dice());
  trips.step(here, START);
  trips.leave(START);
  const { trip } = trips.view(), long = trip.back - trip.left, earlier = START - 400 * 24 * HOUR;
  trips.step(here, earlier);
  assert.equal(trips.view().trip.back, earlier + long);
  assert.equal(trips.step(here, earlier + long)[0].kind, 'home');
  trips.step(here, START - 900 * 24 * HOUR);
  assert.ok(trips.view().leaveAt <= START - 900 * 24 * HOUR + REST_MS);
});

test('a trip goes on while the app is closed, and nonsense in the file counts as nothing', (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'trips-')), file = join(folder, 'trips.json');
  t.after(() => rmSync(folder, { recursive: true }));
  const first = openTrips(file);
  first.step(here, START); first.wishFor('sea'); first.leave(START); first.keep();
  const saved = JSON.parse(readFileSync(file, 'utf8'));
  assert.deepEqual(Object.keys(saved).sort(), ['alone', 'crew', 'done', 'finds', 'leaveAt', 'next', 'trip', 'v', 'wish']);
  assert.deepEqual(Object.keys(saved.trip).sort(), ['back', 'left', 'to', 'who']);
  const second = openTrips(file);
  assert.deepEqual([second.view().trip, second.view().crew], [first.view().trip, first.view().crew]);
  assert.equal(second.step(here, START + 90 * HOUR)[0].kind, 'home');
  second.keep();
  assert.equal(allFound(openTrips(file).view().finds).length, 1);

  const odd = createTrips({ crew: 'x', done: -3, finds: '9<b>', wish: 'constructor', leaveAt: 'soon', next: [1, 1], trip: { to: 'sea', who: [0, 1], left: START, back: START + 999 * HOUR } }).view();
  assert.deepEqual([odd.done, odd.finds, odd.wish, odd.next, odd.trip, odd.leaveAt], [0, NO_FINDS, null, null, null, 0]);
  assert.ok(Number.isInteger(odd.crew));
  t.mock.method(console, 'error', () => {});
  writeFileSync(file, '{"finds": "31');
  assert.equal(openTrips(file).view().finds, NO_FINDS);
  assert.ok(readdirSync(folder).some((name) => name.includes('unreadable')));
});

test('finds fit in one short text and come out of it again', () => {
  for (const find of ALL_FINDS) assert.deepEqual(allFound(toCode([find])), [find]);
  assert.equal(toCode(ALL_FINDS), '7'.repeat(PLACE_IDS.length));
  for (const bad of [null, 5, '777', '7777777', '88888a', '٧٧٧٧٧٧', { length: 6 }]) assert.equal(cleanFinds(bad), NO_FINDS);
  assert.equal(cleanFinds('701234'), '701234');
  assert.equal(allFound(exampleFinds(52)).length, ALL_FINDS.length);
  assert.equal(exampleFinds(0), NO_FINDS);
});

test('the stages of a trip', () => {
  const trip = { to: 'desert', left: START, back: START + 100 }, at = (n) => { const { part, around } = stageOf(trip, START + n); return `${part} ${around}`; };
  assert.deepEqual([0, 20, 50, 80, 99, 500].map(at), ['going country', 'going desert', 'there desert', 'returning desert', 'returning country', 'returning country']);
});

test('the museum has a wall for every place that something came from', () => {
  for (let n = 0; n <= PLACE_IDS.length; n++) {
    const plan = planOf(cleanRooms({ library: 2, band: 1 }), PLACE_IDS.slice(0, n)), halls = plan.flatMap(({ rooms }) => rooms).filter(({ room }) => room === 'museum');
    assert.deepEqual(halls.map(({ where }) => where), PLACE_IDS.slice(0, n));
    for (const { rooms } of plan) assert.equal(rooms.reduce((sum, { units }) => sum + units, 0), UNITS);
    assert.equal(plan.at(-1).rooms[0].room, 'attic');
    assert.deepEqual(plan.map(({ floor }) => floor), plan.map((_storey, i) => i - 1));
  }
});

test('everybody has a name of their own, and everything has words', () => {
  for (const crew of [0, 1, 23, 14_567, 999_999]) assert.equal(new Set(Array.from({ length: residentsInside(34) }, (_, i) => residentName(crew, i))).size, 10);
  for (const place of PLACE_IDS) {
    assert.ok(PLACE_NAMES[place]);
    const lines = diaryOf({ to: place, who: [0, 1] }, 'returning', 3);
    assert.equal(lines.length, 3);
    assert.ok(lines.every((line) => line && !/[{}]|undefined/.test(line)));
    assert.equal(diaryOf({ to: place, who: [0, 1] }, 'going', 3).length, 1);
  }
  for (const find of ALL_FINDS) assert.ok(FIND_WORDS[find]?.every(Boolean), find);
  const [a, b] = [residentName(3, 0), residentName(3, 1)];
  assert.equal(tripNews({ kind: 'home', to: 'sea', who: [0, 1], find: 'shell' }, 3), `${a} and ${b} are back, with a humming shell`);
  assert.equal(tripNews({ kind: 'home', to: 'sea', who: [0, 1], find: null }, 3), `${a} and ${b} are back from the sea`);
  assert.equal(tripNews({ kind: 'map', to: 'mountains' }, 3), 'New on the map: the mountains');
  assert.equal(describeRoom({ room: 'museum', where: 'sea', find: 'shell', own: true }).who, 'A humming shell');
  assert.deepEqual(describeRoom({ room: 'museum', where: 'sea', own: true }), { who: 'Museum', what: 'things from the sea' });
  // Visitors don't get to know who lives there
  assert.equal(describeRoom({ room: 'resident', own: false, crew: 3, i: 0, act: 'read' }).who, 'A resident');
  assert.deepEqual(foundAt('300000', 'sea'), ['shell', 'bottle']);
});
