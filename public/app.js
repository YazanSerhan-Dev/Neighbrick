import { createScene } from './building.js';
import { hangLabel } from './label.js';
import { createMusic } from './music.js';
import { floorsFor, publicView } from '../lib/mood.js';
import { describe } from './words.js';

const $ = (id) => document.getElementById(id);
const DAY = 86_400;

const EXAMPLES = {
  calm: { cpu: 8, memory: 45, networkBytesPerSecond: 40_000 },
  busy: { cpu: 88, memory: 84, networkBytesPerSecond: 3_000_000 },
  gaming: { cpu: 60, memory: 72, networkBytesPerSecond: 300_000 },
  asleep: { cpu: 2, memory: 35, networkBytesPerSecond: 0 },
};
const WORDS = {
  calm: ['Calm', 'Your PC has little to do, so it’s a quiet day in the building.'],
  busy: ['Working hard', 'Your processor is busy, so the lights blaze and the chimney smokes.'],
  gaming: ['Game on', 'A game is using your graphics card, so the arcade sign is lit.'],
  asleep: ['Asleep', 'Nobody has touched this PC for ten minutes, so the blinds are down.'],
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
let street = { active: false, neighbours: [], seen: null };

function speed(bytes) {
  if (bytes == null) return 'unknown';
  if (bytes < 1000) return 'quiet';
  if (bytes < 1e6) return `${Math.round(bytes / 1000)} KB/s`;
  return `${(bytes / 1e6).toFixed(1)} MB/s`;
}

function duration(seconds) {
  const [n, unit] = seconds >= DAY ? [seconds / DAY, 'day'] : seconds >= 3600 ? [seconds / 3600, 'hour'] : [seconds / 60, 'minute'];
  const whole = Math.floor(n);
  return `${whole} ${unit}${whole === 1 ? '' : 's'}`;
}

function setText(id, text) {
  if ($(id).textContent !== text) $(id).textContent = text;
}

function show() {
  const choice = document.querySelector('input[name=show]:checked').value;
  const isLive = choice === 'live';
  $('days-row').hidden = isLive;
  setText('days-out', $('days').value);

  const example = { ...EXAMPLES[choice], uptimeSeconds: $('days').value * DAY };
  const data = isLive ? live : { private: example, public: publicView({ mood: choice, floors: floorsFor(example.uptimeSeconds) }) };
  if (!data) return;

  const { cpu, memory, networkBytesPerSecond, uptimeSeconds } = data.private;
  const { mood, floors } = data.public;
  setText('mood', WORDS[mood][0]);
  setText('why', isLive ? WORDS[mood][1] : `Example, not your PC right now. ${WORDS[mood][1]}`);
  setText('cpu', `${cpu}%`);
  setText('memory', `${memory}%`);
  setText('network', speed(networkBytesPerSecond));
  setText('uptime', duration(uptimeSeconds));
  setText('smoke', cpu < 4 ? 'no smoke' : cpu < 50 ? 'light smoke' : 'thick smoke');
  setText('windows', mood === 'asleep' ? 'blinds down' : 'lit windows');
  setText('cars', networkBytesPerSecond > 3000 ? 'cars' : 'empty street');
  setText('floors', `${floors} floors`);
  const seen = street.active && isLive && street.seen ? street.seen : { mood, floors, name: '' };
  setText('shared-before', street.active && isLive ? 'Your neighbours see only' : 'Neighbours would see only');
  setText('shared', `“${seen.name ? `${seen.name}, ` : ''}${seen.mood}, ${seen.floors} floors”`);
  setText('shared-after', !street.active ? 'Nothing leaves this PC.' : isLive ? '' : 'Examples are never sent.');
  scene.set({ mood, floors, cpu, memory, network: networkBytesPerSecond ?? 0, neighbours: street.neighbours });
  music.play($('music').checked && mood === 'gaming');
}

/** The building on the desktop acts out the same example. */
function choose() {
  const choice = document.querySelector('input[name=show]:checked').value;
  const uptimeSeconds = $('days').value * DAY;
  window.pc.preview(choice === 'live' ? null : {
    private: { ...EXAMPLES[choice], uptimeSeconds },
    public: publicView({ mood: choice, floors: floorsFor(uptimeSeconds) }),
  });
  show();
}

window.pc.onLive((data) => { live = data; show(); });
$('moods').addEventListener('change', choose);
$('days').addEventListener('input', choose);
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
  $('pc').hidden = tab !== 'pc';
  $('street').hidden = tab !== 'street';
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
  const rows = street.neighbours.map((neighbour) => {
    const { who, what } = describe(neighbour);
    const row = document.createElement('li'), strong = document.createElement('strong'), span = document.createElement('span');
    strong.textContent = who;
    span.textContent = what;
    row.append(strong, ' ', span);
    return row;
  });
  $('neighbour-list').replaceChildren(...rows);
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
