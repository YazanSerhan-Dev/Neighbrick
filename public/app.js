import { createScene, LOOKS } from './building.js';
import { hangLabel } from './label.js';
import { createMusic } from './music.js';
import { EXAMPLE_EVENTS } from '../lib/events.js';
import { exampleHours, grown, PARTS, untilNextFloor } from '../lib/life.js';
import { publicView } from '../lib/mood.js';
import { exampleRooms, onlyOpen, ROOM_AT, ROOMS, roomsGrown } from '../lib/rooms.js';
import { exampleRare, withoutRare } from '../lib/rare.js';
import { createRareList } from './rare.js';
import { ALL_FINDS, allFound, exampleFinds, foundAt, NO_FINDS, PACKING_MS, PLACE_IDS, PLACES, stageOf } from '../lib/trips.js';
import { bothNames, COLOR_NAMES, describe, describeDesk, describeDoing, describeEvent, describeShelf, diaryOf, EVENT_ADVICE, EVENT_NAMES, FIND_WORDS, PART_NAMES, PLACE_NAMES, placeTitle, ROOM_FROM, ROOM_NAMES, sizeOf, VISIT_CHOICES, visitLine } from './words.js';

const $ = (id) => document.getElementById(id);

const EXAMPLES = {
  calm: { cpu: 8, memory: 45, networkBytesPerSecond: 40_000 },
  busy: { cpu: 88, memory: 84, networkBytesPerSecond: 3_000_000 },
  gaming: { cpu: 60, memory: 72, networkBytesPerSecond: 300_000 },
  asleep: { cpu: 2, memory: 35, networkBytesPerSecond: 0 },
};
const WORDS = {
  calm: ['Calm', 'Your PC has little to do, so it’s a quiet day in the building.'],
  busy: ['Working hard', 'Your processor is busy, so the lights blaze and the residents hurry.'],
  gaming: ['Game on', 'A game is using your graphics card, so the neon is on and the residents dance.'],
  asleep: ['Asleep', 'Nobody has touched this PC for ten minutes, so the blinds are down and the cat is on watch.'],
};

const scene = createScene($('scene'), {
  reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
  // Tells the scene which part of the page isn't covered by the panel
  freeArea() {
    const width = document.documentElement.clientWidth, height = window.innerHeight;
    if (width <= 760) return { left: 0, width, height: height * 0.56, canvasWidth: width, canvasHeight: height * 0.56 };
    const left = $('panel').getBoundingClientRect().right;
    return { left, width: width - left, height, canvasWidth: width, canvasHeight: height };
  },
});
const music = createMusic();

let live = null;
let inside; // whose rooms are open: null is you, undefined means you are outside
let street = { active: false, neighbours: [], visits: [], seen: null };

function speed(bytes) {
  if (bytes == null) return 'unknown';
  if (bytes < 1000) return 'quiet';
  if (bytes < 1e6) return `${Math.round(bytes / 1000)} KB/s`;
  return `${(bytes / 1e6).toFixed(1)} MB/s`;
}

function duration(hours, round = Math.floor) {
  const [n, unit] = hours >= 1 ? [round(hours), 'hour'] : [round(hours * 60), 'minute'];
  return `${n} ${unit}${n === 1 ? '' : 's'}`;
}

/** The example chosen under "Show", or null when it is live. */
function example() {
  const choice = document.querySelector('input[name=show]:checked').value;
  if (choice === 'live') return null;
  const hours = exampleHours($('weeks').valueAsNumber);
  const room = { calm: 'library', busy: 'lab', gaming: 'arcade', asleep: null }[choice];
  return { private: EXAMPLES[choice], rooms: roomsGrown(exampleRooms($('weeks').valueAsNumber)), room, music: choice === 'calm', finds: exampleFinds($('weeks').valueAsNumber), shelf: exampleRare($('weeks').valueAsNumber), life: { hours, hidden: [], open: live?.life.open ?? [] }, public: publicView({ mood: choice, color: live?.public.color, ...grown(hours) }) };
}

