import { app, BrowserWindow, clipboard, ipcMain, Menu, powerMonitor, screen, session, shell, Tray } from 'electron';
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createEvents, EXAMPLE_EVENTS } from '../lib/events.js';
import { cleanColor, COLORS, grown, PARTS, withoutHidden } from '../lib/life.js';
import { publicView } from '../lib/mood.js';
import { watchPc } from '../lib/pc.js';
import { onlyOpen, ROOMS, roomsGrown } from '../lib/rooms.js';
import { NO_FINDS } from '../lib/trips.js';
import { cleanName, cleanRelay, createSecret, fromInvite, joinStreet, toInvite } from '../lib/street.js';
import { LOOKS, sizeFor } from '../public/building.js';
import { deliveredNews, eventNews, GIFTS, growthNews, roomNews, tripNews, visitNews } from '../public/words.js';
import { buildingIcon } from './icon.js';
import { openLife, openTrips } from './life-file.js';
import { boundsFor, cleanSize, defaultSpot, sameScreen, SIZES, windowSize } from './place.js';
import { measureDisk } from './space.js';
import { loadStreet, saveStreet } from './street-file.js';
import { createUpdates } from './updates.js';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const WEB = { preload: here('./preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false };
const WORDS = { calm: 'Calm', busy: 'Working hard', gaming: 'Game on', asleep: 'Asleep' };

let settings = { spot: null, size: SIZES.normal, inFront: true, visible: true, hiddenParts: [], openRooms: [], color: 0, colorPicked: false, updates: true, problems: true, disks: {}, version: '' };
let building = null;
let details = null;
let tray = null;
let live = null;
let life = null;    // what the building remembers
let trips = null;   // where the residents went, and what they brought home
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
let streetInfo = { secret: null, name: '', hideAway: false };

const OPENABLE = [...ROOMS, 'museum']; // what you can open to visitors
const settingsFile = () => join(app.getPath('userData'), 'settings.json');
const streetFile = () => join(app.getPath('userData'), 'street.bin');

function loadSettings() {
  try {
    const saved = JSON.parse(readFileSync(settingsFile(), 'utf8'));
    if (Number.isFinite(saved.spot?.x) && Number.isFinite(saved.spot?.bottom)) settings.spot = { x: saved.spot.x, bottom: saved.spot.bottom };
    settings.size = cleanSize(saved.size);
    settings.color = cleanColor(saved.color) ?? 0;
    for (const key of ['inFront', 'visible', 'colorPicked', 'updates', 'problems']) if (typeof saved[key] === 'boolean') settings[key] = saved[key];
    if (typeof saved.version === 'string') settings.version = saved.version;
    for (const [name, { left, told }] of Object.entries(saved.disks ?? {})) if (/^[A-Z]$/.test(name)) settings.disks[name] = { left: Number(left) || 0, told: Number(told) || 0 };
    if (Array.isArray(saved.hiddenParts)) settings.hiddenParts = Object.keys(PARTS).filter((name) => saved.hiddenParts.includes(name));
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

const NEWS_SECONDS = 20;
function announce(...texts) {
  news = [...news, ...texts.map((text) => ({ text, left: NEWS_SECONDS }))].slice(-5);
  refresh();
}

/** What friends are told. Examples from the details window never get here. */
function forNeighbours() {
  const { mood, floors, parts, color } = live.public;
  return { mood: streetInfo.hideAway && mood === 'asleep' ? 'calm' : mood, floors, parts, color, name: streetInfo.name, rooms: onlyOpen(live.rooms, settings.openRooms), finds: settings.openRooms.includes('museum') ? live.trips.finds : NO_FINDS };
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
  street = joinStreet({
    secret, saved, relay: RELAY,
    onChange: () => { avoidSameColor(); keepStreet(); refresh(); sendStreetToDetails(); },
    onVisit: (visit) => announce(visitNews(visit)),
  });
  keepStreet();
  tellStreet();
  refresh();
  sendStreetToDetails();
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
  if (!building) return;
  const want = settings.visible && !steppedAside && live !== null;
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
  building?.webContents.send('shown', { ...data, trips: live?.trips ?? null, me: street?.me ?? null, neighbours: neighbours(), visits: visits(), news: news[0]?.text ?? '', update: updateToOffer(), events: exampleEvent ? [exampleEvent] : data.events ?? [] });
  tray?.setToolTip(`Neighbrick: ${WORDS[data.public.mood]}, ${data.public.floors} floors`);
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
}

/** After you decided something about a trip. */
function tellTrips() {
  if (live) live.trips = trips.view();
  trips.keep();
  refresh();
  if (live) details?.webContents.send('live', live);
}

function onReading({ mood, here, facts, room, lately, music, ...data }) {
  const before = grown(life.hours), roomsBefore = roomsGrown(life.rooms);
  life.add({ mood, here, room, music });
  const { floors, parts } = grown(life.hours), rooms = roomsGrown(life.rooms);
  const travelled = trips.step({ here, floors });
  live = {
    ...data,
    events: eventsNow(facts),
    // The inside of your building. Friends get only the rooms you opened, in forNeighbours.
    rooms, room: lately, music, trips: trips.view(),
    life: { hours: life.hours, rooms: life.rooms, since: life.since, hidden: settings.hiddenParts, open: settings.openRooms },
    public: publicView({ mood, floors, color: settings.color, parts: withoutHidden(parts, settings.hiddenParts) }),
  };
  const grew = [...growthNews(before, { floors, parts }), ...roomNews(roomsBefore, rooms)];
  grew.push(...travelled.map((news) => tripNews(news, live.trips.crew)));
  if (grew.length) { keepAll(); announce(...grew); }
  // Step aside only for a full-screen app on the same screen as the building
  const physical = data.fullScreenOn && screen.screenToDipRect(null, data.fullScreenOn);
  steppedAside = sameScreen(physical, currentDisplay().bounds);
  // News waits until somebody is there to read it
  if (news.length && here && building?.isVisible() && (news[0].left -= 2) < 0) news.shift();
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

/** `at` is what you see first: 'event', 'inside' (your rooms) or the id of a neighbour (theirs). */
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
  details.webContents.on('did-finish-load', () => { details?.webContents.send('size', settings.size); if (live) details?.webContents.send('live', live); sendStreetToDetails(); sendAbout(); if (at) details?.webContents.send('look-at', at); });
  details.on('closed', () => { details = null; preview = null; exampleEvent = null; stopMeasuring?.(); stopMeasuring = null; places = []; refresh(); });
  details.loadFile(here('../public/index.html'));
}

function setSetting(key, value) {
  settings[key] = value;
  saveSettings();
  if (key === 'inFront') building?.setAlwaysOnTop(value);
  if (key === 'size') { place(); details?.webContents.send('size', value); }
  updateVisibility();
  buildMenu();
}

function setSize(size) {
  const next = cleanSize(size);
  if (next !== settings.size) setSetting('size', next);
}

// When started from the source folder, Windows has to be told which folder to open
const startup = () => (app.isPackaged ? {} : { path: process.execPath, args: [app.getAppPath()] });
let menu = null;

function buildMenu() {
  const startsWithWindows = app.getLoginItemSettings(startup()).openAtLogin;
  const next = updates?.state.status === 'ready' ? updates.state.next : null;
  menu = Menu.buildFromTemplate([
    { label: `Restart to update to ${next}`, visible: next !== null, click: restartToUpdate },
    { type: 'separator', visible: next !== null },
    { label: 'Look closer', click: () => openDetails() },
    { label: 'Show on desktop', type: 'checkbox', checked: settings.visible, click: (item) => setSetting('visible', item.checked) },
    { type: 'separator' },
    { label: 'Bigger', enabled: settings.size < SIZES.max, click: () => setSize(settings.size + 0.5) },
    { label: 'Smaller', enabled: settings.size > SIZES.min, click: () => setSize(settings.size - 0.5) },
    { label: 'Normal size', enabled: settings.size !== SIZES.normal, click: () => setSize(SIZES.normal) },
    { type: 'separator' },
    { label: 'Keep in front of other windows', type: 'checkbox', checked: settings.inFront, click: (item) => setSetting('inFront', item.checked) },
    { label: 'Move back to the corner', click: () => { settings.spot = null; saveSettings(); place(); } },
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

ipcMain.on('solid', (event, on) => { if (from(event, building)) building.setIgnoreMouseEvents(!on, { forward: true }); });
ipcMain.on('open-details', (event, at) => { if (from(event, building)) openDetails(at === 'event' ? 'event' : 'inside'); });
ipcMain.on('open-menu', (event) => { if (from(event, building)) tray?.popUpContextMenu(menu); });
ipcMain.on('open-visit-menu', (event, id) => { if (from(event, building)) openVisitMenu(id); });
ipcMain.on('news-read', (event) => { if (from(event, building) && news.length) { news.shift(); refresh(); } });
ipcMain.handle('visit', (event, id, what) => (from(event, details) ? visit(id, what) : 'failed'));
ipcMain.on('update-now', (event) => { if (from(event, building) || from(event, details)) restartToUpdate(); });
ipcMain.on('update-later', (event) => { if (from(event, building)) { askAfter = Date.now() + ASK_AGAIN_MS; refresh(); } });
ipcMain.on('look-for-updates', (event) => { if (from(event, building) || from(event, details)) updates.look(); });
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

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { setSetting('visible', true); openDetails(); });
  app.on('window-all-closed', () => { /* keep living near the clock */ });
  app.whenReady().then(() => {
    // The app's windows may not use the internet or ask for permissions.
    // Only two files talk to the outside: lib/street.js, while you are on a street, and
    // desktop/updates.js, which looks for new versions unless you turn that off.
    session.defaultSession.webRequest.onBeforeRequest((request, done) => done({ cancel: !/^(file|devtools|data|blob):/.test(request.url) }));
    session.defaultSession.setPermissionRequestHandler((_contents, _permission, done) => done(false));

    loadSettings();
    life = openLife(join(app.getPath('userData'), 'life.json'));
    trips = openTrips(join(app.getPath('userData'), 'trips.json'));
    updates = createUpdates({ onChange: () => { buildMenu(); refresh(); sendAbout(); } });
    updates.automatic(settings.updates);
    if (settings.version !== app.getVersion()) {
      if (settings.version) announce(`Updated to version ${app.getVersion()}`);
      settings.version = app.getVersion();
      saveSettings();
    }
    createBuilding();
    tray = new Tray(buildingIcon(2));
    tray.on('click', () => openDetails());
    buildMenu();
    restoreStreet();
    const stop = watchPc(onReading);
    const keeping = setInterval(() => keepAll(), 60_000);
    app.on('will-quit', () => { stop(); clearInterval(keeping); keepAll(); });
    powerMonitor.on('suspend', () => keepAll());
    powerMonitor.on('resume', () => street?.reconnect());
    app.on('will-quit', () => stopMeasuring?.());
    app.on('before-quit', (event) => {
      if (!street || leaving) return;
      event.preventDefault();
      sayGoodbye().finally(() => app.quit());
    });
    for (const change of ['display-added', 'display-removed', 'display-metrics-changed']) screen.on(change, place);
  });
}
