// The other look of Neighbrick: a house where everyone on your street has a corner with their own screens,
// and a living room they share. You see roughly what everyone is doing.
import { PEOPLE, PLAIN_DESK } from '../lib/desk.js';
import { HOUSE, houseFor } from './house.js';
import { paintScreen } from './onscreen.js';
import { createLayer, createPlayer, loadPerson } from './player.js';
import { screenDrawer } from './screens.js';
import { castOf, createActor, createWalkway, seatsFor, wishOf } from './stage.js';
import { describeDesk, describeDoing } from './words.js';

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
const walkway = createWalkway();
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

const isLit = (r) => !(r.wish === 'gone' && (!r.player || r.player.actor.away));
const atDesk = (r) => { const at = r.player?.actor.at; return at?.place === 'corner' && ['desk', 'type'].includes(at.spot); };

function paintCorner(r) {
  const { who, corner } = r, desk = who.desk ?? PLAIN_DESK, lit = isLit(r);
  const image = picture(`${desk.tower ? 'pc' : 'laptop'}-${lit ? '' : 'dark-'}${who.color ?? PLAIN_COLOR}`);
  if (!image) return;
  // The first screen shows what kind of thing they are doing, but only while they sit in front of it
  const doing = lit && atDesk(r) ? who.doing ?? null : null, now = performance.now() / 1000, sharp = Math.max(1, Math.min(2.5, scale * corner.k * 1.4));
  inside(corner, () => {
    ink.drawImage(image, 0, 0, room.corner.w, room.corner.h);
    desks.draw(ink, desk, (i, w, h) => {
      if (!lit) return null;
      const width = Math.round(w * 210 * sharp), height = Math.round(h * 210 * sharp), shows = i === 0 ? doing : null;
      const canvas = (r.canvases[i] ??= document.createElement('canvas'));
      if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; canvas.scale = sharp; canvas.shows = undefined; }
      if (shows !== null || canvas.shows !== shows) { paintScreen(canvas, shows, now + corner.x, (who.color ?? 0) + i); canvas.shows = shows; }
      return canvas;
    });
    if (!lit) { ink.fillStyle = 'rgba(14,10,38,.38)'; ink.fillRect(0, 0, room.corner.w, room.corner.h); }
  });
  r.painted = { doing, lit };
}

const tvCanvas = Object.assign(document.createElement('canvas'), { scale: 2 });
tvCanvas.width = 600; tvCanvas.height = 338;
let onTv = null, clockAt = -1;
function whatIsOn() {
  const there = [...residents.values()].map((r) => r.player?.actor.at).filter((at) => at?.place === 'home').map((at) => at.spot);
  return there.some((s) => s.startsWith('game')) ? 'arcade' : there.some((s) => s.startsWith('sofa')) ? 'cinema' : null;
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
    tv.lay(ink, tvCanvas, (u, v) => tv.px(u, v, 0), w, h);
    // The clock tells your own time
    const hand = (turn, long, wide) => { const [a, b] = clock.px(-Math.sin(turn) * 0.02, -Math.cos(turn) * 0.02, 0), [c, d] = clock.px(Math.sin(turn) * long, Math.cos(turn) * long, 0); ink.lineWidth = wide; ink.beginPath(); ink.moveTo(a, b); ink.lineTo(c, d); ink.stroke(); };
    ink.strokeStyle = '#3a2a22'; ink.lineCap = 'round';
    hand((time.getHours() % 12 + clockAt / 60) / 12 * Math.PI * 2, 0.068, 2.2); hand(clockAt / 60 * Math.PI * 2, 0.105, 1.4);
  });
}

// The people ---------------------------------------------------------------------

