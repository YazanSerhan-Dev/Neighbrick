import { app, BrowserWindow, clipboard, ipcMain, Menu, net, powerMonitor, protocol, screen, session, shell, Tray } from 'electron';
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cleanPerson, createDoing, createShowing, deskOf, screensOf, toShows } from '../lib/desk.js';
import { createEvents, EXAMPLE_EVENTS } from '../lib/events.js';
import { cleanColor, COLORS, grown, PARTS, withoutHidden } from '../lib/life.js';
import { publicView } from '../lib/mood.js';
import { watchPc } from '../lib/pc.js';
import { cleanOutfit } from '../lib/outfit.js';
import { newsOfFriends, RARE_IDS, withoutRare } from '../lib/rare.js';
import { onlyOpen, ROOMS, roomsGrown } from '../lib/rooms.js';
import { NO_FINDS } from '../lib/trips.js';
import { cleanBest, cleanDoor, GAMES } from '../lib/together.js';
import { cleanName, cleanRelay, createSecret, fromInvite, joinStreet, toInvite } from '../lib/street.js';
import { LOOKS, sizeFor } from '../public/building.js';
import { pullOf } from '../public/stage.js';
import { chatNews, deliveredNews, eventNews, GIFTS, growthNews, PEOPLE_NAMES, playNews, rareNews, roomNews, tripNews, visitNews } from '../public/words.js';
import { buildingIcon } from './icon.js';
import { openLife, openRare, openTrips } from './life-file.js';
import { boundsFor, cleanSize, defaultSpot, ROOM, roomBounds, sameScreen, SIZES, windowSize } from './place.js';
import { measureDisk } from './space.js';
import { loadStreet, saveStreet } from './street-file.js';
import { createUpdates } from './updates.js';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const WEB = { preload: here('./preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false };
const WORDS = { calm: 'Calm', busy: 'Working hard', gaming: 'Game on', asleep: 'Asleep' };

let settings = { spot: null, size: SIZES.normal, inFront: true, visible: true, hiddenParts: [], hiddenRare: [], openRooms: [], color: 0, colorPicked: false, updates: true, problems: true, disks: {}, version: '', look: null, chosen: false, roomSpot: null, roomInFront: false, person: null, shareDesk: false, askedToShare: false, voice: false, fit: null, door: 0, best: [0, 0, 0], friendBest: {}, together: null, gameSize: null };
let building = null;
let room = null;        // the other look: a window with everyone's corner and the living room
let game = null;        // the street you walk around on yourself. While it is open, the other looks are not
let chatShown = '';     // what the room or the game already knows of the chat
let roomShape = 0.82;   // how high it is for its width, which depends on how many people live there
let battery;            // not known until the sensors have said something
let readings = 0;
let steadyDoing = createDoing(); const steadyScreens = createShowing();
let details = null;
let tray = null;
let live = null;
let life = null;    // what the building remembers
let trips = null;   // where the residents went, and what they brought home
let rare = null;    // how far you are with the rare things
let friendsHad = new Map(); // the rare things that you know your friends have
let playing = new Set();    // the friends who are in the game, as far as you know
let news = [];      // small signs above the roof, shown one after another
let updates = null;
let askAfter = 0;   // "Later" means not before this moment
let leaving = false;
const pcEvents = createEvents();
let told = {};          // events that have already had their sign, with their level
let exampleEvent = null; // tried out in the details window
let places = [];        // what takes up space, while you are looking at it
let stopMeasuring = null;
let preview = null;
let drag = null;
let steppedAside = false;
let reach = { left: 0, right: 0 }; // how far the street goes to each side of the building

const RELAY = cleanRelay(process.env.STREET_RELAY);
let street = null; // the live connection, or null when you live alone
let hanging = false; // you are in the living room with the others. Only while the room is open, and never saved
let atDesk = false; // you went back to your desk, so what you play or watch doesn't take you to the sofa, until that is over
let gameReady = false; // the street is loaded, and friends' PCs can reach it
let micOn = false;   // your microphone, which only the room can turn on, and only while you are there
const talked = { spoke: -Infinity, heard: -Infinity }; // when you and your friends last said something there
let streetInfo = { secret: null, name: '', hideAway: false };

const AT_LOGIN = '--at-login', atLogin = process.argv.includes(AT_LOGIN); // Windows started us, so no window should jump at you
const PAGES = 'neighbrick'; // the address of the room's own files, never of anything on the internet
const OPENABLE = [...ROOMS, 'museum']; // what you can open to visitors
const settingsFile = () => join(app.getPath('userData'), 'settings.json');
const streetFile = () => join(app.getPath('userData'), 'street.bin');

function loadSettings() {
  try {
    const saved = JSON.parse(readFileSync(settingsFile(), 'utf8'));
    if (Number.isFinite(saved.spot?.x) && Number.isFinite(saved.spot?.bottom)) settings.spot = { x: saved.spot.x, bottom: saved.spot.bottom };
    settings.size = cleanSize(saved.size);
    settings.color = cleanColor(saved.color) ?? 0;
    // Up to 0.10.0 everybody began with the building. Nobody was asked, so ask now, but not while the PC is starting
    settings.chosen = saved.chosen === true || saved.look === 'room';
    if (['room', 'building'].includes(saved.look) && (settings.chosen || atLogin)) settings.look = saved.look;
    settings.fit = cleanOutfit(saved.fit);
    settings.door = cleanDoor(saved.door);
    settings.best = cleanBest(saved.best);
    if (typeof saved.together === 'boolean') settings.together = saved.together;
    if ([saved.gameSize?.width, saved.gameSize?.height].every(Number.isFinite)) settings.gameSize = { width: saved.gameSize.width, height: saved.gameSize.height, max: saved.gameSize.max === true, full: saved.gameSize.full === true };
    for (const [id, best] of Object.entries(saved.friendBest ?? {}).slice(-20)) if (/^[0-9a-f]{16}$/.test(id)) settings.friendBest[id] = cleanBest(best);
    if ([saved.roomSpot?.x, saved.roomSpot?.bottom, saved.roomSpot?.width].every(Number.isFinite)) settings.roomSpot = { x: saved.roomSpot.x, bottom: saved.roomSpot.bottom, width: saved.roomSpot.width };
    settings.person = cleanPerson(saved.person);
    for (const key of ['inFront', 'visible', 'colorPicked', 'updates', 'problems', 'roomInFront', 'shareDesk', 'askedToShare', 'voice']) if (typeof saved[key] === 'boolean') settings[key] = saved[key];
    if (typeof saved.version === 'string') settings.version = saved.version;
    for (const [name, { left, told }] of Object.entries(saved.disks ?? {})) if (/^[A-Z]$/.test(name)) settings.disks[name] = { left: Number(left) || 0, told: Number(told) || 0 };
    if (Array.isArray(saved.hiddenParts)) settings.hiddenParts = Object.keys(PARTS).filter((name) => saved.hiddenParts.includes(name));
    if (Array.isArray(saved.hiddenRare)) settings.hiddenRare = RARE_IDS.filter((thing) => saved.hiddenRare.includes(thing));
    if (Array.isArray(saved.openRooms)) settings.openRooms = OPENABLE.filter((room) => saved.openRooms.includes(room));
  } catch (error) {
    // First start: any colour, so friends don't all begin with the same building
    if (error.code === 'ENOENT') { settings.color = Math.floor(Math.random() * COLORS); saveSettings(); }
  }
}

function saveSettings() {
  try { writeFileSync(settingsFile(), JSON.stringify(settings, null, 2)); } catch (error) { console.error('Could not save settings:', error.message); }
}

const shown = () => preview ?? live;
const neighbours = () => street?.neighbours() ?? [];
const visits = () => street?.visits() ?? [];

const NEWS_SECONDS = 20, CHAT_SECONDS = 8;
function announce(...texts) { putUp(texts.map((text) => ({ text, left: NEWS_SECONDS }))); }
function putUp(signs) {
  news = [...news, ...signs].slice(-5);
  refresh();
}

/** Somebody said something. The room shows it by itself, but the building needs a sign. */
function onChat(lines) {
  const inside = game ?? room;
  if (inside || settings.look === 'room') {
    if (!inside || inside.isFocused() || !canBeSeen(inside) && !inside.isMinimized()) return;
    inside.flashFrame(true); // the button on the taskbar lights up until you look
    return;
  }
  const texts = lines.map(chatNews);
  putUp(texts.filter((text, i) => !(lines[i].late && (texts.indexOf(text) < i || news.some((n) => n.text === text)))).map((text) => ({ text, left: CHAT_SECONDS, chat: true })));
}

/** Your real screens. Not known in the first moments, because a laptop looks like any other PC until then. */
function myDesk() {
  if (battery === undefined && readings < 10) return null;
  return deskOf(screen.getAllDisplays(), screen.getPrimaryDisplay().id, battery ?? null);
}

/** The kind of app on each screen of the desk, in its order. The sensor counts in real pixels, like the screens themselves. */
function onMyScreens(seen) {
  const found = seen.map(({ room: kind, ...pixels }) => ({ kind, bounds: screen.screenToDipRect(null, pixels) }));
  return screensOf(screen.getAllDisplays(), screen.getPrimaryDisplay().id, battery ?? null).screens.map((d) => found.find((s) => sameScreen(s.bounds, d.bounds))?.kind ?? null);
}

/** Your rare things, without the ones you took down. */
const rareShown = () => withoutRare(live.rare.code, settings.hiddenRare);

/** You are on the street with the others, and your PC talks to theirs. Alone nobody hears of it. */
const together = () => game !== null && gameReady && settings.together === true && street !== null;

/** What friends are told. Examples from the details window never get here. */
function forNeighbours() {
  const { mood, floors, parts, color } = live.public, hidden = streetInfo.hideAway;
  return { mood: hidden && mood === 'asleep' ? 'calm' : mood, floors, parts, color, name: streetInfo.name, rooms: onlyOpen(live.rooms, settings.openRooms), finds: settings.openRooms.includes('museum') ? live.trips.finds : NO_FINDS, rare: rareShown(),
    person: settings.person, doing: settings.shareDesk ? live.doing : null, desk: settings.shareDesk ? myDesk() : null, shows: settings.shareDesk ? live.shows : '', away: live.away && !hidden,
    hang: hanging || together(), stay: atDesk && !hanging && !together(), voice: (hanging && settings.voice) || together(), fit: settings.fit, door: settings.door, play: together() }; // friends with an older version see players in the living room
}

function paint(color) {
  setSetting('color', color);
  if (live) live.public.color = color;
  tellStreet();
}

/** Two neighbours with the same colour: the one with the higher number repaints, unless they picked it themselves. */
function avoidSameColor() {
  if (!street || settings.colorPicked) return;
  const taken = neighbours().map((n) => n.color);
  if (!neighbours().some((n) => n.color === settings.color && n.id < street.me)) return;
  const free = LOOKS.map((_look, color) => color).filter((color) => !taken.includes(color));
  if (free.length) paint(free[Math.floor(Math.random() * free.length)]);
}

function tellStreet() {
  if (street && live) street.show(forNeighbours());
}

function sendStreetToDetails() {
  details?.webContents.send('street', {
    active: street !== null,
    me: street?.me ?? null,
    invite: street ? toInvite(streetInfo.secret) : '',
    name: streetInfo.name,
    hideAway: streetInfo.hideAway,
    shareDesk: settings.shareDesk,
    voice: settings.voice,
    status: street?.status ?? 'off',
    full: street?.full ?? false,
    neighbours: neighbours(),
    visits: visits(),
    seen: live ? forNeighbours() : null,
  });
}

function keepStreet() {
  saveStreet(streetFile(), street && { ...streetInfo, secret: streetInfo.secret.toString('base64'), saved: street.save() });
}

function enterStreet(secret, saved) {
  streetInfo.secret = secret;
  friendsHad = new Map();
  street = joinStreet({
    secret, saved, relay: RELAY,
    onChange: () => { avoidSameColor(); lookAtFriends(); keepStreet(); refresh(); sendStreetToDetails(); },
    onVisit: (visit) => announce(visitNews(visit)),
    onChat,
    onCall: (call) => { if (together()) game.webContents.send('call', call); else if (hanging && settings.voice) room?.webContents.send('call', call); },
  });
  lookAtFriends(); // what they had when you last saw them, so you hear about anything newer
  keepStreet();
  tellStreet();
  refresh();
  sendStreetToDetails();
}

/** A friend finished a rare thing, came back and the bell rings, or went to play. */
function lookAtFriends() {
  const there = neighbours().filter((n) => n.play && n.mood !== 'off'), came = there.filter((n) => !playing.has(n.id));
  playing = new Set(there.map((n) => n.id));
  if (!game && came.length) announce(...came.map(playNews));
  const heard = newsOfFriends(friendsHad, neighbours(), live ? rareShown() : '');
  if (heard.length) announce(...heard.map(rareNews));
}

function leaveStreet() {
  const old = street;
  street = null;
  streetInfo.secret = null;
  saveStreet(streetFile(), null);
  refresh();
  sendStreetToDetails();
  return old?.leave();
}

function restoreStreet() {
  const file = loadStreet(streetFile());
  if (!file) return;
  const secret = Buffer.from(String(file.secret), 'base64');
  if (secret.length !== 16) return;
  streetInfo.name = cleanName(file.name);
  streetInfo.hideAway = file.hideAway === true;
  enterStreet(secret, file.saved);
}

function currentDisplay() {
  if (!settings.spot) return screen.getPrimaryDisplay();
  // A little above the foot, so a building standing on a screen's edge counts as that screen
  return screen.getDisplayNearestPoint({ x: Math.round(settings.spot.x), y: Math.round(settings.spot.bottom - 40) });
}

function place() {
  if (!building) return;
  const display = currentDisplay();
  const size = windowSize(sizeFor(shown()?.public.floors ?? 5, neighbours()), settings.size);
  reach = size;
  const next = boundsFor(settings.spot ?? defaultSpot(display.workArea, size), size, display.workArea);
  const now = building.getBounds();
  if (['x', 'y', 'width', 'height'].some((key) => now[key] !== next[key])) building.setBounds(next);
}

function updateVisibility() {
  if (settings.visible && settings.look === 'room' && live !== null && !game) openRoom(); else closeRoom();
  if (!building) return;
  const want = settings.visible && settings.look === 'building' && !steppedAside && live !== null && !game;
  if (want === building.isVisible()) return;
  if (want) {
    place();
    building.showInactive();
    building.setAlwaysOnTop(settings.inFront);
  } else building.hide();
}

function refresh() {
  const data = shown();
  if (!data) return;
  place();
  building?.webContents.send('shown', { ...data, shelf: preview ? preview.shelf : rareShown(), trips: live?.trips ?? null, me: street?.me ?? null, neighbours: neighbours(), visits: visits(), news: news[0]?.text ?? '', update: updateToOffer(), events: exampleEvent ? [exampleEvent] : data.events ?? [] });
  sendRoom();
  sendGame();
  tray?.setToolTip(micOn ? 'Neighbrick: your microphone is on' : `Neighbrick: ${WORDS[data.public.mood]}, ${data.public.floors} floors`);
}

/** Everything the room shows. Like friends get it, plus your own desk. */
function sendRoom() {
  if (!room || !live) return;
  const { mood, color } = live.public;
  room.webContents.send('room', {
    me: { id: street?.me ?? null, name: streetInfo.name, mood, color, person: settings.person, doing: live.doing, desk: myDesk(), shows: live.shows, away: live.away, rare: rareShown(), hang: hanging, stay: atDesk, voice: settings.voice },
    neighbours: neighbours().map(({ id, name, mood, color, person, doing, desk, shows, away, rare, hang, stay, voice }) => ({ id, name, mood, color, person, doing, desk, shows, away, rare, hang, stay, voice })),
    news: news[0]?.text ?? '',
    update: updateToOffer(),
    askToShare: neighbours().length > 0 && !settings.shareDesk && !settings.askedToShare,
  });
  sendChat(room);
}

/** Everything the game needs: the same as the room, how the buildings look, what people wear, and the best scores. */
function sendGame() {
  if (!game || !live) return;
  const { mood, color, floors, parts } = live.public, { cpu, memory } = live.private, others = neighbours();
  game.webContents.send('game', {
    me: { id: street?.me ?? null, name: streetInfo.name, mood, color, floors, parts, cpu, memory, person: settings.person, doing: live.doing, desk: myDesk(), shows: live.shows, away: false, rare: live.rare.code, hang: together(), voice: together(), play: together(), fit: settings.fit, door: settings.door, best: settings.best },
    neighbours: others.map(({ id, name, mood, color, floors, parts, person, doing, desk, shows, away, rare, hang, voice, play, old, fit, door }) => ({ id, name, mood, color, floors, parts, person, doing, desk, shows, away, rare, hang, voice, play, old, fit, door })),
    together: settings.together === true, askTogether: others.length > 0 && settings.together === null,
    bests: Object.fromEntries(others.map(({ id }) => [id, settings.friendBest[id]]).filter(([, best]) => best)),
  });
  sendChat(game);
}

/** What was said, and whether you can say more. Only when something about it has changed. */
function sendChat(window) {
  const others = neighbours();
  const chat = { on: others.length > 0, lines: street?.lines() ?? [], left: street?.linesLeft ?? null, cannot: others.filter((n) => !n.talks).map((n) => n.name || 'A neighbour') };
  const now = JSON.stringify(chat);
  if (now === chatShown) return;
  chatShown = now;
  window.webContents.send('chat', chat);
}

const ASK_AGAIN_MS = 24 * 60 * 60_000;
const updateToOffer = () => (updates?.state.status === 'ready' && Date.now() >= askAfter ? updates.state.next : null);

function sendAbout() {
  details?.webContents.send('about', { ...updates.state, automatic: settings.updates, problems: settings.problems });
}

/** Saves everything and turns off our lights on the street, but never keeps the PC waiting for long. */
function sayGoodbye() {
  leaving = true;
  keepAll();
  if (!street) return Promise.resolve();
  keepStreet();
  return Promise.race([street.close(), new Promise((resolve) => setTimeout(resolve, 2000))]);
}

async function restartToUpdate() {
  if (updates.state.status !== 'ready' || leaving) return;
  await sayGoodbye();
  updates.install();
  // If the installer couldn't start, come back as we were
  setTimeout(() => { app.relaunch(); app.exit(); }, 15_000);
}

/** Trouble with this PC, for your own building only. Puts up a sign when something starts or gets worse. */
function eventsNow(facts) {
  const left = Object.fromEntries(Object.entries(settings.disks).map(([name, disk]) => [name, disk.left]));
  const { events, delivered, levels } = pcEvents.next(facts, left);
  if (!settings.problems) return [];
  let changed = false;
  for (const event of events) {
    const { kind, level, disk } = event;
    // A disk can stay full for weeks, so that is remembered between starts
    if ((kind === 'space' ? settings.disks[disk]?.told ?? 0 : told[kind] ?? 0) >= level) continue;
    if (kind === 'space') { settings.disks[disk] = { left: settings.disks[disk]?.left ?? 0, told: level }; changed = true; } else told[kind] = level;
    const text = eventNews(event);
    if (text) announce(text);
  }
  told = Object.fromEntries(Object.entries(told).filter(([kind]) => events.some((event) => event.kind === kind)));
  for (const name of Object.keys(settings.disks)) if (levels[name] === 0) { delete settings.disks[name]; changed = true; }
  if (changed) saveSettings();
  if (delivered >= 2 ** 30) announce(deliveredNews(delivered));
  return events;
}

function keepAll() {
  life.keep();
  trips.keep();
  rare.keep();
}

/** After you decided something about a trip. */
function tellTrips() {
  if (live) live.trips = trips.view();
  trips.keep();
  refresh();
  if (live) details?.webContents.send('live', live);
}

const canBeSeen = (window) => window !== null && window.isVisible() && !window.isMinimized();

function onReading({ mood, here, sensed, facts, room: activity, lately, doing, screens, music, ...data }) {
  readings++;
  if (sensed) battery = facts.battery;
  const before = grown(life.hours), roomsBefore = roomsGrown(life.rooms);
  life.add({ mood, here, room: activity, music });
  const { floors, parts } = grown(life.hours), rooms = roomsGrown(life.rooms);
  const travelled = trips.step({ here, floors });
  const earned = rare.step({ mood, here, room: activity, hanging: hanging || together(), travelled, friends: neighbours(), finds: trips.view().finds }), piece = earned.find((one) => one.kind === 'piece');
  live = {
    ...data,
    events: eventsNow(facts),
    // The inside of your building. Friends get only the rooms you opened, in forNeighbours.
    rooms, room: lately, music, trips: trips.view(), rare: { ...rare.view(), hidden: settings.hiddenRare },
    // For the room: what kind of app you use, once you have used it for a while, and what is on each screen
    doing: steadyDoing(doing ?? (music ? 'band' : null)), shows: toShows(steadyScreens(onMyScreens(screens))), away: !here,
    life: { hours: life.hours, rooms: life.rooms, since: life.since, hidden: settings.hiddenParts, open: settings.openRooms },
    public: publicView({ mood, floors, color: settings.color, parts: withoutHidden(parts, settings.hiddenParts) }),
  };
  if (atDesk && !pullOf({ mood, doing: live.doing })) atDesk = false;
  const grew = [...growthNews(before, { floors, parts }), ...roomNews(roomsBefore, rooms)];
  grew.push(...travelled.map((news) => tripNews(news, live.trips.crew, news.to === 'sea' && !news.find ? piece : null)), ...earned.filter((one) => one.kind === 'rare').map(rareNews));
  if (grew.length) { keepAll(); announce(...grew); }
  // Step aside only for a full-screen app on the same screen as the building
  const physical = data.fullScreenOn && screen.screenToDipRect(null, data.fullScreenOn);
  steppedAside = sameScreen(physical, currentDisplay().bounds);
  if (room) room.setAlwaysOnTop(settings.roomInFront && !sameScreen(physical, screen.getDisplayMatching(room.getBounds()).bounds));
  // News waits until somebody is there to read it
  if (news.length && here && (canBeSeen(building) || canBeSeen(room)) && !game && (news[0].left -= 2) < 0) news.shift();
  tellStreet();
  refresh();
  updateVisibility();
  details?.webContents.send('live', live);
  sendStreetToDetails();
}

function lockDown(window) {
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event) => event.preventDefault());
}