function setText(id, text) {
  if ($(id).textContent !== text) $(id).textContent = text;
}

function make(tag, props = {}, ...children) {
  const element = Object.assign(document.createElement(tag), props);
  element.append(...children);
  return element;
}

const tried = () => EXAMPLE_EVENTS[document.querySelector('input[name=event]:checked').value] ?? null;
for (const [kind, name] of Object.entries(EVENT_NAMES)) $('try').append(make('label', {}, make('input', { type: 'radio', name: 'event', value: kind }), make('span', { textContent: name })));
$('try').addEventListener('change', () => { window.pc.previewEvent(tried()?.kind ?? ''); show(); });

const cards = new Map(); // what is going on, with its card in the panel
let found = null;        // what takes up space: null until you ask

function createCard({ kind }) {
  const card = { title: make('h2'), what: make('p'), example: make('p', { className: 'example', textContent: 'Example, not your PC right now.' }) };
  const buttons = make('div', { className: 'buttons' }), button = (text, onClick, className = 'plain') => buttons.appendChild(make('button', { type: 'button', textContent: text, onclick: onClick, className }));
  if (kind === 'space') {
    card.list = make('ul');
    card.look = button('See what’s big', () => { found = { places: [], done: false }; showPlaces(card); window.pc.measureDisk(card.disk); }, '');
    button('Windows storage', () => window.pc.openSettings('space'));
    card.leave = button('Leave it like that', () => window.pc.leaveDisk(card.disk), 'link');
  }
  if (kind === 'offline') button('Network settings', () => window.pc.openSettings('offline'));
  card.element = make('section', { className: 'event' }, card.title, card.what, make('p', { className: 'advice', textContent: EVENT_ADVICE[kind] }), card.example, ...(card.list ? [card.list] : []), ...(buttons.childElementCount ? [buttons] : []));
  return card;
}

function showPlaces(card) {
  card.look.disabled = found !== null && !found.done;
  card.look.textContent = !found ? 'See what’s big' : found.done ? 'Count again' : 'Counting…';
  if (!found) return card.list.replaceChildren();
  const big = found.places.map((place, index) => ({ ...place, index })).filter((place) => place.bytes > 50 * 2 ** 20).slice(0, 8);
  card.list.replaceChildren(...big.map(({ name, bytes, more, index }) => make('li', {},
    make('strong', { textContent: name }), make('span', { textContent: `${more ? 'over ' : ''}${sizeOf(bytes)}` }),
    make('button', { type: 'button', className: 'link', textContent: 'Open', ariaLabel: `Open ${name}`, onclick: () => window.pc.openPlace(index) }))));
  if (found.done && !big.length) card.list.append(make('li', { textContent: 'Nothing big found here.' }));
}
window.pc.onPlaces((next) => { if (!cards.has('space')) return; found = next; showPlaces(cards.get('space')); });

/** One card for each thing that is going on. */
function showEvents(events, isExample) {
  for (const [kind, card] of cards) if (!events.some((event) => event.kind === kind)) { card.element.remove(); cards.delete(kind); if (kind === 'space') found = null; }
  for (const event of events) {
    if (!cards.has(event.kind)) { const card = createCard(event); cards.set(event.kind, card); $('events').append(card.element); }
    const card = cards.get(event.kind), { who, what } = describeEvent(event);
    if (card.title.textContent !== who) card.title.textContent = who;
    if (card.what.textContent !== `${what}.`) card.what.textContent = `${what}.`;
    card.example.hidden = !isExample;
    if (card.list) { if (card.disk && card.disk !== event.disk) { found = null; showPlaces(card); } card.disk = event.disk; card.leave.hidden = isExample; }
  }
}

