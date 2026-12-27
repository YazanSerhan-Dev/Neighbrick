import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { cleanDesk, cleanPerson, cleanShows, createDoing, createShowing, deskOf, kindsOf, MOST_SCREENS, PEOPLE, PLAIN_DESK, screensOf, toShows } from '../lib/desk.js';
import { castOf, createActor, createWalkway, pullOf, seatsFor, wishOf } from '../public/stage.js';
import { placeScreens, screenDrawer } from '../public/screens.js';
import { houseFor } from '../public/house.js';
import { describeDesk, describeDoing, PEOPLE_NAMES } from '../public/words.js';

const screens = (...list) => list.map(([x, y, width, height, internal = false], id) => ({ id, internal, bounds: { x, y, width, height } }));

test('a desk has the screens the PC really has, in the order they stand', () => {
  const three = deskOf(screens([0, 0, 2560, 1440], [2560, 232, 600, 1024], [-1440, -557, 1440, 2560]), 0);
  assert.deepEqual(three, { screens: [[11, 4, 20, 11], [31, 6, 5, 8], [0, 0, 11, 20]], laptop: false, tower: true });
  const placed = placeScreens(three), [main, small, tall] = [0, 1, 2].map((i) => placed.find((s) => s.at === i));
  assert.ok(tall.x < main.x && main.x < small.x, 'from left to right like on the real desk');
  assert.ok(tall.h > tall.w && small.h > small.w && main.w > main.h, 'turned like the real ones');
  assert.ok(small.w < main.w / 3 && tall.h > main.h * 1.5, 'as big as the real ones');
  assert.equal(deskOf(screens([0, 0, 1920, 1080], [1920, 0, 1920, 1080]), 0).screens.length, 2);
  assert.equal(deskOf(screens([0, 0, 1920, 1080], [1920, 0, 1920, 1080]), 1).screens[0][0], 15, 'the main screen comes first');
  assert.deepEqual(deskOf([], 0), PLAIN_DESK);
});

test('a laptop is drawn as a laptop, with its own screen first', () => {
  assert.deepEqual(deskOf(screens([0, 0, 1536, 864]), 0, 80), { screens: [[0, 0, 12, 7]], laptop: true, tower: false });
  const both = deskOf(screens([0, 0, 1920, 1080], [200, 1080, 1536, 864, true]), 0, 80);
  assert.equal(both.laptop, true);
  assert.deepEqual(both.screens[0].slice(2), [12, 7]);
  // A closed laptop with two screens on it has no tower either
  assert.deepEqual([deskOf(screens([0, 0, 1920, 1080], [1920, 0, 1920, 1080]), 0, 80)].map((d) => [d.laptop, d.tower]), [[false, false]]);
});

test('whatever comes in as a desk is checked, and every desk fits on the table', () => {
  for (const bad of [null, 5, 'x', {}, { screens: [] }, { screens: [[0, 0, 15]] }, { screens: [[0, 0, 15, 8.5]] }, { screens: [[0, 0, 999, 8]] }, { screens: [[-1, 0, 15, 8]] }, { screens: Array(MOST_SCREENS + 1).fill([0, 0, 15, 8]) }, { screens: [[0, 0, '15', 8]] }]) assert.equal(cleanDesk(bad), null);
  assert.deepEqual(cleanDesk({ screens: [[3, 2, 15, 8]], laptop: 'yes', app: 'secret' }), { screens: [[0, 0, 15, 8]], laptop: false, tower: true });
  const odd = [screens([0, 0, 640, 480]), screens([0, 0, 7680, 4320]), screens([0, 0, 5120, 1440], [0, -1440, 5120, 1440]), screens(...Array.from({ length: 9 }, (_, i) => [i * 1920, 0, 1920, 1080])), screens([0, 0, 1080, 1920], [1080, 0, 1080, 1920], [2160, 0, 1080, 1920])];
  for (const set of odd) for (const battery of [null, 50]) {
    const desk = deskOf(set, 0, battery);
    assert.deepEqual(cleanDesk(desk), desk);
    for (const s of placeScreens(desk)) {
      assert.ok(Math.abs(s.x) + s.w / 2 < 0.86, `sticks out: ${s.x} ${s.w}`);
      assert.ok(s.y - s.h / 2 > 0.75 && s.y + s.h / 2 < 1.95, `too high or in the table: ${s.y} ${s.h}`);
      assert.ok(Object.values(s).every((v) => typeof v !== 'number' || Number.isFinite(v)));
    }
  }
  assert.deepEqual([0, 6, 7, -1, 1.5, '2', null].map(cleanPerson), [0, 6, null, null, null, null, null]);
});