function createBuilding() {
  building = new BrowserWindow({
    width: 376, height: 400, show: false, transparent: true, frame: false, hasShadow: false, thickFrame: false,
    resizable: false, maximizable: false, minimizable: false, fullscreenable: false,
    skipTaskbar: true, focusable: false, alwaysOnTop: settings.inFront, title: 'Neighbrick',
    webPreferences: WEB,
  });
  lockDown(building);
  building.setIgnoreMouseEvents(true, { forward: true });
  building.on('closed', () => { building = null; });
  building.on('session-end', () => keepAll()); // Windows is shutting down
  building.webContents.on('did-finish-load', refresh);
  building.loadFile(here('../public/desktop.html'));
}

const roomArea = () => (settings.roomSpot ? screen.getDisplayNearestPoint({ x: Math.round(settings.roomSpot.x + settings.roomSpot.width / 2), y: Math.round(settings.roomSpot.bottom - 40) }) : screen.getPrimaryDisplay()).workArea;

/** Setting the shape makes the window a little smaller, so the size has to come after it. */
function fitRoom(spot) {
  room.setAspectRatio(1 / roomShape);
  room.setBounds(roomBounds(spot, roomShape, roomArea()));
}

let swap = false; // you pressed "Rooms" in the big window, so the room takes its place