function show() {
  const shown = example(), isLive = shown === null;
  $('weeks-row').hidden = isLive;
  setText('weeks-out', $('weeks').value);
  if (live) { showBuilding(live.life, live.public.color); showRooms(live.life, live, shown); showTrips(live.trips, live.life.open); showRare(live.rare); }
  const data = shown ?? live;
  if (!data) return;

  const tryOut = tried(), events = tryOut ? [tryOut] : data.events ?? [];
  showEvents(events, tryOut !== null);
  const { cpu, memory, networkBytesPerSecond } = data.private;
  const { mood, floors, parts } = data.public;
  setText('mood', WORDS[mood][0]);
  setText('why', isLive ? WORDS[mood][1] : `Example, not your PC right now. ${WORDS[mood][1]}`);
  setText('cpu', `${cpu}%`);
  setText('memory', `${memory}%`);
  setText('network', speed(networkBytesPerSecond));
  setText('together-for', duration(data.life.hours.here));
  setText('smoke', cpu < 4 ? 'no smoke' : cpu < 50 ? 'light smoke' : 'thick smoke');
  setText('windows', mood === 'asleep' ? 'blinds down' : 'lit windows');
  setText('cars', networkBytesPerSecond > 3000 ? 'cars' : 'empty street');
  setText('floors', `${floors} floors`);
  const finds = data.finds ?? data.trips.finds;
  const shelf = data.shelf ?? withoutRare(live.rare.code, live.rare.hidden);
  const seen = street.active && isLive && street.seen ? street.seen : { rare: shelf, mood, floors, parts, name: '', rooms: onlyOpen(data.rooms, data.life.open), finds: data.life.open.includes('museum') ? finds : NO_FINDS };
  const built = Object.keys(PART_NAMES).filter((name) => seen.parts[name]).map((name) => PART_NAMES[name].toLowerCase());
  setText('shared-before', street.active && isLive ? 'Your neighbours see only' : 'Neighbours would see only');
  setText('shared', `“${seen.name ? `${seen.name}, ` : ''}${[seen.mood, `${seen.floors} floors`, ...built, ...[describeShelf(seen.rare).replace('On the shelf: ', '')].filter(Boolean), ...openRooms(seen), ...(seen.desk ? [describeDesk({ own: true, desk: seen.desk, shows: seen.shows }).replace('Your real desk: ', '')] : []), ...(seen.doing && seen.mood !== 'asleep' ? [describeDoing(seen)] : [])].join(', ')}”`);
  setText('shared-after', !street.active ? 'None of this is sent.' : isLive ? '' : 'Examples are never sent.');
  scene.set({ me: street.me, color: data.public.color, mood, floors, parts, cpu, memory, rooms: data.rooms, room: data.room, music: data.music, finds, rare: shelf, trips: live?.trips, ...later(), network: networkBytesPerSecond ?? 0, neighbours: street.neighbours, visits: street.visits, events });
  music.play($('music').checked && mood === 'gaming');
  scene.enter(lookingAt());
}

const roomNames = ({ rooms, finds }) => [...ROOMS.filter((room) => rooms[room]).map((room) => ROOM_NAMES[room].toLowerCase()), ...(finds && finds !== NO_FINDS ? ['museum'] : [])];
const openRooms = (seen) => { const names = roomNames(seen); return names.length ? [`${names.length === 1 ? 'an open room' : 'open rooms'}: ${names.join(', ')}`] : []; };

const ahead = () => (inside === null ? Number(document.querySelector('input[name=ahead]:checked').value) : 0);
/** "Look ahead" in the Inside tab: a full house, where everyone moves to another room now and then. */
function later() {
  const weeks = ahead();
  if (!weeks) return {};
  return { mood: 'calm', floors: grown(exampleHours(weeks)).floors, rooms: roomsGrown(exampleRooms(weeks)), finds: exampleFinds(weeks), room: ROOMS[Math.floor(Date.now() / 14_000) % ROOMS.length], music: true };
}

