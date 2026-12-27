import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanRare, createRare, doneIn, exampleRare, isDone, lastLook, lookOf, newsOfFriends, NO_RARE, RARE, RARE_IDS, withoutRare } from '../lib/rare.js';
import { ALL_FINDS, NO_FINDS, PLACES, toCode } from '../lib/trips.js';

const NOON = Date.parse('2030-05-01T12:00:00'), DAY = 86_400_000, HOUR = 3_600_000;
const ALL = toCode(ALL_FINDS), SEA = toCode(PLACES.sea.finds);

/** So many hours at the PC on one day. Every reading is five seconds after the one before. */
function sit(rare, day, hours, reading) {
  const news = [];
  let now = NOON + day * DAY;
  rare.step({ mood: 'calm', here: true, finds: NO_FINDS, ...reading }, now);
  for (let i = 0; i < Math.round(hours * 720); i++) news.push(...rare.step({ mood: 'calm', here: true, finds: NO_FINDS, ...reading }, now += 5000));
  return news;
}
const at = (rare, thing) => rare.view().things[thing];

test('nobody starts with anything', () => {
  const rare = createRare(null);
  assert.deepEqual(rare.step({ mood: 'calm', here: true, finds: NO_FINDS }, NOON), []);
  assert.equal(rare.code(), NO_RARE);
  assert.equal(at(rare, 'arcade').at, 0);
});

test('the golden arcade machine takes 100 hours, and at most three on one day', () => {
  const rare = createRare(null), seen = [];
  sit(rare, 0, 5, { mood: 'gaming' });
  assert.ok(Math.abs(at(rare, 'arcade').steps[0].have - 3) < 0.01, 'only three of the five hours count');
  assert.equal(at(rare, 'arcade').steps[0].enough, true);
  let day = 1;
  for (; !isDone(rare.code(), 'arcade') && day < 60; day++) seen.push(...sit(rare, day, 3.1, { mood: 'gaming' }));
  assert.equal(day, 34);
  assert.deepEqual(seen.map(({ thing, look, done }) => [thing, look, done]), [['arcade', 1, false], ['arcade', 2, false], ['arcade', 3, false], ['arcade', 4, true]]);
  assert.equal(at(rare, 'arcade').at, -1);
});

test('nothing grows while you are away, or while the PC sleeps', () => {
  const rare = createRare(null);
  sit(rare, 0, 2, { mood: 'gaming', here: false });
  rare.step({ mood: 'gaming', here: true, finds: NO_FINDS }, NOON + DAY);
  rare.step({ mood: 'gaming', here: true, finds: NO_FINDS }, NOON + DAY + HOUR);
  assert.equal(at(rare, 'arcade').steps[0].have, 0);
});

test('the lighthouse: everything from the sea, then five pieces, then ten calm hours', () => {
  const rare = createRare(null), home = (find) => [{ kind: 'home', to: 'sea', who: [0, 1], find }];
  const back = (n, find, finds) => rare.step({ mood: 'calm', here: true, finds, travelled: home(find) }, NOON + n * 60_000);
  assert.deepEqual(back(1, 'shell', toCode(['shell'])), []);
  assert.deepEqual(back(2, 'octopus', SEA), [], 'the last find is not a piece as well');
  sit(rare, 1, 3, { finds: SEA });
  assert.equal(at(rare, 'lighthouse').steps[2].have, 0, 'calm hours count only once all pieces are there');
  const news = [3000, 3001, 3002, 3003, 3004].map((n) => back(n, null, SEA));
  assert.deepEqual(news[0], [{ kind: 'piece', have: 1, most: 5 }, { kind: 'rare', thing: 'lighthouse', look: 1, done: false }]);
  assert.deepEqual(news[4], [{ kind: 'piece', have: 5, most: 5 }, { kind: 'rare', thing: 'lighthouse', look: 2, done: false }]);
  assert.deepEqual(back(3005, null, SEA), [], 'there are only five');
  for (let day = 4; day < 9; day++) { assert.equal(isDone(rare.code(), 'lighthouse'), false); sit(rare, day, 3, { finds: SEA }); }
  assert.equal(isDone(rare.code(), 'lighthouse'), true);
});

test('the star machine needs its three finds and then real work', () => {
  const finds = toCode(['lights', 'hourglass', 'star']), rare = createRare(null);
  sit(rare, 0, 1, { room: 'lab' });
  assert.equal(at(rare, 'star').steps[1].have, 0);
  const news = sit(rare, 1, 1, { room: 'library', finds });
  assert.deepEqual(news, [], 'what was already there when the app starts is no news');
  assert.equal(lookOf(rare.code(), 'star'), 1);
  assert.equal(at(rare, 'star').steps[1].have, 0, 'browsing is not work');
  sit(rare, 2, 1, { room: 'lab', finds });
  sit(rare, 3, 1, { mood: 'busy', finds });
  sit(rare, 4, 1, { mood: 'gaming', room: 'lab', finds });
  assert.ok(Math.abs(at(rare, 'star').steps[1].have - 2) < 0.01);
});