function openRoom() {
  if (room) return;
  room = new BrowserWindow({
    ...roomBounds(settings.roomSpot, roomShape, roomArea()), minWidth: ROOM.min, show: false, frame: false, backgroundColor: '#211826',
    maximizable: false, fullscreenable: false, alwaysOnTop: settings.roomInFront, title: 'Neighbrick', icon: buildingIcon(4), webPreferences: WEB,
  });
  const mine = room, quietly = readings <= 1; // when the PC starts, it shouldn't take the keyboard from you
  fitRoom(settings.roomSpot);
  lockDown(room);
  room.webContents.setWebRTCIPHandlingPolicy('default_public_and_private_interfaces'); // one address, not every one this PC has
  const keepSpot = () => {
    if (room !== mine || mine.isMinimized()) return;
    const { x, y, width, height } = mine.getBounds();
    settings.roomSpot = { x, bottom: y + height, width };
    saveSettings();
  };
  room.on('moved', keepSpot);
  room.on('resized', keepSpot);
  room.on('session-end', () => keepAll());
  room.on('focus', () => mine.flashFrame(false));
  // A right-click on text. Everywhere else the page asks for the app's own menu
  room.webContents.on('context-menu', (_event, { isEditable, selectionText }) => {
    const items = [...(isEditable ? [{ role: 'cut' }] : []), ...(isEditable || selectionText ? [{ role: 'copy' }] : []), ...(isEditable ? [{ role: 'paste' }] : [])];
    if (items.length) Menu.buildFromTemplate(items).popup({ window: mine });
  });
  // Closed by you, not by us: then it stays closed until you open it again
  room.on('closed', () => { if (room !== mine) return; room = null; hangOut(false); if (!leaving) setSetting('visible', false); });
  room.once('ready-to-show', () => {
    if (room !== mine) return;
    if (quietly && !swap) return mine.showInactive();
    mine.show();
    if (swap) { swap = false; details?.close(); }
  });
  room.loadURL(`${PAGES}://app/public/room.html`);
}

