// The other look of Neighbrick: a house where everyone on your street has a corner with their own screens,
// and a living room they share. You see roughly what everyone is doing.
import { kindsOf, PEOPLE, PLAIN_DESK } from '../lib/desk.js';
import { isDone, lookOf, RARE_IDS } from '../lib/rare.js';
import { joined, readingTime, spread, stack } from './bubbles.js';
import { HOUSE, houseFor } from './house.js';
import { paintScreen } from './onscreen.js';
import { createMic } from './mic.js';
import { createLayer, createPlayer, loadPerson } from './player.js';
import { screenDrawer } from './screens.js';
import { castOf, createActor, createWalkway, seatsFor, wishOf } from './stage.js';
import { createTalk } from './talk.js';
import { describeDesk, describeDoing, describePlace, describeShelf } from './words.js';

const $ = (id) => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion: reduce)');
const LIVELY = ['arcade', 'cinema', 'band', 'art'];
const PLAIN_COLOR = 5;
const MOST_PEOPLE = 7; // you and MAX_NEIGHBOURS from lib/street.js, which a page can't load

const room = await (await fetch('room/room.json')).json();
const places = $('places'), ink = places.getContext('2d', { alpha: false }), layer = createLayer($('people'));
const desks = screenDrawer(room.corner.desk), tv = screenDrawer(room.home.tv), clock = screenDrawer(room.home.clock);

// Pictures and films are loaded when somebody needs them
const pictures = new Map(), films = new Map();
function picture(name) {
  if (!pictures.has(name)) {
    pictures.set(name, null);
    fetch(`room/${name}.webp`).then((r) => r.blob()).then((b) => createImageBitmap(b)).then((image) => { pictures.set(name, image); paintAll(); }, () => pictures.delete(name));
  }
  return pictures.get(name);
}
const filmsOf = (person) => films.get(person) ?? films.set(person, loadPerson(`room/person-${person}.bin`)).get(person);

let data = null, house = houseFor(1, room), scale = 1, box = { w: innerWidth, h: innerHeight };
let residents = new Map(); // id -> { who, player, corner, shown, lit, canvases, tag, head }
let seats = new Map();
let troubles = 0;
const walkway = createWalkway(), mic = createMic();
// Your number changes when you join another street, but you are still you
const key = (who) => (who.own ? 'me' : who.id);

// The house ----------------------------------------------------------------------

const rounded = (x, { x: a, y: b, w, h }, r = 5) => { x.beginPath(); x.roundRect(a, b, w, h, r); };

function paintAll() {
  if (!data) return;
  ink.setTransform(scale, 0, 0, scale, 0, 0);
  ink.imageSmoothingQuality = 'high';
  ink.fillStyle = '#3a2b38'; ink.fillRect(0, 0, HOUSE, house.height);
  paintHome();
  const taken = [...residents.values()];
  house.corners.forEach((_c, i) => (taken[i] ? paintCorner(taken[i]) : paintFree(i)));
}

/** The inside of one place, clipped, in the steps of its own picture. */
function inside(place, draw) {
  ink.save(); rounded(ink, place); ink.clip(); ink.translate(place.x, place.y); ink.scale(place.k, place.k); draw(); ink.restore();
}

function paintFree(i) {
  const image = picture('laptop-dark-5');
  inside(house.corners[i], () => { if (image) ink.drawImage(image, 0, 0, room.corner.w, room.corner.h); ink.fillStyle = 'rgba(20,12,26,.62)'; ink.fillRect(0, 0, room.corner.w, room.corner.h); });
}

/** Draws some of the rare things on a shelf. The picture has a row for every state they can be in. */
function paintShelf({ x, y, h, edges }, image, rowOf) {
  if (image) RARE_IDS.forEach((_thing, i) => { const row = rowOf(i), w = edges[i + 1] - edges[i]; if (row >= 0) ink.drawImage(image, edges[i], row * h, w, h, x + edges[i], y, w, h); });
}

const isLit = (r) => !(r.wish === 'gone' && (!r.player || r.player.actor.away));
const atDesk = (r) => { const at = r.player?.actor.at; return at?.place === 'corner' && ['desk', 'type'].includes(at.spot); };