test('the dragon hatches after 30 different days, and a day off costs nothing', () => {
  const finds = toCode(PLACES.nowhere.finds), rare = createRare(null);
  sit(rare, 0, 0.4, { finds });
  assert.equal(at(rare, 'dragon').steps[1].have, 0, 'a short look is not a day');
  sit(rare, 1, 4, { finds });
  assert.equal(at(rare, 'dragon').steps[1].have, 1, 'a long day is still one day');
  for (let i = 0; i < 28; i++) sit(rare, 2 + i * 3, 0.6, { finds });
  assert.equal(lookOf(rare.code(), 'dragon'), 2);
  assert.deepEqual(sit(rare, 200, 0.6, { finds }), [{ kind: 'rare', thing: 'dragon', look: 3, done: true }]);
});

test('nobody gets the twin bell alone', () => {
  const finds = toCode(PLACES.city.finds), rare = createRare(null), friend = { rare: '00001', hang: true, away: false, mood: 'calm' };
  sit(rare, 0, 3, { finds, hanging: true });
  sit(rare, 1, 3, { finds, hanging: true, friends: [{ ...friend, rare: NO_RARE }] });
  assert.equal(at(rare, 'bell').at, 1);
  for (const missing of [{ hang: false }, { away: true }, { mood: 'off' }]) sit(rare, 2, 1, { finds, hanging: true, friends: [{ ...friend, ...missing }] });
  sit(rare, 2, 1, { finds, hanging: false, friends: [friend] });
  assert.deepEqual([at(rare, 'bell').at, at(rare, 'bell').steps[2].have], [2, 0], 'they have the other half, but you were never there together');
  for (const day of [3, 4, 5]) sit(rare, day, 3, { finds, hanging: true, friends: [friend] });
  assert.equal(isDone(rare.code(), 'bell'), true);
  assert.equal(isDone(createRare(JSON.parse(JSON.stringify(rare.save()))).code(), 'bell'), false, 'without the finds there is no bell');
});

test('it goes on where it stopped, also in the middle of a day', () => {
  const rare = createRare(null);
  sit(rare, 0, 2, { mood: 'gaming' });
  const again = createRare(JSON.parse(JSON.stringify(rare.save())));
  sit(again, 0.1, 2, { mood: 'gaming' });
  assert.ok(Math.abs(at(again, 'arcade').steps[0].have - 3) < 0.01);
});

test('hours from before count once, and only as many as could have counted', () => {
  const life = { hours: { gaming: 40 }, since: '2030-04-28' };
  // Four days, whatever the time of day and wherever you live
  for (const time of ['00:05', '12:00', '23:55']) assert.equal(at(createRare(null, life, Date.parse(`2030-05-01T${time}:00`)), 'arcade').steps[0].have, 12, time);
  assert.equal(at(createRare(null, { ...life, hours: { gaming: 2 } }, NOON), 'arcade').steps[0].have, 2);
  assert.equal(at(createRare({ counts: { gaming: 1 } }, life, NOON), 'arcade').steps[0].have, 1);
  assert.equal(at(createRare(null, { ...life, since: 'long ago' }, NOON), 'arcade').steps[0].have, 3);
});

test('a broken file or a strange message gives nobody anything', () => {
  for (const saved of [{}, { counts: null }, { counts: { gaming: 'many', days: -3, pieces: NaN }, today: 7, day: 5 }]) assert.equal(createRare(saved).code(), NO_RARE);
  const greedy = createRare({ counts: { gaming: 1e9, friend: 99 } });
  assert.equal(at(greedy, 'arcade').steps[0].have, 100);
  for (const code of [null, 34332, '3433', '343321', '44444', '3433x', '3 332', { length: 5 }]) assert.equal(cleanRare(code), NO_RARE);
  const all = RARE_IDS.map(lastLook).join('');
  assert.equal(all, '34332');
  assert.equal(cleanRare(all), all);
  assert.deepEqual(doneIn(all), RARE_IDS);
  assert.equal(withoutRare(all, ['arcade', 'bell']), '30330');
  assert.equal(cleanRare(exampleRare(52)), all);
  for (const { steps, looks } of Object.values(RARE)) assert.equal(looks.at(-1)[1], steps.at(-1).most, 'the last look comes with the last step');
});

test('with all finds from before, everything starts at its next step', () => {
  const rare = createRare(null);
  assert.deepEqual(rare.step({ mood: 'calm', here: true, finds: ALL }, NOON), []);
  assert.equal(rare.code(), '00111');
});

test('you hear once when a friend finishes something, and the bell when they come back', () => {
  const known = new Map(), leo = { id: 'a', name: 'Leo', mood: 'calm', rare: '34000' }, mine = '00002';
  assert.deepEqual(newsOfFriends(known, [leo], mine), [], 'what they already had is no news');
  assert.deepEqual(newsOfFriends(known, [{ ...leo, rare: '34302' }], mine), [{ kind: 'theirs', name: 'Leo', thing: 'star' }, { kind: 'theirs', name: 'Leo', thing: 'bell' }]);
  assert.deepEqual(newsOfFriends(known, [{ ...leo, rare: '04302' }], mine), []);
  assert.deepEqual(newsOfFriends(known, [{ ...leo, rare: '34302', mood: 'off' }], mine), [], 'taken down and put up again');
  assert.deepEqual(newsOfFriends(known, [{ ...leo, rare: '34302' }], NO_RARE), []);
  newsOfFriends(known, [{ ...leo, rare: '34302', mood: 'off' }], mine);
  assert.deepEqual(newsOfFriends(known, [{ ...leo, rare: '34302' }], mine), [{ kind: 'ring', name: 'Leo' }]);
});