/** Up from the desk and over to the others, or back again. `stay` says that you want to be at your desk, whatever you do there. */
function hangOut(on, stay = atDesk && !on) {
  if ((on === hanging && stay === atDesk) || leaving) return;
  hanging = on;
  atDesk = stay;
  if (!on) micIs(false); // the room turns it off, or is gone
  tellStreet();
  refresh();
}

/** The room says whether your microphone is on, so the icon near the clock can say it too. */
function micIs(on) {
  if (on === micOn) return;
  micOn = on;
  buildMenu();
  refresh();
}

/** Voices go straight to your friends' PCs, so they can see your internet address. That's why you turn it on yourself. */
function useVoice(on) {
  setSetting('voice', on);
  tellStreet();
  refresh();
  sendStreetToDetails();
}

/** A window may only ask for the microphone, while you are with the others, and the game also for the mouse, to look around. */
const mayHear = (contents, permission, sounds) => (permission === 'media' && sounds && street !== null && (is(contents, game) ? together() : is(contents, room) && settings.voice && hanging)) || (permission === 'pointerLock' && is(contents, game));
const is = (contents, window) => window !== null && contents === window.webContents;

/** For how long nobody has to touch the PC while friends talk. */
const talk = () => ({ spoke: (Date.now() - talked.spoke) / 1000, listening: Date.now() - talked.heard < 10 * 60_000 });