/** What is on somebody's screens: the kind of app that is really there. Older versions say only what is in front. */
function onScreensOf(r) {
  if (!isLit(r) || r.wish === 'nap') return [];
  return kindsOf(r.who.shows) ?? (atDesk(r) ? [r.who.doing ?? null] : []);
}

function paintCorner(r) {
  const { who, corner } = r, desk = who.desk ?? PLAIN_DESK, lit = isLit(r);
  const image = picture(`${desk.tower ? 'pc' : 'laptop'}-${lit ? '' : 'dark-'}${who.color ?? PLAIN_COLOR}`);
  if (!image) return;
  const kinds = onScreensOf(r), now = performance.now() / 1000, sharp = Math.max(1, Math.min(2.5, scale * corner.k * 1.4));
  const things = /[1-9]/.test(who.rare ?? '') ? picture(`rare-${lit ? '' : 'dark-'}${who.color ?? PLAIN_COLOR}`) : null;
  inside(corner, () => {
    ink.drawImage(image, 0, 0, room.corner.w, room.corner.h);
    paintShelf(room.corner.shelf, things, (i) => lookOf(who.rare, RARE_IDS[i]) - 1);
    desks.draw(ink, desk, (i, w, h) => {
      if (!lit) return null;
      const width = Math.round(w * 210 * sharp), height = Math.round(h * 210 * sharp), shows = kinds[i] ?? null;
      const canvas = (r.canvases[i] ??= document.createElement('canvas'));
      if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; canvas.scale = sharp; canvas.shows = undefined; }
      if (shows !== null || canvas.shows !== shows) { paintScreen(canvas, shows, now + corner.x, (who.color ?? 0) + i); canvas.shows = shows; }
      return canvas;
    });
    if (!lit) { ink.fillStyle = 'rgba(14,10,38,.38)'; ink.fillRect(0, 0, room.corner.w, room.corner.h); }
  });
  r.painted = { kinds: kinds.join(), lit };
}

// The shelf in the living room shows what people in this house have finished
const ownersOf = RARE_IDS.map(() => []);
const shelfSpots = RARE_IDS.map(() => { const spot = document.createElement('button'); spot.type = 'button'; spot.addEventListener('click', () => window.pc.openDetails('rare')); $('shelf').append(spot); return spot; });
function fillShelf(people) {
  const { x, y, h, edges } = room.home.shelf, { k } = house.home;
  RARE_IDS.forEach((thing, i) => {
    ownersOf[i] = people.filter((who) => isDone(who.rare, thing)).map((who) => (who.own ? 'you' : who.name || 'a neighbour'));
    const text = describePlace(thing, ownersOf[i]), spot = shelfSpots[i];
    if (spot.title !== text) { spot.title = text; spot.setAttribute('aria-label', text); }
    place(spot, { x: house.home.x + (x + edges[i]) * k, y: house.home.y + y * k, w: (edges[i + 1] - edges[i]) * k, h: h * k });
  });
}

const tvCanvas = Object.assign(document.createElement('canvas'), { scale: 2 });
tvCanvas.width = 600; tvCanvas.height = 338;
let onTv = null, clockAt = -1;
function whatIsOn() {
  const there = [...residents.values()].map((r) => r.player?.actor.at).filter((at) => at?.place === 'home').map((at) => at.spot);
  return there.some((s) => s.startsWith('game')) ? 'arcade' : there.some((s) => /^sofa\d$/.test(s)) ? 'cinema' : null; // not for somebody with a laptop
}
function paintHome() {
  const image = picture('home');
  if (!image) return;
  onTv = whatIsOn();
  paintScreen(tvCanvas, onTv, performance.now() / 1000, 2);
  const [w, h] = room.home.tvSize, time = new Date();
  clockAt = time.getMinutes();
  inside(house.home, () => {
    ink.drawImage(image, 0, 0, room.home.w, room.home.h);
    paintShelf(room.home.shelf, ownersOf.some((names) => names.length) ? picture('rare-home') : null, (i) => (ownersOf[i].length ? 0 : -1));
    tv.lay(ink, tvCanvas, (u, v) => tv.px(u, v, 0), w, h);
    // The clock tells your own time
    const hand = (turn, long, wide) => { const [a, b] = clock.px(-Math.sin(turn) * 0.02, -Math.cos(turn) * 0.02, 0), [c, d] = clock.px(Math.sin(turn) * long, Math.cos(turn) * long, 0); ink.lineWidth = wide; ink.beginPath(); ink.moveTo(a, b); ink.lineTo(c, d); ink.stroke(); };
    ink.strokeStyle = '#3a2a22'; ink.lineCap = 'round';
    hand((time.getHours() % 12 + clockAt / 60) / 12 * Math.PI * 2, 0.068, 2.2); hand(clockAt / 60 * Math.PI * 2, 0.105, 1.4);
  });
}