function sayWho(r) {
  const { who, tag } = r, name = who.own ? 'You' : who.name || 'A neighbour', doing = describeDoing(who);
  tag.querySelector('b').textContent = name; tag.querySelector('span').textContent = doing;
  r.head.textContent = name;
  r.button.title = describeDesk(who);
  r.button.setAttribute('aria-label', `${name}, ${doing}. ${describeDesk(who)}`);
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
  Object.assign(r, cornerButton(() => (r.who.own ? window.pc.openDetails('inside') : window.pc.openVisitMenu(r.who.id))));
  r.button.addEventListener('contextmenu', (event) => { event.preventDefault(); if (r.who.own) window.pc.openMenu(); else window.pc.openVisitMenu(r.who.id); });
  return r;
}

function moveOut(r) {
  r.player?.stop(); r.item.remove(); r.head.remove(); layer?.forget(r);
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
  actor.go(/^(desk|type|nap|(sofa|game|dance)\d)$/.test(at?.spot) ? at : r.seat, true);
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
  seats = seatsFor(new Map([...residents].map(([id, r]) => [id, (r.wish = wishOf(r.who))])), seats);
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

  $('news').hidden = !data.news; $('news').textContent = data.news;
  $('update').hidden = !data.update || !$('news').hidden;
  $('share').hidden = !data.askToShare || !$('news').hidden || !$('update').hidden;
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
  if (!changed) return;
  const list = [];
  for (const r of residents.values()) {
    if (!r.shown) { r.head.hidden = true; continue; }
    const { clip, i } = r.shown, c = room.clips[clip], home = clip.startsWith('home/'), into = home ? house.home : r.corner, [x, y] = c.at[i] ?? c.at[0];
    list.push({ id: r, x: into.x + x * into.k, y: into.y + y * into.k, w: c.w * into.k, h: c.h * into.k, rows: c.h, z: home ? c.z[i] ?? c.z[0] : -99 });
    r.head.hidden = !home;
    if (home) { const [hx, hy] = c.head[i] ?? c.head[0]; r.head.style.transform = `translate(${((into.x + hx * into.k) / HOUSE * box.w).toFixed(1)}px, ${((into.y + hy * into.k) / house.height * box.h).toFixed(1)}px) translate(-50%, -100%)`; }
  }
  layer.draw(list.sort((a, b) => a.z - b.z), HOUSE, house.height);
}

/** What moves on the screens. Four times a second is enough for games and films, less for the rest. */
let turn = 0;
function refreshScreens() {
  if (!data) return;
  turn++;
  for (const r of residents.values()) {
    const doing = isLit(r) && atDesk(r) ? r.who.doing ?? null : null;
    if (r.painted && doing !== r.painted.doing) paintCorner(r);
    else if (doing && !still.matches && (LIVELY.includes(doing) || turn % 2 === 0)) paintCorner(r);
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
  const width = Math.round(box.w * devicePixelRatio), height = Math.round(box.h * devicePixelRatio);
  if (places.width === width && places.height === height) return;
  for (const canvas of [places, $('people')]) { canvas.width = width; canvas.height = height; }
  scale = width / HOUSE;
  paintAll();
  for (const r of residents.values()) if (still.matches) { r.player?.restart(); r.player?.actor.go(r.seat, true); r.settled = false; }
}
window.addEventListener('resize', fit);
still.addEventListener('change', () => { for (const r of residents.values()) { r.player?.restart(); r.player?.actor.go(r.seat, true); r.settled = false; } });
if (!layer) { troubles = 99; trouble(); }

$('menu').addEventListener('click', () => window.pc.openMenu());
$('close').addEventListener('click', () => window.pc.closeRoom());
$('restart').addEventListener('click', () => { $('update').querySelector('span').textContent = 'Restarting…'; window.pc.updateNow(); });
$('later').addEventListener('click', () => { $('update').hidden = true; window.pc.updateLater(); });
$('share-yes').addEventListener('click', () => { $('share').hidden = true; window.pc.shareDesk(true); });
$('share-no').addEventListener('click', () => { $('share').hidden = true; window.pc.shareDesk(false); });
window.addEventListener('contextmenu', (event) => { if (event.defaultPrevented) return; event.preventDefault(); window.pc.openMenu(); });

fit();
window.pc.onRoom(show);
requestAnimationFrame(tick);