function closeRoom() {
  hangOut(false);
  if (!room) return;
  const old = room;
  room = null;
  old.destroy();
}

/** Your street, through your own eyes. The other looks wait until you come back. */
function openGame() {
  if (game) { if (game.isMinimized()) game.restore(); return game.focus(); }
  const { workArea } = screen.getDisplayMatching((canBeSeen(details) ? details : room ?? building)?.getBounds() ?? screen.getPrimaryDisplay().bounds), size = settings.gameSize ?? { width: 1280, height: 760 };
  const width = Math.min(Math.max(640, Math.round(size.width)), workArea.width), height = Math.min(Math.max(420, Math.round(size.height)), workArea.height);
  gameReady = false;
  game = new BrowserWindow({
    x: Math.round(workArea.x + (workArea.width - width) / 2), y: Math.round(workArea.y + (workArea.height - height) / 2), width, height, minWidth: 640, minHeight: 420, show: false, backgroundColor: '#1b1220',
    title: 'Neighbrick', icon: buildingIcon(4), autoHideMenuBar: true, webPreferences: WEB,
  });
  const mine = game;
  game.removeMenu();
  lockDown(game);
  game.webContents.setWebRTCIPHandlingPolicy('default_public_and_private_interfaces'); // one address, not every one this PC has
  game.webContents.on('before-input-event', (event, { type, key, alt }) => { if (type === 'keyDown' && (key === 'F11' || (key === 'Enter' && alt))) { event.preventDefault(); mine.setFullScreen(!mine.isFullScreen()); } });
  game.on('focus', () => mine.flashFrame(false));
  game.on('session-end', () => keepAll());
  game.on('close', () => { const { width: w, height: h } = mine.getNormalBounds(); settings.gameSize = { width: w, height: h, max: mine.isMaximized(), full: mine.isFullScreen() }; saveSettings(); });
  game.on('closed', () => { if (game === mine) leftGame(); });
  game.webContents.on('render-process-gone', () => { if (game === mine) { announce('The game stopped. Sorry about that!'); mine.destroy(); } });
  game.once('ready-to-show', () => { if (game !== mine) return; if (size.max) mine.maximize(); mine.show(); if (size.full) mine.setFullScreen(true); });
  game.loadURL(`${PAGES}://app/public/play.html`);
  details?.close();
  updateVisibility();
  tellStreet();
  buildMenu();
}

/** Back to what you had on your screen before. */
function leftGame() {
  game = null; gameReady = false;
  micIs(false);
  if (leaving) return;
  // You aren't playing any more, and nobody should have to wait for the next reading to see it
  steadyDoing = createDoing();
  if (live) { live.doing = null; if (live.public.mood === 'gaming') live.public.mood = 'calm'; }
  tellStreet();
  buildMenu();
  refresh();
  if (settings.look === null || !settings.visible) openDetails(); else updateVisibility();
}

/** The room's page plays films, and a page can only read files that come from an address of its own. */
function servePages() {
  protocol.handle(PAGES, (request) => {
    const path = decodeURIComponent(new URL(request.url).pathname);
    if (!/^\/(public|lib)(\/[\w-]+)+\.(html|css|js|json|webp|bin)$/.test(path)) return new Response('', { status: 404 });
    return net.fetch(pathToFileURL(here(`..${path}`)).href).catch(() => new Response('', { status: 404 }));
  });
}

/** `at` is what you see first: 'event', 'inside' (your rooms), 'street', 'rare' or the id of a neighbour (theirs). */
function openDetails(at = null) {
  if (details) {
    if (at) details.webContents.send('look-at', at);
    if (details.isMinimized()) details.restore();
    return details.focus();
  }
  details = new BrowserWindow({
    width: 1080, height: 820, minWidth: 380, minHeight: 560, show: false, backgroundColor: '#18284f',
    title: 'Neighbrick', icon: buildingIcon(4), autoHideMenuBar: true, webPreferences: WEB,
  });
  details.removeMenu();
  lockDown(details);
  details.once('ready-to-show', () => details?.show());
  details.webContents.on('did-finish-load', () => { details?.webContents.send('size', settings.size); sendLook(); if (live) details?.webContents.send('live', live); sendStreetToDetails(); sendAbout(); if (at) details?.webContents.send('look-at', at); });
  details.on('closed', () => { details = null; preview = null; exampleEvent = null; stopMeasuring?.(); stopMeasuring = null; places = []; refresh(); });
  details.loadFile(here('../public/index.html'));
}

function setSetting(key, value) {
  settings[key] = value;
  saveSettings();
  if (key === 'inFront') building?.setAlwaysOnTop(value);
  if (key === 'roomInFront') room?.setAlwaysOnTop(value);
  if (key === 'size') { place(); details?.webContents.send('size', value); }
  if (key === 'look' || key === 'visible') sendLook();
  updateVisibility();
  buildMenu();
}