test('a glance at another app changes nothing', () => {
  const doing = createDoing(20_000);
  assert.equal(doing('lab', 0), 'lab');
  assert.equal(doing('radio', 5000), 'lab');
  assert.equal(doing('radio', 15_000), 'lab');
  assert.equal(doing('lab', 20_000), 'lab');
  assert.equal(doing('radio', 22_000), 'lab');
  assert.equal(doing('radio', 42_000), 'radio');
  assert.equal(doing('secret.exe', 50_000), 'radio');
  assert.equal(doing('secret.exe', 70_000), null);
});

test('every screen shows the kind of app that is on it, in the order of the desk', () => {
  const real = screens([0, 0, 2560, 1440], [2560, 232, 600, 1024], [-1440, -557, 1440, 2560]);
  assert.deepEqual(screensOf(real, 2).screens.map((d) => d.id), [2, 0, 1]);
  assert.deepEqual(screensOf(real, 2).screens.map(({ bounds: b }) => [Math.round(b.width / 128), Math.round(b.height / 128)]), deskOf(real, 2).screens.map((s) => s.slice(2)));
  assert.equal(toShows(['lab', null, 'library']), '601');
  assert.deepEqual(kindsOf('601'), ['lab', null, 'library']);
  assert.equal(toShows(Array(9).fill('art')), '888888');
  for (const bad of [null, 5, '9', '6-1', '1234567', ['6'], {}]) { assert.equal(cleanShows(bad), ''); assert.equal(kindsOf(bad), null); }
  const showing = createShowing(20_000);
  assert.deepEqual(showing(['lab', null], 0), ['lab', null]);
  assert.deepEqual(showing(['radio', 'cinema'], 5000), ['lab', 'cinema']); // a glance at one doesn't change the other
  assert.deepEqual(showing(['radio', 'cinema'], 26_000), ['radio', 'cinema']);
  assert.deepEqual(showing(['radio'], 27_000), ['radio']);
});

test('everyone does what their PC says, also friends who share only a mood', () => {
  const wish = (mood, doing) => wishOf({ mood, doing });
  assert.deepEqual([wish('calm', 'arcade'), wish('calm', 'cinema'), wish('busy', 'band'), wish('calm', 'lab'), wish('gaming', 'library'), wish('asleep', 'arcade'), wish('off', 'lab')], ['game', 'sofa', 'dance', 'type', 'desk', 'nap', 'gone']);
  assert.deepEqual([wish('calm'), wish('busy', null), wish('gaming'), wish('asleep'), wish('off')], ['desk', 'type', 'game', 'nap', 'gone']);
  assert.equal(wishOf({ mood: 'busy', doing: 'lab', away: true, hang: true }), 'nap', 'the PC works, but nobody is there');
  // Whoever hangs out plays, watches and dances there too, but sleeps at home
  assert.deepEqual([['calm', 'lab'], ['busy'], ['calm', 'arcade'], ['calm', 'band'], ['asleep', 'lab'], ['off']].map(([mood, doing]) => wishOf({ mood, doing, hang: true })), ['hangWork', 'hang', 'game', 'dance', 'nap', 'gone']);
  assert.deepEqual(['office', 'art', 'library', 'radio', null].map((doing) => wishOf({ mood: 'calm', doing, hang: true })), ['hangWork', 'hangWork', 'hangPhone', 'hangPhone', 'hang']);
});

test('whoever went back to the desk stays there, whatever they play or watch', () => {
  const at = (who) => seatsFor(new Map([['me', wishOf(who)]]), undefined, new Set(who.hang ? ['me'] : [])).get('me')?.place;
  for (const who of [{ mood: 'gaming', doing: 'arcade' }, { mood: 'gaming', doing: null }, { mood: 'calm', doing: 'cinema' }, { mood: 'calm', doing: 'band' }]) {
    assert.ok(pullOf(who)); assert.equal(at(who), 'home'); assert.equal(at({ ...who, stay: true }), 'corner'); assert.equal(at({ ...who, stay: true, hang: true }), 'home', 'until they come over again');
  }
  for (const who of [{ mood: 'calm', doing: 'lab' }, { mood: 'gaming', doing: 'library' }, { mood: 'busy' }, { mood: 'asleep' }, { mood: 'off' }]) { assert.equal(pullOf(who), null); assert.equal(wishOf({ ...who, stay: true }), wishOf(who)); }
});