const roomRows = Object.fromEntries(ROOMS.map((room) => {
  const text = make('span'), box = make('input', { type: 'checkbox', ariaLabel: `Let friends visit the ${ROOM_NAMES[room].toLowerCase()}` });
  box.addEventListener('change', () => window.pc.shareRoom(room, box.checked));
  $('room-list').append(make('li', {}, make('strong', { textContent: ROOM_NAMES[room] }), text, box));
  return [room, { text, box }];
}));

/** The "Inside" tab: your own rooms, or the ones a neighbour opened to visitors. */
function showRooms({ rooms: hours, open }, now, example) {
  const them = inside ? street.neighbours.find((n) => n.id === inside) : null, levels = roomsGrown(hours);
  $('rooms-own').hidden = $('rooms-home').hidden = false;
  $(them ? 'rooms-own' : 'rooms-home').hidden = true;
  if (them) {
    const names = roomNames(them), who = them.name || 'Your neighbour';
    setText('rooms-title', `${who}’s rooms`);
    setText('rooms-now', names.length ? `Open to visitors: ${names.join(', ')}.` : `${who} hasn’t opened any rooms to visitors yet, so you can only look around the lobby.`);
    return;
  }
  setText('rooms-title', 'Inside');
  const band = now.music && levels.band ? ' The band is playing.' : '';
  setText('rooms-now', ahead() ? 'This is how it could look, if you used a bit of everything.'
    : example ? 'Example, not your PC right now. You chose it under My PC.'
    : !Object.values(levels).some(Boolean) ? 'It’s still quite empty. The first room opens after 15 minutes in an app.'
    : `${now.room && levels[now.room] ? `You were last in the ${ROOM_NAMES[now.room].toLowerCase()}.` : 'Nobody needs a room right now.'}${band}`);
  for (const room of ROOMS) {
    const level = levels[room], { text, box } = roomRows[room], next = ROOM_AT[level];
    const soFar = hours[room] >= 1 / 60 ? ` ${duration(hours[room])} so far.` : '';
    const line = level === ROOM_AT.length ? `Finished, after ${duration(hours[room])} of ${ROOM_FROM[room]}.` : `${level ? 'Gets bigger' : 'Opens'} after ${duration(next)} of ${ROOM_FROM[room]}.${soFar}`;
    if (text.textContent !== line) text.textContent = line;
    box.hidden = level === 0;
    box.checked = open.includes(room);
  }
  $('visitors').hidden = !Object.values(levels).some(Boolean);
}

/** "3 hours", "2 days": rounded up, so nobody is late. */
function roughly(ms) {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'}`;
  const hours = Math.ceil(minutes / 60 - 0.25);
  return hours === 24 ? '1 day' : hours < 36 ? `${hours} hour${hours === 1 ? '' : 's'}` : `${Math.round(hours / 24)} days`;
}

const placeRows = Object.fromEntries([null, ...PLACE_IDS].map((place) => {
  const choice = make('input', { type: 'radio', name: 'place', checked: place === null }), name = make('strong'), far = make('span', { className: 'long-way' }), there = make('span', { className: 'there' });
  choice.addEventListener('change', () => window.pc.tripTo(place));
  name.textContent = place ? placeTitle(place) : 'Let them choose';
  const row = make('li', {}, make('label', {}, choice, name, far, there));
  $('place-list').append(row);
  return [place, { row, choice, far, there }];
}));

/** What is known about a place: what they found there, or what it takes to get there. */
function aboutPlace(place, { finds, done, open }, { at, steps }) {
  const found = foundAt(finds, place).map((find) => FIND_WORDS[find][0]), left = PLACES[place].finds.length - found.length;
  if (!open.includes(place)) {
    const more = PLACES[place].after - done;
    return place === 'nowhere' ? 'On the map once they’ve found something everywhere else.' : `On the map after ${more} more trip${more === 1 ? '' : 's'}.`;
  }
  if (!found.length) return 'Nobody has been there yet.';
  const list = found.join(', ');
  return `${list[0].toUpperCase()}${list.slice(1)}. ${left ? `${left} more to find.` : place === 'sea' && at === 1 ? `And ${steps[1].most - steps[1].have} pieces of a lighthouse are still out there.` : 'That’s everything.'}`;
}