const sendLook = () => details?.webContents.send('look', { look: settings.look, visible: settings.visible, chosen: settings.chosen });

function setLook(look) {
  settings.visible = true;
  settings.chosen = true;
  if (game) { const old = game; settings.look = look === 'room' ? 'room' : 'building'; old.close(); }
  if (look === 'room') news = news.filter((n) => !n.chat); // the room has its own chat
  setSetting('look', look === 'room' ? 'room' : 'building');
  refresh();
}

/** What the icons open: what you chose last time, or first of all the choice. Only a new start brings back a hidden building. */
function open(isStart = false) {
  if (game) return openGame();
  if (settings.look !== 'room') { if (isStart && settings.look && !settings.visible) setSetting('visible', true); return openDetails(); }
  if (!settings.visible) setSetting('visible', true);
  if (!room) return; // in a moment, when the first numbers of this PC are there
  if (room.isMinimized()) room.restore();
  room.show();
  room.focus();
}

function setPerson(person) {
  setSetting('person', cleanPerson(person));
  tellStreet();
  refresh();
}

/** Whether friends may see your screens and what kind of app you use. */
function shareDesk(on) {
  settings.askedToShare = true;
  setSetting('shareDesk', on);
  tellStreet();
  refresh();
  sendStreetToDetails();
}

function moveBack() {
  if (settings.look === 'room') { settings.roomSpot = null; if (room) fitRoom(null); } else settings.spot = null;
  saveSettings();
  place();
}

function setSize(size) {
  const next = cleanSize(size);
  if (next !== settings.size) setSetting('size', next);
}

// When started from the source folder, Windows has to be told which folder to open
const startup = () => (app.isPackaged ? { args: [AT_LOGIN] } : { path: process.execPath, args: [app.getAppPath(), AT_LOGIN] });
/** Up to 0.10.0 Windows started the app without telling it so. Whoever turned it off in Windows' own list keeps it off. */
function renewStartup() {
  if (!app.isPackaged || process.platform !== 'win32') return;
  const { openAtLogin, executableWillLaunchAtLogin } = app.getLoginItemSettings();
  if (openAtLogin) app.setLoginItemSettings({ ...startup(), openAtLogin: true, enabled: executableWillLaunchAtLogin });
}
let menu = null;

function buildMenu() {
  const startsWithWindows = app.getLoginItemSettings(startup()).openAtLogin;
  const next = updates?.state.status === 'ready' ? updates.state.next : null;
  const asRoom = settings.look === 'room';
  const choice = (label, checked, click) => ({ label, type: 'radio', checked, click });
  menu = Menu.buildFromTemplate([
    { label: `Restart to update to ${next}`, visible: next !== null, click: restartToUpdate },
    { type: 'separator', visible: next !== null },
    { label: 'Turn my microphone off', visible: micOn, click: () => (game ?? room)?.webContents.send('quiet') },
    { label: 'Open Neighbrick', click: () => openDetails() },
    { type: 'separator' },
    choice('Buildings', !game && settings.look === 'building', () => setLook('building')),
    choice('Rooms', !game && asRoom, () => setLook('room')),
    choice('Play', game !== null, () => openGame()),
    { type: 'separator' },
    { label: 'You in the room', visible: asRoom, submenu: [choice('Anyone', settings.person === null, () => setPerson(null)), ...PEOPLE_NAMES.map((name, i) => choice(name, settings.person === i, () => setPerson(i)))] },
    { label: asRoom ? 'Show the rooms' : 'Show on desktop', type: 'checkbox', visible: settings.look !== null, checked: settings.visible, click: (item) => setSetting('visible', item.checked) },
    { type: 'separator', visible: !asRoom },
    { label: 'Bigger', visible: !asRoom, enabled: settings.size < SIZES.max, click: () => setSize(settings.size + 0.5) },
    { label: 'Smaller', visible: !asRoom, enabled: settings.size > SIZES.min, click: () => setSize(settings.size - 0.5) },
    { label: 'Normal size', visible: !asRoom, enabled: settings.size !== SIZES.normal, click: () => setSize(SIZES.normal) },
    { type: 'separator' },
    { label: 'Keep in front of other windows', type: 'checkbox', checked: asRoom ? settings.roomInFront : settings.inFront, click: (item) => setSetting(asRoom ? 'roomInFront' : 'inFront', item.checked) },
    { label: 'Move back to the corner', click: moveBack },
    { label: 'Start with Windows', type: 'checkbox', checked: startsWithWindows, visible: process.platform === 'win32',
      click: (item) => { app.setLoginItemSettings({ ...startup(), openAtLogin: item.checked }); buildMenu(); } },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() },
  ]);
  tray?.setContextMenu(menu);
}

/** Knocks or leaves a gift, and says so when it didn't work. */
async function visit(id, what) {
  const result = await street?.visit(id, what) ?? 'failed';
  if (result === 'wait') announce('Wait a moment before the next visit');
  if (result === 'failed') announce('That didn’t reach the street');
  return result;
}

function openVisitMenu(id) {
  const neighbour = neighbours().find((n) => n.id === id);
  if (!neighbour) return;
  tray?.popUpContextMenu(Menu.buildFromTemplate([
    { label: (neighbour.name || 'A neighbour').replaceAll('&', '&&'), enabled: false },
    { type: 'separator' },
    { label: 'Knock on the door', click: () => visit(id, 'knock') },
    ...Object.entries(GIFTS).map(([what, words]) => ({ label: `Leave ${words}`, click: () => visit(id, what) })),
    { type: 'separator' },
    { label: 'Go inside', click: () => openDetails(id) },
  ]));
}

const from = (event, window) => window !== null && event.sender === window.webContents;
const fromLook = (event) => from(event, building) || from(event, room); // the building or the room