test('nobody shares a seat, and nobody loses one', () => {
  const first = seatsFor(new Map([['a', 'game'], ['b', 'sofa'], ['c', 'game'], ['d', 'dance'], ['e', 'gone'], ['f', 'type']]));
  assert.deepEqual(Object.fromEntries(first), { a: { place: 'home', spot: 'game0' }, b: { place: 'home', spot: 'sofa1' }, c: { place: 'corner', spot: 'desk' }, d: { place: 'home', spot: 'dance0' }, e: null, f: { place: 'corner', spot: 'type' } });
  const later = seatsFor(new Map([['c', 'game'], ['b', 'game'], ['a', 'type'], ['d', 'dance']]), first);
  assert.deepEqual(later.get('b'), { place: 'home', spot: 'game1' });
  assert.deepEqual(later.get('c'), { place: 'home', spot: 'game0' });
});

test('all seven can hang out, whatever they do there', () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g'], everyone = new Set(ids), WISHES = ['hang', 'hangWork', 'hangPhone', 'hang', 'game', 'sofa', 'dance', 'nap', 'gone'];
  const partOf = (spot) => spot.replace('game', 'sofa').replace(/Work|Phone/, ''), sitting = ['chair', 'sofa0', 'sofa1', 'rug'];
  let seed = 11, seats = seatsFor(new Map(ids.map((id) => [id, 'hang'])), undefined, everyone);
  assert.equal(new Set([...seats.values()].map((s) => partOf(s.spot))).size, 7);
  for (let round = 0; round < 3000; round++) {
    const wishes = new Map(ids.map((id) => [id, WISHES[(seed = (seed * 16807) % 2147483647) % WISHES.length]])), before = seats;
    seats = seatsFor(wishes, before, everyone);
    const there = [...seats].filter(([, seat]) => seat?.place === 'home'), taken = there.map(([, seat]) => partOf(seat.spot));
    assert.equal(new Set(taken).size, taken.length, 'two people in one place');
    assert.ok(!(taken.includes('rug') && taken.some((s) => s.startsWith('dance'))), 'a dancer walks over the rug');
    for (const [id, wish] of wishes) {
      const seat = seats.get(id), old = before.get(id);
      assert.equal(seat?.place, wish === 'gone' ? undefined : wish === 'nap' ? 'corner' : 'home', `${id} ${wish}`);
      const spot = seat && partOf(seat.spot);
      if (wish === 'hangWork') assert.equal(seat.spot, sitting.includes(spot) ? `${spot}Work` : spot);
      if (wish === 'hangPhone') assert.equal(seat.spot, `${spot}Phone`);
      if (wish === 'hangWork' && !sitting.includes(spot)) assert.ok(sitting.every((s) => taken.includes(s) || (s === 'rug' && taken.some((d) => d.startsWith('dance')))), 'stands with a laptop next to a free seat');
      if (['hang', 'hangPhone'].includes(wish) && old?.place === 'home' && !old.spot.startsWith('dance') && partOf(old.spot) !== 'rug' && !there.some(([other, s]) => other !== id && partOf(s.spot) === partOf(old.spot))) assert.equal(partOf(seat.spot), partOf(old.spot), 'lost the seat');
    }
  }
  // Somebody at the window sits down to play, and gets up from the sofa for nobody
  const one = seatsFor(new Map([['a', 'hang'], ['b', 'hang'], ['c', 'hang']]), undefined, everyone);
  assert.deepEqual([...one.values()].map((s) => s.spot), ['chair', 'sofa1', 'win1']);
  assert.deepEqual([...seatsFor(new Map([['a', 'hang'], ['b', 'hang'], ['c', 'game']]), one, everyone).values()].map((s) => s.spot), ['chair', 'sofa1', 'game0']);
  // Whoever works needs a seat for the laptop, the phone works everywhere
  assert.deepEqual([...seatsFor(new Map([['a', 'hangPhone'], ['b', 'hang'], ['c', 'hangWork']]), one, everyone).values()].map((s) => s.spot), ['chairPhone', 'sofa1', 'sofa0Work']);
  // Without the button, somebody who finds no seat stays at the desk
  assert.equal(seatsFor(new Map([['a', 'game'], ['b', 'game'], ['c', 'game']])).get('c').place, 'corner');
});

test('everyone on the street sees the same people, and all of them differ', () => {
  const people = Array.from({ length: 7 }, (_, i) => ({ id: `${(i * 7).toString(16).padStart(8, '0')}00000000`, person: i === 3 ? 0 : null }));
  const here = castOf(people, PEOPLE.length), there = castOf([...people].reverse(), PEOPLE.length);
  assert.equal(new Set(here.values()).size, 7);
  assert.equal(here.get(people[3].id), 0);
  for (const [id, person] of here) assert.equal(there.get(id), person);
  assert.equal(castOf([{ id: null, person: null }], PEOPLE.length).get(null), 0);
});