/** The "Trips" tab: where they are and what they wrote, or where to go next. */
function showTrips(trips, open) {
  const { trip, next, crew, packing, alone, leaveAt, home, finds } = trips, now = Date.now();
  $('trip-plan').hidden = trip !== null;
  if (trip) {
    const { part } = stageOf(trip, now), names = bothNames(crew, trip.who), left = trip.back - now;
    setText('trip-title', { going: 'On the road', there: 'Far from home', returning: 'On the way home' }[part]);
    setText('trip-now', { going: `${names} are on their way to ${PLACE_NAMES[trip.to]}.`, there: `${names} are at ${PLACE_NAMES[trip.to]}.`, returning: `${names} are driving home from ${PLACE_NAMES[trip.to]}.` }[part]);
    setText('trip-when', left > 0 ? `Back in about ${roughly(left)}.` : 'They’ll be here any moment.');
    list('diary', diaryOf(trip, part, crew));
  } else if (next) {
    const names = bothNames(crew, next);
    setText('trip-title', 'Trips');
    setText('trip-now', home ? `${bothNames(crew, home.who)} came home from ${PLACE_NAMES[home.to]}${home.find ? ` with ${FIND_WORDS[home.find][0]}` : ''}. ${names} go next.` : `${names} want to go on a trip.`);
    setText('trip-when', packing ? `They’re packing and leave in about ${roughly(leaveAt - now)}.` : alone ? `They leave in about ${roughly(Math.max(PACKING_MS, leaveAt - now))}.` : 'They leave when you say so.');
    list('diary', []);
  }
  if (document.activeElement !== $('trips-alone')) $('trips-alone').checked = alone;
  setText('places-title', trip ? 'The map' : 'Where to?');
  for (const place of [null, ...PLACE_IDS]) {
    const { row, choice, far, there } = placeRows[place], reachable = place === null || trips.open.includes(place);
    row.hidden = place === null && trip !== null;
    choice.hidden = trip !== null || !reachable;
    choice.checked = (trips.wish ?? null) === place;
    row.firstChild.classList.toggle('plainly', choice.hidden);
    row.classList.toggle('closed', !reachable);
    const length = place ? `${roughly(PLACES[place].hours * 3_600_000)}` : '', about = place ? aboutPlace(place, trips, live.rare.things.lighthouse) : '';
    if (far.textContent !== length) far.textContent = length;
    if (there.textContent !== about) there.textContent = about;
  }
  const count = allFound(finds).length;
  $('to-museum').hidden = $('open-museum-row').hidden = count === 0;
  setText('finds-now', count ? `${count} of ${ALL_FINDS.length} things brought home.` : 'Whatever they bring home gets a place in your building.');
  $('open-museum').checked = open.includes('museum');
}

/** Changes a list only when it says something else. */
function list(id, lines) {
  if ([...$(id).children].map((li) => li.textContent).join('\n') !== lines.join('\n')) $(id).replaceChildren(...lines.map((line) => make('li', { textContent: line })));
}
$('leave-now').addEventListener('click', () => window.pc.leaveNow());
$('trips-alone').addEventListener('change', () => { window.pc.tripsAlone($('trips-alone').checked); $('trips-alone').blur(); });
$('open-museum').addEventListener('change', () => window.pc.shareRoom('museum', $('open-museum').checked));
$('to-museum').addEventListener('click', () => goInside(null));

const showRare = createRareList($('rare-list'), $('rare-title'), (thing, on) => window.pc.showRare(thing, on));