ipcMain.on('solid', (event, on) => { if (from(event, building)) building.setIgnoreMouseEvents(!on, { forward: true }); });
ipcMain.on('open-details', (event, at) => { if (fromLook(event)) openDetails(['event', 'street', 'rare'].includes(at) ? at : 'inside'); });
ipcMain.on('open-menu', (event) => { if (fromLook(event)) tray?.popUpContextMenu(menu); });
ipcMain.on('open-visit-menu', (event, id) => { if (fromLook(event)) openVisitMenu(id); });
const fromInside = (event) => from(event, game) || from(event, room); // where the others are too
ipcMain.on('room-ready', (event) => { if (from(event, room)) { chatShown = ''; micIs(false); sendRoom(); } });
ipcMain.on('game-ready', (event) => { if (from(event, game)) { gameReady = true; chatShown = ''; micIs(false); sendGame(); tellStreet(); } });
ipcMain.on('play', (event) => { if (from(event, room) || from(event, details)) openGame(); });
ipcMain.on('leave-game', (event) => { if (from(event, game)) game.close(); });
ipcMain.on('game-fit', (event, code) => { if (from(event, game) && cleanOutfit(code)) { settings.fit = code; saveSettings(); tellStreet(); refresh(); } });
ipcMain.on('game-door', (event, door) => { if (from(event, game)) { settings.door = cleanDoor(door); saveSettings(); tellStreet(); refresh(); } });
ipcMain.on('game-best', (event, which, score) => {
  if (!from(event, game) || !GAMES[which]) return;
  settings.best = cleanBest(settings.best.map((best, i) => (i === which ? Math.max(best, cleanBest(Array(GAMES.length).fill(score))[i]) : best)));
  saveSettings();
  refresh();
});
ipcMain.on('game-seen', (event, id, best) => {
  if (!from(event, game) || !neighbours().some((n) => n.id === id)) return;
  const seen = cleanBest(best);
  if (JSON.stringify(settings.friendBest[id]) === JSON.stringify(seen)) return;
  settings.friendBest = Object.fromEntries([...Object.entries(settings.friendBest).filter(([key]) => key !== id), [id, seen]].slice(-20));
  saveSettings();
  refresh();
});
ipcMain.on('game-together', (event, on) => { if (from(event, game)) { settings.together = on === true; saveSettings(); tellStreet(); refresh(); } });
ipcMain.handle('say', (event, text) => fromInside(event) && typeof text === 'string' && street !== null && street.say(text));
ipcMain.on('chat-read', (event) => { if (fromInside(event)) street?.read(); });
ipcMain.on('hang-out', (event, on) => { if (from(event, room)) hangOut(on === true, on !== true); });
ipcMain.on('use-voice', (event, on) => { if (from(event, room) || from(event, details)) useVoice(on === true); });
const isWith = (event) => street !== null && (from(event, game) ? together() : from(event, room) && hanging && settings.voice);
ipcMain.handle('call', (event, calls) => isWith(event) && street.call(calls));
ipcMain.on('mic-is', (event, on) => { if (fromInside(event)) micIs(on === true && isWith(event)); });
ipcMain.on('talking', (event, who) => { if (isWith(event)) talked[who === 'me' ? 'spoke' : 'heard'] = Date.now(); });
ipcMain.on('room-shape', (event, shape) => {
  if (!from(event, room) || !(shape > 0.3 && shape < 2)) return;
  if (Math.abs(shape - roomShape) < 0.001) return;
  const { x, y, width, height } = room.getBounds();
  roomShape = shape;
  fitRoom({ x, bottom: y + height, width });
});
ipcMain.on('close-room', (event) => { if (from(event, room)) setSetting('visible', false); });
ipcMain.on('share-desk', (event, on) => { if (from(event, room) || from(event, details)) shareDesk(on === true); });
// It should feel like one window that shows something else
ipcMain.on('set-look', (event, look) => {
  if (from(event, room)) { setLook(look); if (look !== 'room') openDetails(); return; }
  if (!from(event, details)) return;
  swap = look === 'room' && !room;
  setLook(look);
  if (look === 'room' && room && !swap) { open(); details.close(); }
});
ipcMain.on('news-read', (event) => { if (from(event, building) && news.length) { news.shift(); refresh(); } });
ipcMain.handle('visit', (event, id, what) => (from(event, details) ? visit(id, what) : 'failed'));
ipcMain.on('update-now', (event) => { if (fromLook(event) || from(event, details)) restartToUpdate(); });
ipcMain.on('update-later', (event) => { if (fromLook(event)) { askAfter = Date.now() + ASK_AGAIN_MS; refresh(); } });
ipcMain.on('look-for-updates', (event) => { if (fromLook(event) || from(event, details)) updates.look(); });
ipcMain.on('automatic-updates', (event, on) => {
  if (!from(event, details)) return;
  setSetting('updates', on === true);
  updates.automatic(settings.updates);
  sendAbout();
});
ipcMain.on('show-problems', (event, on) => {
  if (!from(event, details)) return;
  setSetting('problems', on === true);
  if (live && !settings.problems) live.events = [];
  refresh();
});
ipcMain.on('preview-event', (event, kind) => {
  if (!from(event, details)) return;
  exampleEvent = Object.hasOwn(EXAMPLE_EVENTS, kind) ? EXAMPLE_EVENTS[kind] : null;
  refresh();
});
ipcMain.on('leave-disk', (event, name) => {
  const full = live?.events.find((e) => e.kind === 'space' && e.disk === name);
  if (!from(event, details) || !full) return;
  settings.disks[name] = { left: full.level, told: full.level };
  saveSettings();
  live.events = live.events.filter((e) => e !== full);
  refresh();
  details.webContents.send('live', live);
});
ipcMain.on('measure-disk', (event, name) => {
  if (!from(event, details) || !/^[A-Z]$/.test(name)) return;
  stopMeasuring?.();
  places = [];
  stopMeasuring = measureDisk(name, (found, done) => {
    places = found;
    // The window gets names and sizes. Which folder that is stays here.
    details?.webContents.send('places', { places: found.map(({ kind, name: label, bytes, more }) => ({ kind, name: label, bytes, more })), done });
  });
});
ipcMain.on('open-place', (event, index) => {
  const place = from(event, details) ? places[index] : null;
  if (!place) return;
  if (place.kind === 'bin') spawn('explorer.exe', ['shell:RecycleBinFolder'], { detached: true, stdio: 'ignore' }).on('error', () => {}).unref();
  else if (place.kind === 'programs') shell.openExternal('ms-settings:appsfeatures');
  else if (place.kind === 'temp') shell.openExternal('ms-settings:storagesense');
  else shell.openPath(place.path);
});
ipcMain.on('open-settings', (event, which) => {
  const page = { space: 'ms-settings:storagesense', offline: 'ms-settings:network-status' }[which];
  if (from(event, details) && page) shell.openExternal(page);
});
ipcMain.on('pick-color', (event, color) => {
  if (!from(event, details) || cleanColor(color) === null) return;
  settings.colorPicked = true;
  paint(color);
  refresh();
  if (live) details.webContents.send('live', live);
});
ipcMain.on('show-part', (event, name, on) => {
  if (!from(event, details) || !Object.hasOwn(PARTS, name)) return;
  setSetting('hiddenParts', Object.keys(PARTS).filter((part) => (part === name ? !on : settings.hiddenParts.includes(part))));
});
ipcMain.on('show-rare', (event, thing, on) => {
  if (!from(event, details) || !RARE_IDS.includes(thing)) return;
  setSetting('hiddenRare', RARE_IDS.filter((one) => (one === thing ? on !== true : settings.hiddenRare.includes(one))));
  if (live) { live.rare.hidden = settings.hiddenRare; details.webContents.send('live', live); }
  tellStreet();
  refresh();
  sendStreetToDetails();
});
ipcMain.on('share-room', (event, name, on) => {
  if (!from(event, details) || !OPENABLE.includes(name)) return;
  setSetting('openRooms', OPENABLE.filter((room) => (room === name ? on === true : settings.openRooms.includes(room))));
  if (live) {
    live.life.open = settings.openRooms;
    details.webContents.send('live', live); // before the street, or the tick would jump back for a moment
  }
  tellStreet();
  sendStreetToDetails();
});
ipcMain.on('trip-to', (event, place) => { if (from(event, details)) { trips.wishFor(place); tellTrips(); } });
ipcMain.on('trips-alone', (event, on) => { if (from(event, details)) { trips.mayLeaveAlone(on === true); tellTrips(); } });
ipcMain.on('trip-leave', (event) => {
  const news = from(event, details) ? trips.leave() : null;
  if (!news) return;
  tellTrips();
  announce(tripNews(news, live.trips.crew));
});
ipcMain.on('resize', (event, steps) => { if (from(event, building) && !drag) setSize(settings.size + Math.sign(steps) * SIZES.step); });
ipcMain.on('set-size', (event, size) => { if (from(event, details)) setSize(size); });
ipcMain.on('preview', (event, data) => { if (from(event, details)) { preview = data; refresh(); } });
ipcMain.handle('street-start', (event, name) => {
  if (!from(event, details) || street) return false;
  streetInfo.name = cleanName(name);
  enterStreet(createSecret());
  return true;
});
ipcMain.handle('street-join', (event, invite, name) => {
  if (!from(event, details) || street) return false;
  const secret = fromInvite(invite);
  if (!secret) return false;
  streetInfo.name = cleanName(name);
  enterStreet(secret);
  return true;
});
ipcMain.on('street-change', (event, change) => {
  if (!from(event, details) || !street) return;
  if (typeof change?.name === 'string') streetInfo.name = cleanName(change.name);
  if (typeof change?.hideAway === 'boolean') streetInfo.hideAway = change.hideAway;
  keepStreet();
  tellStreet();
  sendStreetToDetails();
});
ipcMain.on('street-copy', (event) => { if (from(event, details) && street) clipboard.writeText(toInvite(streetInfo.secret)); });
ipcMain.on('street-leave', (event) => { if (from(event, details)) leaveStreet(); });
ipcMain.on('drag', (event, phase) => {
  if (!from(event, building)) return;
  const cursor = screen.getCursorScreenPoint();
  if (phase === 'start') {
    const b = building.getBounds();
    drag = { x: b.x + reach.left - cursor.x, bottom: b.y + b.height - cursor.y };
  }
  if (!drag) return;
  settings.spot = { x: Math.round(cursor.x + drag.x), bottom: Math.round(cursor.y + drag.bottom) };
  place();
  if (phase === 'end') {
    drag = null;
    // Remember where it really ended up, not a point outside the screen
    const b = building.getBounds();
    settings.spot = { x: b.x + reach.left, bottom: b.y + b.height };
    saveSettings();
  }
});