// Movements like the real ones, but short
const CLIPS = {};
const add = (place, name, n, loop) => { CLIPS[`${place}/${name}`] = { n, loop }; };
for (const s of ['desk', 'type']) { add('corner', s, 4, true); add('corner', `${s}!`, 4, true); }
add('corner', 'nap', 8, true);
for (const s of ['desk>type', 'type>desk', 'desk>nap', 'nap>desk', 'out>desk', 'desk>out']) add('corner', s, 5);
for (const s of ['door>hub', 'hub>door']) add('home', s, 6);
for (const k of [0, 1]) {
  for (const s of [`sofa${k}`, `game${k}`, `dance${k}`]) { add('home', s, 4, true); add('home', `${s}!`, 4, true); }
  for (const s of [`sofa${k}>game${k}`, `game${k}>sofa${k}`, `hub>sofa${k}`, `sofa${k}>hub`, `hub>dance${k}`, `dance${k}>hub`]) add('home', s, 6);
}

for (const s of ['chair', 'win0', 'win1', 'deck', 'rug']) { add('home', s, 4, true); add('home', `${s}!`, 4, true); add('home', `hub>${s}`, 6); add('home', `${s}>hub`, 6); }
for (const s of ['chair', 'win0', 'win1', 'deck', 'rug', 'sofa0', 'sofa1']) for (const tool of ['Phone', ...(/win|deck/.test(s) ? [] : ['Work'])]) { add('home', s + tool, 4, true); add('home', `${s}>${s}${tool}`, 3); add('home', `${s}${tool}>${s}`, 3); }

test('people walk through doors, one at a time, and always arrive', () => {
  let seed = 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const walkway = createWalkway(), ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g'], actors = ids.map((id) => createActor(id, CLIPS, walkway, random));
  const WISHES = ['game', 'sofa', 'dance', 'hang', 'hangWork', 'hangPhone', 'desk', 'type', 'nap', 'gone'], last = new Map();
  let seats = new Map();
  for (let round = 0; round < 60; round++) {
    seats = seatsFor(new Map(ids.map((id) => [id, WISHES[Math.floor(random() * WISHES.length)]])), seats, new Set(ids.slice(0, 4)));
    for (const actor of actors) actor.go(seats.get(actor.id), round === 0);
    const steps = round % 3 ? 40 + Math.floor(random() * 100) : 1500; // sometimes they change their minds on the way
    for (let i = 0; i < steps; i++) {
      let crossing = 0;
      for (const actor of actors) {
        const now = actor.next(), before = last.get(actor.id);
        if (now) {
          assert.ok(CLIPS[now.clip] && now.i < CLIPS[now.clip].n);
          if (/hub|door/.test(now.clip)) crossing++;
          if (before && now.i === 0) {
            const [, from] = before.split('/'), [to] = now.clip.split('/')[1].split('>'), end = from.includes('>') ? from.split('>')[1] : from.replace('!', '');
            if (round > 0) assert.equal(to.replace('!', ''), end, `${before} then ${now.clip}`);
          }
        }
        last.set(actor.id, now?.clip ?? null);
      }
      assert.ok(crossing <= 1, 'two people crossing the living room');
    }
    if (steps === 1500) for (const actor of actors) assert.deepEqual(actor.at, seats.get(actor.id), `${actor.id} did not arrive`);
  }
  assert.equal(walkway.by, null);
});

// The real films and pictures, which studio/ makes
const file = (name) => new URL(`../public/room/${name}`, import.meta.url), room = JSON.parse(readFileSync(file('room.json')));

test('every person has every movement, whole', () => {
  assert.equal(PEOPLE_NAMES.length, PEOPLE.length);
  for (const i of PEOPLE.keys()) {
    const all = readFileSync(file(`person-${i}.bin`)), size = all.readUInt32LE(0), index = JSON.parse(all.subarray(4, 4 + size));
    assert.deepEqual(Object.keys(index).sort(), Object.keys(room.clips).sort());
    for (const [name, sizes] of Object.entries(index)) assert.ok(sizes.length === room.clips[name].n && sizes.every((s) => s > 0), `${i} ${name}`);
    assert.equal(Object.values(index).flat().reduce((a, b) => a + b, 4 + size), all.length);
  }
});