// What they say ------------------------------------------------------------------

// Where a head is in a corner, in the steps of its picture
const HEADS = { nap: [185, 214], desk: [240, 158], away: [240, 190] };

/** The point a bubble comes from, and how much space it has there. */
function mouthOf(r) {
  const at = r.shown && r.point, part = box.w / HOUSE;
  if (at?.home) return { x: at.x, y: at.y - (r.bubble?.name ?? 20) - 11, from: 0, to: box.w, top: house.home.y * part, wide: Math.min(300, box.w * 0.34) };
  const c = r.corner, [hx, hy] = at ? [at.x, at.y] : HEADS.away.map((v, i) => ((i ? c.y : c.x) + v * c.k) * part);
  return { x: hx, y: hy - 11, from: c.x * part, to: (c.x + c.w) * part, top: c.y * part, wide: c.w * part - 12 };
}

function hush(r) { r.bubble?.element.remove(); r.bubble = null; }

function speak(r, { text, at, waiting }) {
  const now = performance.now(), all = joined(r.bubble?.text, text), stays = readingTime(all);
  if (!r.bubble) {
    const element = document.createElement('div');
    element.className = 'bubble'; element.append(document.createElement('p')); element.firstChild.dir = 'auto';
    element.addEventListener('click', () => { hush(r); talk.open(); });
    $('heads').append(element);
    r.bubble = { element };
  }
  Object.assign(r.bubble, { text: all, at, until: now + stays });
  r.bubble.element.firstChild.textContent = all;
  r.bubble.element.classList.toggle('waiting', waiting);
  measure(r);
}

/** How big a bubble is depends on the size of the window and on the space above the head. */
function measure(r) {
  if (!r.bubble) return;
  r.bubble.name = r.head.offsetHeight || 20;
  const { element } = r.bubble, { y, top, wide } = mouthOf(r), line = parseFloat(getComputedStyle(element).lineHeight), words = document.createRange();
  element.style.maxWidth = `${Math.max(70, wide).toFixed(0)}px`;
  element.style.setProperty('--rows', Math.max(1, Math.min(5, Math.floor((y - top - 18) / line))));
  // Only as wide as its longest line
  element.style.width = '';
  words.selectNodeContents(element.firstChild);
  const rows = [...words.getClientRects()], edges = element.offsetWidth - element.firstChild.offsetWidth;
  if (rows.length > 1) element.style.width = `${Math.ceil(Math.max(...rows.map((b) => b.right)) - Math.min(...rows.map((b) => b.left))) + edges + 1}px`;
  r.bubble.w = element.offsetWidth; r.bubble.h = element.offsetHeight; r.bubble.home = r.point?.home ?? false;
}