protocol.registerSchemesAsPrivileged([{ scheme: PAGES, privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => open(true));
  app.on('window-all-closed', () => { /* keep living near the clock */ });
  app.whenReady().then(() => {
    // The app's windows may not load anything from the internet. Only two files do: lib/street.js,
    // while you are on a street, and desktop/updates.js, which looks for new versions unless you
    // turn that off. Voices and the game are the exception: public/voice.js connects you to your friends.
    session.defaultSession.webRequest.onBeforeRequest((request, done) => done({ cancel: !/^(file|devtools|data|blob|neighbrick):/.test(request.url) }));
    session.defaultSession.setSpellCheckerEnabled(false); // it would download lists of words
    session.defaultSession.setPermissionRequestHandler((contents, permission, done, { mediaTypes = [] }) => done(mayHear(contents, permission, mediaTypes.length > 0 && mediaTypes.every((type) => type === 'audio'))));
    session.defaultSession.setPermissionCheckHandler((contents, permission, _origin, { mediaType }) => mayHear(contents, permission, mediaType === 'audio'));

    servePages();
    loadSettings();
    life = openLife(join(app.getPath('userData'), 'life.json'));
    trips = openTrips(join(app.getPath('userData'), 'trips.json'));
    rare = openRare(join(app.getPath('userData'), 'rare.json'), life);
    updates = createUpdates({ onChange: () => { buildMenu(); refresh(); sendAbout(); } });
    updates.automatic(settings.updates);
    if (settings.version !== app.getVersion()) {
      if (settings.version) announce(`Updated to version ${app.getVersion()}`);
      settings.version = app.getVersion();
      saveSettings();
    }
    renewStartup();
    createBuilding();
    tray = new Tray(buildingIcon(2));
    tray.on('click', () => open());
    buildMenu();
    restoreStreet();
    if (settings.look === null && !atLogin) openDetails();
    const stop = watchPc(onReading, talk, () => game && game.isFocused());
    const keeping = setInterval(() => keepAll(), 60_000);
    app.on('will-quit', () => { stop(); clearInterval(keeping); keepAll(); });
    for (const pause of ['suspend', 'lock-screen']) powerMonitor.on(pause, () => (game ?? room)?.webContents.send('quiet')); // nobody forgets a microphone
    powerMonitor.on('suspend', () => keepAll());
    powerMonitor.on('resume', () => street?.reconnect());
    app.on('will-quit', () => stopMeasuring?.());
    app.on('before-quit', (event) => {
      if (!street || leaving) return;
      event.preventDefault();
      sayGoodbye().finally(() => app.quit());
    });
    for (const change of ['display-added', 'display-removed', 'display-metrics-changed']) screen.on(change, () => { refresh(); tellStreet(); });
  });
}