test('every place is there in every colour, and every movement stays inside the picture', () => {
  assert.ok(existsSync(file('home.webp')));
  for (const kind of ['pc', 'laptop']) for (const light of ['', 'dark-']) for (let c = 0; c < 7; c++) assert.ok(existsSync(file(`${kind}-${light}${c}.webp`)));
  for (const [name, clip] of Object.entries(room.clips)) {
    const { w, h } = room[name.split('/')[0]];
    assert.ok([1, clip.n].includes(clip.at.length));
    for (const [x, y] of clip.at) assert.ok(x >= 0 && y >= 0 && x + clip.w <= w && y + clip.h <= h, name);
    if (name.startsWith('home')) assert.ok([1, clip.n].includes(clip.head.length) && [1, clip.n].includes(clip.z.length), name);
  }
});

test('with the real movements you can get from anywhere to anywhere', () => {
  const spots = [...['desk', 'type', 'nap'].map((spot) => ({ place: 'corner', spot })), ...['sofa', 'game', 'dance'].flatMap((s) => [0, 1].map((i) => ({ place: 'home', spot: s + i }))), ...['chair', 'win0', 'win1', 'deck', 'rug', 'chairWork', 'rugPhone', 'sofa1Work', 'win0Phone'].map((spot) => ({ place: 'home', spot })), null];
  for (const from of spots) for (const to of spots) {
    const actor = createActor('a', room.clips, createWalkway(), () => 0.9);
    actor.go(from, true);
    actor.next();
    actor.go(to);
    for (let i = 0; i < 24 * 30 && JSON.stringify(actor.at) !== JSON.stringify(to); i++) actor.next();
    assert.deepEqual(actor.at, to, `from ${JSON.stringify(from)}`);
  }
});

test('the screens stay on the picture of the corner, for every desk', () => {
  const { px } = screenDrawer(room.corner.desk);
  for (const set of [screens([0, 0, 1920, 1080]), screens([0, 0, 2560, 1440], [2560, 232, 600, 1024], [-1440, -557, 1440, 2560]), screens([0, 0, 3440, 1440], [0, -1440, 3440, 1440]), screens(...Array.from({ length: 6 }, (_, i) => [(i % 3) * 1920, Math.floor(i / 3) * 1080, 1920, 1080]))]) {
    for (const s of placeScreens(deskOf(set, 0))) for (const [u, v] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) {
      const [x, y] = px(s.x + u * s.w * Math.cos(s.yaw), s.y + v * s.h, s.z - u * s.w * Math.sin(s.yaw));
      assert.ok(x > 0 && x < room.corner.w * 0.5 && y > 0 && y < room.corner.h * 0.72, `${x} ${y}`);
    }
  }
});

test('the house has a corner for everyone, and nothing overlaps', () => {
  for (let people = 1; people <= 7; people++) {
    const { corners, home, height } = houseFor(people, room);
    assert.ok(corners.length >= people);
    for (const c of corners) assert.ok(c.x > 0 && c.x + c.w < 1200 && c.y + c.h < home.y);
    assert.ok(home.y + home.h < height && height / 1200 > 0.6 && height / 1200 < 1.1);
  }
});

test('the words next to a name', () => {
  assert.deepEqual([{ mood: 'calm', doing: 'lab' }, { mood: 'asleep', doing: 'lab' }, { mood: 'off', doing: 'lab' }, { mood: 'calm', doing: null }, { mood: 'busy' }, { mood: 'calm', doing: 'constructor' }].map(describeDoing), ['coding', 'away', 'PC is off', 'at the PC', 'working hard', 'at the PC']);
  assert.deepEqual([{ mood: 'calm', doing: 'lab' }, { mood: 'busy' }, { mood: 'calm', doing: 'arcade' }, { mood: 'gaming' }, { mood: 'asleep' }, { mood: 'off' }].map((who) => describeDoing({ ...who, hang: true })), ['hanging out, coding', 'hanging out', 'hanging out, playing a game', 'hanging out, playing a game', 'away', 'PC is off']);
  assert.equal(describeDoing({ mood: 'calm', hang: true }), 'hanging out');
  assert.equal(describeDoing({ mood: 'busy', doing: 'lab', away: true }), 'away');
  assert.equal(describeDesk({ desk: { screens: [[0, 0, 15, 8], [15, 0, 15, 8], [30, 0, 15, 8]] }, shows: '321' }), 'Their real desk: 3 screens with a game, a chat and a browser');
  const s = [0, 0, 15, 8];
  assert.deepEqual([{ own: true, desk: { screens: [s, s, s] } }, { desk: { screens: [s] } }, { desk: { screens: [s], laptop: true } }, { desk: { screens: [s, s], laptop: true } }, {}].map(describeDesk), ['Your real desk: 3 screens', 'Their real desk: 1 screen', 'Their real desk: a laptop', 'Their real desk: a laptop and 1 screen', 'They don’t share their screens yet']);
});