/** What the picture shows: rooms, the residents on their trip, or the street. */
function lookingAt() {
  const tab = document.querySelector('input[name=tab]:checked').value;
  return tab === 'trips' ? (live?.trips.trip && !scene.touring() ? 'road' : undefined) : inside;
}

/** The building on the desktop acts out the same example. */
function choose() {
  window.pc.preview(example());
  show();
}

const GROWS = { gaming: 'gaming', late: 'late nights', busy: 'hard work for the processor', calm: 'quiet time' };
const NEXT = {
  arcade: ['Opens', 'Gets a roof sign'], cafe: ['Opens', 'Gets a moon sign'],
  workshop: ['Opens', 'Gets a second stack'], garden: ['Starts to grow', 'Comes into full bloom'],
};

const partRows = Object.fromEntries(Object.keys(PARTS).map((name) => {
  const row = document.createElement('li'), label = document.createElement('strong'), text = document.createElement('span'), box = document.createElement('input');
  label.textContent = PART_NAMES[name];
  box.type = 'checkbox';
  box.setAttribute('aria-label', `Show the ${PART_NAMES[name].toLowerCase()}`);
  box.addEventListener('change', () => window.pc.showPart(name, box.checked));
  row.append(label, text, box);
  $('parts').append(row);
  return [name, { text, box }];
}));

const swatches = LOOKS.map(([wall], color) => {
  const label = document.createElement('label'), input = document.createElement('input'), swatch = document.createElement('span');
  Object.assign(input, { type: 'radio', name: 'color' });
  input.setAttribute('aria-label', COLOR_NAMES[color]);
  input.addEventListener('change', () => window.pc.pickColor(color));
  label.title = COLOR_NAMES[color];
  swatch.className = 'swatch';
  swatch.style.background = wall;
  label.append(input, swatch);
  $('colors').append(label);
  return input;
});

