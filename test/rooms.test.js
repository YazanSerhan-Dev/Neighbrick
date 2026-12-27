import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createLife } from '../lib/life.js';
import { cleanRoom, cleanRooms, exampleRooms, onlyOpen, planOf, ROOM_AT, ROOMS, roomsGrown, UNITS } from '../lib/rooms.js';
import { createSecret, keysFor, seal } from '../lib/street.js';
import { describeRoom, ROOM_FROM, ROOM_NAMES, roomNews } from '../public/words.js';
import { WALLS } from '../public/rooms.js';

const HOUR = 3_600_000;
const none = cleanRooms();
const script = fileURLToPath(new URL('../lib/windows-sensors.ps1', import.meta.url));

test('rooms open and grow with their own hours', () => {
  assert.deepEqual(roomsGrown({ library: 0.24, arcade: 0.25, office: 8, art: 50 }), { ...none, arcade: 1, office: 2, art: 3 });
  assert.deepEqual(roomsGrown(undefined), none);
  assert.ok(Object.values(roomsGrown(exampleRooms(52))).every((level) => level === UNITS));
});

test('hours go to the room you are in, and the band plays along', () => {
  const life = createLife();
  let t = 0;
  const live = (hours, reading) => { const end = t + hours * HOUR; for (; t < end; t += 2000) life.add({ mood: 'calm', here: true, ...reading }, t, 12); };
  live(1, { room: 'library' });
  live(1, { room: 'lab', music: true });
  live(1, { room: 'band', music: true }); // counts once
  live(1, { room: 'arcade', here: false });
  live(1, { room: 'C:\\secret.exe' });
  const rounded = Object.fromEntries(Object.entries(life.rooms).map(([room, hours]) => [room, Math.round(hours * 100) / 100]));
  assert.deepEqual(rounded, { ...none, library: 1, lab: 1, band: 2 });
  assert.deepEqual(Object.keys(life.save()).sort(), ['hours', 'rooms', 'since', 'v']);
  assert.deepEqual(createLife(life.save()).rooms, life.rooms);
  assert.deepEqual(createLife({ rooms: { library: 'x', lab: -1, other: 5 } }).rooms, none);
});

test('visitors get only the rooms you opened, and no hint of the others', () => {
  const levels = { ...none, library: 3, office: 2, arcade: 1 };
  assert.deepEqual(onlyOpen(levels, []), none);
  assert.deepEqual(onlyOpen(levels, ['library', 'cinema']), { ...none, library: 3 });
  assert.deepEqual(cleanRooms({ library: 4, radio: -1, lab: 1.5, art: '2', office: 2, other: 1 }), { ...none, office: 2 });
  assert.equal(cleanRoom('__proto__'), null);
});

test('open rooms do not change the size of a message, even with the longest name', () => {
  const keys = keysFor(createSecret()), big = Object.fromEntries(ROOMS.map((room) => [room, UNITS]));
  const say = (name, rooms) => seal(keys, { v: 1, id: '0123456789abcdef', at: Date.now(), name, mood: 'gaming', floors: 34, parts: { arcade: 2, cafe: 2, workshop: 2, garden: 2 }, color: 6, rooms, finds: '777777' }).length;
  assert.equal(say('\u{1F3E0}'.repeat(20), big), say('', none));
});

test('every room finds a place, and every storey is full', () => {
  for (let i = 0; i < 300; i++) {
    const levels = Object.fromEntries(ROOMS.map((room, n) => [room, (i * 7 + n * n * (i % 5) + (i >> n)) % (UNITS + 1)]));
    const plan = planOf(levels), placed = plan.flatMap((storey) => storey.rooms);
    for (const room of ROOMS) assert.equal(placed.filter((r) => r.room === room).length, levels[room] ? 1 : 0);
    for (const { rooms } of plan) {
      let from = 0;
      for (const room of rooms) { assert.equal(room.from, from); from += room.units; }
      assert.equal(from, UNITS);
    }
    assert.deepEqual(plan.map((storey) => storey.floor), plan.map((_storey, n) => n - 1));
    assert.equal(plan[1].rooms[0].room, 'lobby');
    assert.equal(plan.at(-1).rooms[0].room, 'attic');
    if (levels.band) assert.equal(plan[0].rooms[0].room, 'band');
  }
});

test('every room has a name, words and walls, and its news make sense', () => {
  for (const room of ROOMS) assert.ok(ROOM_NAMES[room] && ROOM_FROM[room] && WALLS[room], room);
  assert.deepEqual(roomNews(none, { ...none, office: 1, library: 1 }), ['A library opened inside', 'An office opened inside']);
  assert.deepEqual(roomNews({ ...none, lab: 1 }, { ...none, lab: 2 }), ['The laboratory got bigger']);
  assert.deepEqual(describeRoom({ room: 'library', used: false, own: true }), { who: 'Library', what: '' });
  assert.equal(ROOM_AT.length, UNITS);
});

test('the Windows script names the room and never the app', { skip: process.platform !== 'win32' }, () => {
  const apps = {
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe': 'library', 'C:\\a\\Discord.exe': 'radio', 'C:\\a\\Spotify.exe': 'band', 'C:\\a\\WINWORD.EXE': 'office',
    'C:\\a\\Code.exe': 'lab', 'C:\\a\\Code - Insiders.exe': 'lab', 'C:\\a\\vlc.exe': 'cinema', 'C:\\a\\Adobe Premiere Pro.exe': 'art',
    'D:\\Steam\\steamapps\\common\\Any Game\\game.exe': 'arcade', 'D:\\Steam\\steamapps\\common\\Blender\\blender.exe': 'art',
    'D:\\Steam\\steamapps\\common\\wallpaper_engine\\bin\\wallpaperui.exe': '-', 'C:\\a\\Photos.exe': '-', 'C:\\a\\Packages\\Microsoft.4297127D64EC6_8wekyb3d8bbwe\\LocalCache\\runtime\\bin\\javaw.exe': 'arcade',
    'C:\\Windows\\explorer.exe': '-', 'C:\\a\\Neighbrick.exe': '-', 'C:\\a\\bank-of-secrets.exe': '-',
  };
  const said = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script, '-RoomFor', Object.keys(apps).join('|')], { encoding: 'utf8' }).trim().split(/\r?\n/);
  assert.deepEqual(said, Object.values(apps));
  // Everything the script can call a room is a room here
  const lists = readFileSync(script, 'utf8').match(/static readonly string\[\] Lists = \{([^}]*)\}/)[1].match(/"(\w+) /g).map((s) => s.slice(1, -1));
  assert.deepEqual(lists, ROOMS);
});