function hangBubbles() {
  const now = performance.now(), speaking = [...residents.values()].filter((r) => r.bubble);
  if (!speaking.length) return;
  for (const r of speaking) { if (now > r.bubble.until) hush(r); else if (r.bubble.home !== (r.point?.home ?? false)) measure(r); }
  const places = spread(speaking.filter((r) => r.bubble).map((r) => ({ id: r, ...mouthOf(r), w: r.bubble.w, h: r.bubble.h, at: r.bubble.at })));
  for (const [r, { left, top, tail }] of places) {
    const { style, classList } = r.bubble.element;
    style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`;
    classList.toggle('high', tail === null);
    if (tail !== null) style.setProperty('--tail', `${tail.toFixed(1)}px`);
  }
}

const talk = createTalk({ onSaid(lines) {
  for (const line of lines) { const r = residents.get(line.from ?? 'me'); if (r) speak(r, line); }
  hangBubbles();
} });
/** Your own words are grey until they are on their way. */
function sentNow({ lines }) {
  const mine = residents.get('me')?.bubble;
  if (mine && !lines.some((l) => l.from === null && l.waiting)) mine.element.classList.remove('waiting');
}

// The people ---------------------------------------------------------------------

function sayWho(r) {
  const { who, tag } = r, name = who.own ? 'You' : who.name || 'A neighbour', doing = describeDoing(who);
  tag.querySelector('b').textContent = name; tag.querySelector('span').textContent = doing.replace('hanging out, ', ''); // the empty chair says it too
  r.head.firstChild.textContent = name;
  const has = [describeDesk(who), describeShelf(who.rare)].filter(Boolean);
  r.button.title = has.join('\n');
  r.button.setAttribute('aria-label', `${name}, ${doing}. ${has.join('. ')}`);
}

function place(element, { x, y, w, h }) {
  Object.assign(element.style, { left: `${x / HOUSE * 100}%`, top: `${y / house.height * 100}%`, width: `${w / HOUSE * 100}%`, height: `${h / house.height * 100}%` });
}

function cornerButton(onClick) {
  const item = document.createElement('li'), button = document.createElement('button'), tag = document.createElement('div');
  button.type = 'button'; button.className = 'corner'; tag.className = 'tag';
  tag.append(document.createElement('b'), document.createElement('span')); button.append(tag); item.append(button);
  button.addEventListener('click', onClick);
  return { item, button, tag };
}

function moveIn(who) {
  const r = { who, player: null, person: null, canvases: [], shown: null, lit: true, wish: null, head: document.createElement('div') };
  r.head.className = 'head'; r.head.hidden = true; $('heads').append(r.head);
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); icon.append(document.createElementNS('http://www.w3.org/2000/svg', 'use')); icon.toggleAttribute('hidden', true);
  r.head.append(document.createElement('span'), icon);
  Object.assign(r, cornerButton(() => (r.who.own ? window.pc.openDetails('inside') : window.pc.openVisitMenu(r.who.id))));
  r.button.addEventListener('contextmenu', (event) => { event.preventDefault(); if (r.who.own) window.pc.openMenu(); else window.pc.openVisitMenu(r.who.id); });
  return r;
}

function moveOut(r) {
  r.player?.stop(); r.item.remove(); r.head.remove(); hush(r); layer?.forget(r);
  r.gone = true;
}

/** Gives somebody their films. They stay where they are when only the person changes. */
async function dress(r, person) {
  r.person = person;
  let theirs;
  try { theirs = await filmsOf(person); } catch { films.delete(person); return trouble(); }
  if (r.gone || r.person !== person) return;
  const at = r.player?.actor.at ?? null;
  r.player?.stop();
  const actor = createActor(key(r.who), room.clips, walkway);
  actor.go(at && room.clips[`${at.place}/${at.spot}`] ? at : r.seat, true); // unless they were in a doorway
  actor.go(r.seat);
  r.player = createPlayer(actor, theirs, room.codec, trouble);
  r.shown = null; r.settled = false;
}

function trouble() {
  // It may be a hiccup. When it keeps happening, say so instead of showing an empty house
  if (++troubles < 12) return;
  $('problem').hidden = false; $('problem').textContent = 'The people can’t be shown on this PC. Right-click to go back to the building.';
}

function show(next) {
  data = next;
  const people = [{ ...data.me, own: true }, ...data.neighbours], shape = house.height;
  house = houseFor(people.length, room);
  for (const [id, r] of residents) if (!people.some((p) => key(p) === id)) { moveOut(r); residents.delete(id); }
  const cast = castOf(people.map((p) => ({ id: p.id, person: p.person })), PEOPLE.length);
  residents = new Map(people.map((p) => { const r = residents.get(key(p)) ?? moveIn(p); r.who = p; return [key(p), r]; }));
  seats = seatsFor(new Map([...residents].map(([id, r]) => [id, (r.wish = wishOf(r.who))])), seats, new Set([...residents].filter(([, r]) => r.who.hang).map(([id]) => id)));
  let i = 0;
  const list = $('corners');
  for (const [id, r] of residents) {
    r.corner = house.corners[i++]; place(r.button, r.corner); sayWho(r);
    const seat = seats.get(id), moved = JSON.stringify(seat) !== JSON.stringify(r.seat);
    r.seat = seat;
    if (moved) { r.player?.actor.go(seat, still.matches); if (still.matches) { r.player?.restart(); r.settled = false; } }
    if (cast.get(r.who.id) !== r.person) dress(r, cast.get(r.who.id));
    if (list.children[i - 1] !== r.item) list.insertBefore(r.item, list.children[i - 1] ?? null);
  }
  while (list.children.length > house.corners.length) list.lastChild.remove();
  while (list.children.length < house.corners.length) { const free = cornerButton(() => window.pc.openDetails('street')); free.button.classList.add('free'); list.append(free.item); }
  for (; i < house.corners.length; i++) { place(list.children[i].firstChild, house.corners[i]); list.children[i].querySelector('b').textContent = people.length < MOST_PEOPLE ? 'Invite a friend' : 'The street is full'; }
  if (house.height !== shape || !show.told) { show.told = true; window.pc.roomShape(house.height / HOUSE); fit(); }
  $('signs').style.top = `${(house.home.y + 8) / house.height * 100}%`; // on the ceiling of the living room
  $('house').style.setProperty('--home', `${house.home.h / HOUSE * box.w}px`);

  fillShelf(people);
  $('hang').hidden = false; $('hang').textContent = data.me.hang ? 'Back to my desk' : 'Hang out'; $('hang').classList.toggle('there', data.me.hang);
  $('desk').hidden = data.me.hang || seats.get('me')?.place !== 'home'; // you came for a game, a film or music
  mic.show(data, residents);
  $('news').hidden = !data.news || mic.asks; $('news').textContent = data.news;
  $('update').hidden = !data.update || !$('news').hidden || mic.asks;
  $('share').hidden = !data.askToShare || !$('news').hidden || !$('update').hidden || mic.asks;
  paintAll();
}

/** One step of the film for everybody, 24 times a second. */
function step() {
  let changed = false;
  for (const r of residents.values()) {
    if (!r.player || r.settled) continue;
    r.player.feed(still.matches ? 1 : undefined);
    if (still.matches) r.player.flush();
    const slot = r.player.take();
    if (!slot) continue;
    if (slot.frame) { layer.put(r, slot.frame); slot.frame.close(); }
    if (slot.now || r.shown) changed = true;
    r.shown = slot.now;
    if (still.matches) r.settled = true;
    if (!r.painted || r.painted.lit !== isLit(r)) paintCorner(r);
  }
  if (!changed) { hangBubbles(); return; }
  const list = [];
  for (const r of residents.values()) {
    if (!r.shown) { r.head.hidden = true; r.point = null; continue; }
    const { clip, i } = r.shown, c = room.clips[clip], home = clip.startsWith('home/'), into = home ? house.home : r.corner, [x, y] = c.at[i] ?? c.at[0];
    list.push({ id: r, x: into.x + x * into.k, y: into.y + y * into.k, w: c.w * into.k, h: c.h * into.k, rows: c.h, z: home ? c.z[i] ?? c.z[0] : -99 });
    r.head.hidden = !home;
    const what = clip.split('/')[1], [hx, hy] = home ? c.head[i] ?? c.head[0] : HEADS[what.startsWith('nap') && !what.includes('>') ? 'nap' : 'desk'];
    // Whoever walks through a corner is not at the desk
    const across = !home && what.includes('out') ? x + c.w / 2 : hx;
    r.point = { home, x: (into.x + across * into.k) / HOUSE * box.w, y: (into.y + hy * into.k) / house.height * box.h };
  }
  hangNames();
  layer.draw(list.sort((a, b) => a.z - b.z), HOUSE, house.height);
  hangBubbles();
}

function hangNames() {
  const here = [...residents.values()].filter((r) => r.point?.home), lifts = stack(here.map((r) => ({ id: r, x: r.point.x, y: r.point.y, w: r.head.offsetWidth, h: r.head.offsetHeight, lift: r.lift ?? 0 })));
  for (const r of residents.values()) {
    if (!lifts.has(r)) { r.lift = 0; continue; }
    r.lift = still.matches ? lifts.get(r) : (r.lift ?? 0) + (lifts.get(r) - (r.lift ?? 0)) * 0.2;
    r.point.y -= r.lift;
    if (!r.who.own) mic.from(r.who.id, r.point.x / box.w);
    r.head.style.transform = `translate(${r.point.x.toFixed(1)}px, ${r.point.y.toFixed(1)}px) translate(-50%, -100%)`;
  }
}

/** What moves on the screens. Four times a second is enough for games and films, less for the rest. */
let turn = 0;
function refreshScreens() {
  if (!data) return;
  turn++;
  for (const r of residents.values()) {
    const kinds = onScreensOf(r);
    if (r.painted && kinds.join() !== r.painted.kinds) paintCorner(r);
    else if (kinds.some(Boolean) && !still.matches && (kinds.some((k) => LIVELY.includes(k)) || turn % 2 === 0)) paintCorner(r);
  }
  const on = whatIsOn();
  if (on !== onTv || (on && !still.matches) || new Date().getMinutes() !== clockAt) paintHome();
}

const EACH = 1000 / room.fps;
let due = 0, screensAt = 0;
function tick(now) {
  requestAnimationFrame(tick);
  if (!data) return;
  if (now >= due - 2) { due = Math.max(due + EACH, now - EACH); if (layer) step(); }
  if (now - screensAt >= 250) { screensAt = now; refreshScreens(); }
}

/** The window has the shape of the house. If something else decided on its size, the house stays whole. */
function fit() {
  const shape = house.height / HOUSE, near = Math.abs(innerWidth * shape - innerHeight) < 4;
  box = near ? { w: innerWidth, h: innerHeight } : { w: Math.min(innerWidth, innerHeight / shape), h: Math.min(innerHeight, innerWidth * shape) };
  Object.assign($('house').style, { width: `${box.w}px`, height: `${box.h}px` });
  $('house').style.setProperty('--home', `${house.home.h / HOUSE * box.w}px`);
  const width = Math.round(box.w * devicePixelRatio), height = Math.round(box.h * devicePixelRatio);
  if (places.width === width && places.height === height) return;
  for (const canvas of [places, $('people')]) { canvas.width = width; canvas.height = height; }
  scale = width / HOUSE;
  paintAll();
  for (const r of residents.values()) measure(r);
  for (const r of residents.values()) if (still.matches) { r.player?.restart(); r.player?.actor.go(r.seat, true); r.settled = false; }
}
window.addEventListener('resize', fit);
still.addEventListener('change', () => { for (const r of residents.values()) { r.player?.restart(); r.player?.actor.go(r.seat, true); r.settled = false; } });
if (!layer) { troubles = 99; trouble(); }

$('hang').addEventListener('click', () => window.pc.hangOut(!data.me.hang));
$('desk').addEventListener('click', () => window.pc.hangOut(false));
$('menu').addEventListener('click', () => window.pc.openMenu());
$('close').addEventListener('click', () => window.pc.closeRoom());
for (const button of document.querySelectorAll('[data-look]')) button.addEventListener('click', () => (button.dataset.look === 'play' ? window.pc.play() : window.pc.setLook(button.dataset.look)));
$('restart').addEventListener('click', () => { $('update').querySelector('span').textContent = 'Restarting…'; window.pc.updateNow(); });
$('later').addEventListener('click', () => { $('update').hidden = true; window.pc.updateLater(); });
$('share-yes').addEventListener('click', () => { $('share').hidden = true; window.pc.shareDesk(true); });
$('share-no').addEventListener('click', () => { $('share').hidden = true; window.pc.shareDesk(false); });
window.addEventListener('contextmenu', (event) => { if (event.defaultPrevented || event.target.closest('#words, #lines')) return; event.preventDefault(); window.pc.openMenu(); });

fit();
window.pc.onChat((chat) => { talk.show(chat); sentNow(chat); });
window.pc.onRoom(show);
requestAnimationFrame(tick);