/** The "Building" tab: what has grown, and what comes next. */
function showBuilding({ hours, since, hidden }, color) {
  swatches[color].checked = true;
  const { floors, parts } = grown(hours), wait = untilNextFloor(hours);
  setText('tall', `${floors} floors`);
  setText('next-floor', wait === null ? 'As tall as it gets.' : `Next floor in about ${duration(wait, Math.ceil)} at the PC.`);
  setText('since', `Here since ${new Date(`${since}T12:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}.`);
  for (const [name, { from, at }] of Object.entries(PARTS)) {
    const level = parts[name], { text, box } = partRows[name];
    const next = level < at.length ? `${NEXT[name][level]} after ${at[level]} hours of ${GROWS[from]}. ${duration(hours[from])} so far.` : `Finished, after ${duration(hours[from])} of ${GROWS[from]}.`;
    if (text.textContent !== next) text.textContent = next;
    box.hidden = level === 0;
    box.checked = !hidden.includes(name);
  }
}

window.pc.onLive((data) => { live = data; show(); });
$('moods').addEventListener('change', choose);
$('weeks').addEventListener('input', choose);
function showSize(size) {
  $('size').value = size;
  setText('size-out', `${Math.round(size * 50)}%`);
}
window.pc.onSize(showSize);
$('size').addEventListener('input', () => { showSize($('size').valueAsNumber); window.pc.setSize($('size').valueAsNumber); });
$('music').addEventListener('change', () => { music.unlock(); show(); });

const label = hangLabel();
$('scene').addEventListener('pointermove', (event) => {
  const spot = scene.at(event.clientX, event.clientY);
  label(spot);
  $('scene').classList.toggle('over', spot !== null && !spot.room && !spot.event && !spot.trip);
});
// Click a building to go inside, and the air around it to come out again
$('scene').addEventListener('click', (event) => {
  const spot = scene.at(event.clientX, event.clientY);
  if (inside !== undefined) { if (!spot) openTab('building'); } else if (spot && !spot.event && !spot.trip) goInside(spot.own ? null : spot.id);
});
document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && inside !== undefined) openTab('building'); });
$('rooms-home').addEventListener('click', () => goInside(null));
$('ahead').addEventListener('change', show);
$('scene').addEventListener('pointerleave', () => label(null));

function showTab() {
  const tab = document.querySelector('input[name=tab]:checked').value;
  for (const name of ['pc', 'building', 'rooms', 'trips', 'rare', 'street']) $(name).hidden = tab !== name;
  if (tab !== 'rooms') { inside = undefined; document.querySelector('input[name=ahead][value="0"]').checked = true; } else if (inside === undefined) inside = null;
  label(null);
  $('scene').classList.remove('over');
  scene.enter(lookingAt());
  show();
}
$('tabs').addEventListener('change', showTab);

function openTab(name) {
  document.querySelector(`input[name=tab][value=${name}]`).checked = true;
  showTab();
  $('panel').scrollTop = 0;
}
/** Into your own building, or a neighbour's. */
function goInside(id) {
  inside = id;
  openTab('rooms');
}
window.pc.onLookAt((at) => {
  if (at === 'event') openTab('pc');
  else if (at === 'street' || at === 'rare') openTab(at);
  else if (at === 'inside') goInside(null);
  else if (street.neighbours.some((n) => n.id === at)) goInside(at);
});

function streetStatus({ status, full, neighbours }) {
  if (status === 'connecting') return 'Connecting…';
  if (status === 'offline') return 'Can’t reach the street right now. Trying again.';
  if (status === 'limited') return 'Too many messages for now. Your friends will see changes a bit later.';
  if (full) return 'Your street is full. It has room for six neighbours.';
  if (!neighbours.length) return 'Connected. Send a friend the invite below.';
  return `Connected with ${neighbours.length} neighbour${neighbours.length === 1 ? '' : 's'}.`;
}

/** Fills a text box, unless someone is typing in it. */
function fill(id, value) {
  if (document.activeElement !== $(id) && $(id).value !== value) $(id).value = value;
}

const UPDATE_WORDS = {
  idle: '', looking: 'Checking…', newest: 'This is the newest version.', downloading: 'Downloading an update…', failed: 'Couldn’t check for updates.', ready: 'An update is ready.',
};
window.pc.onAbout(({ version, status, next, automatic, problems }) => {
  $('problems').checked = problems;
  $('update').hidden = status !== 'ready';
  setText('update-text', `Version ${next} is ready`);
  setText('version', `Version ${version}. ${UPDATE_WORDS[status]}`);
  $('look').hidden = ['looking', 'downloading', 'ready'].includes(status);
  $('automatic').checked = automatic;
});
$('restart').addEventListener('click', () => { setText('restart', 'Restarting…'); window.pc.updateNow(); });
$('look').addEventListener('click', () => window.pc.lookForUpdates());
$('problems').addEventListener('change', () => window.pc.showProblems($('problems').checked));
$('automatic').addEventListener('change', () => window.pc.automaticUpdates($('automatic').checked));

let noteTimer = null;
async function visit(id, what) {
  const result = await window.pc.visit(id, what);
  setText('visit-note', { sent: what === 'knock' ? 'Someone from your building is on the way over.' : 'It’s on its way to their door.', wait: 'Wait a moment before the next one.' }[result] ?? 'That didn’t reach the street. Try again later.');
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => setText('visit-note', ''), 5000);
}

function neighbourRow(neighbour) {
  const { who, what } = describe(neighbour);
  const row = document.createElement('li'), strong = document.createElement('strong'), span = document.createElement('span'), buttons = document.createElement('div');
  strong.textContent = who;
  span.textContent = what;
  buttons.className = 'visits';
  for (const [choice, words] of Object.entries(VISIT_CHOICES)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'plain';
    button.textContent = words;
    button.setAttribute('aria-label', choice === 'knock' ? `Knock on ${who}’s door` : `Leave ${words.toLowerCase()} for ${who}`);
    button.addEventListener('click', () => visit(neighbour.id, choice));
    buttons.append(button);
  }
  const visitRooms = make('button', { type: 'button', className: 'link', textContent: 'Go inside', ariaLabel: `Go inside ${who}’s building`, onclick: () => goInside(neighbour.id) });
  row.append(make('div', { className: 'who' }, strong, visitRooms), span, buttons);
  return row;
}

let listed = '';
/** Rebuilds the lists only when something changed, so a button never vanishes under the pointer. */
function showLists({ neighbours, visits }) {
  const now = JSON.stringify([neighbours, visits]);
  if (now === listed) return;
  listed = now;
  $('neighbour-list').replaceChildren(...neighbours.map(neighbourRow));
  const nameOf = (id) => neighbours.find((n) => n.id === id)?.name || 'a neighbour';
  const lately = visits.slice(-5).reverse().map((v) => {
    const row = document.createElement('li'), line = visitLine(v, nameOf);
    row.textContent = line[0].toUpperCase() + line.slice(1);
    return row;
  });
  $('lately').hidden = lately.length === 0;
  $('visit-list').replaceChildren(...lately);
}

window.pc.onStreet((next) => {
  street = next;
  $('alone').hidden = street.active;
  $('together').hidden = !street.active;
  if (street.active) {
    setText('street-status', streetStatus(street));
    fill('invite-out', street.invite);
    fill('name', street.name);
    $('hide-away').checked = street.hideAway;
    $('share-desk').checked = street.shareDesk;
    $('use-voice').checked = street.voice;
  }
  showLists(street);
  if (inside && !street.neighbours.some((n) => n.id === inside)) goInside(null); // they moved out
  show();
});

$('start').addEventListener('click', () => window.pc.startStreet($('new-name').value));
$('join').addEventListener('submit', async (event) => {
  event.preventDefault();
  setText('join-error', '');
  const joined = await window.pc.joinStreet($('invite-in').value, $('new-name').value);
  if (joined) $('invite-in').value = '';
  else setText('join-error', 'That invite doesn’t look right. Check that you copied all of it.');
});
$('copy').addEventListener('click', () => {
  window.pc.copyInvite();
  setText('copy', 'Copied');
  setTimeout(() => setText('copy', 'Copy'), 1500);
});
$('name').addEventListener('change', () => window.pc.changeStreet({ name: $('name').value }));
$('hide-away').addEventListener('change', () => window.pc.changeStreet({ hideAway: $('hide-away').checked }));

$('share-desk').addEventListener('change', () => window.pc.shareDesk($('share-desk').checked));
$('use-voice').addEventListener('change', () => window.pc.useVoice($('use-voice').checked));
// What to see: the building on the desktop, the window with the rooms, or the game
window.pc.onLook(({ look, visible, chosen }) => {
  for (const button of $('views').children) if (button.dataset.look !== 'play') button.setAttribute('aria-pressed', String(visible && button.dataset.look === look));
  if ($('choose').hidden !== chosen) { $('choose').hidden = chosen; $('panel').inert = !chosen; if (!chosen) $('cards').firstElementChild.focus(); }
});
for (const button of document.querySelectorAll('[data-look]')) button.addEventListener('click', () => (button.dataset.look === 'play' ? window.pc.play() : window.pc.setLook(button.dataset.look)));

// Leaving can't be undone without the invite, so it takes two clicks
let leaving = null;
$('leave').addEventListener('click', () => {
  if (leaving) { clearTimeout(leaving); leaving = null; setText('leave', 'Leave this street'); window.pc.leaveStreet(); return; }
  setText('leave', 'Click again to leave');
  leaving = setTimeout(() => { leaving = null; setText('leave', 'Leave this street'); }, 4000);
});
