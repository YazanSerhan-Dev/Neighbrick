import { createScene, LOOKS } from './building.js';
import { hangLabel } from './label.js';
import { createMusic } from './music.js';
import { exampleHours, grown, PARTS, untilNextFloor } from '../lib/life.js';
import { publicView } from '../lib/mood.js';
import { COLOR_NAMES, describe, PART_NAMES, VISIT_CHOICES, visitLine } from './words.js';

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
  return { private: EXAMPLES[choice], life: { hours, hidden: [] }, public: publicView({ mood: choice, color: live?.public.color, ...grown(hours) }) };
}

function setText(id, text) {
  if ($(id).textContent !== text) $(id).textContent = text;
}

function show() {
  const shown = example(), isLive = shown === null;
  $('weeks-row').hidden = isLive;
  setText('weeks-out', $('weeks').value);
  if (live) showBuilding(live.life, live.public.color);
  const data = shown ?? live;
  if (!data) return;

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
  const seen = street.active && isLive && street.seen ? street.seen : { mood, floors, parts, name: '' };
  const built = Object.keys(PART_NAMES).filter((name) => seen.parts[name]).map((name) => PART_NAMES[name].toLowerCase());
  setText('shared-before', street.active && isLive ? 'Your neighbours see only' : 'Neighbours would see only');
  setText('shared', `“${seen.name ? `${seen.name}, ` : ''}${[seen.mood, `${seen.floors} floors`, ...built].join(', ')}”`);
  setText('shared-after', !street.active ? 'None of this is sent.' : isLive ? '' : 'Examples are never sent.');
  scene.set({ me: street.me, color: data.public.color, mood, floors, parts, cpu, memory, network: networkBytesPerSecond ?? 0, neighbours: street.neighbours, visits: street.visits });
  music.play($('music').checked && mood === 'gaming');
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

/** The "My building" tab: what has grown, and what comes next. */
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
$('scene').addEventListener('pointermove', (event) => label(scene.at(event.clientX, event.clientY)));
$('scene').addEventListener('pointerleave', () => label(null));

$('tabs').addEventListener('change', () => {
  const tab = document.querySelector('input[name=tab]:checked').value;
  for (const name of ['pc', 'building', 'street']) $(name).hidden = tab !== name;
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
window.pc.onAbout(({ version, status, next, automatic }) => {
  $('update').hidden = status !== 'ready';
  setText('update-text', `Version ${next} is ready`);
  setText('version', `Version ${version}. ${UPDATE_WORDS[status]}`);
  $('look').hidden = ['looking', 'downloading', 'ready'].includes(status);
  $('automatic').checked = automatic;
});
$('restart').addEventListener('click', () => { setText('restart', 'Restarting…'); window.pc.updateNow(); });
$('look').addEventListener('click', () => window.pc.lookForUpdates());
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
  row.append(strong, ' ', span, buttons);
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
  }
  showLists(street);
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

// Leaving can't be undone without the invite, so it takes two clicks
let leaving = null;
$('leave').addEventListener('click', () => {
  if (leaving) { clearTimeout(leaving); leaving = null; setText('leave', 'Leave this street'); window.pc.leaveStreet(); return; }
  setText('leave', 'Click again to leave');
  leaving = setTimeout(() => { leaving = null; setText('leave', 'Leave this street'); }, 4000);
});
