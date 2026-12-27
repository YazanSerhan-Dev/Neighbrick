import { app, BrowserWindow, clipboard, ipcMain, Menu, powerMonitor, screen, session, Tray } from 'electron';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { grown, PARTS, withoutHidden } from '../lib/life.js';
import { publicView } from '../lib/mood.js';
import { watchPc } from '../lib/pc.js';
import { cleanName, cleanRelay, createSecret, fromInvite, joinStreet, toInvite } from '../lib/street.js';
import { sizeFor } from '../public/building.js';
import { GIFTS, growthNews, visitNews } from '../public/words.js';
import { buildingIcon } from './icon.js';
import { openLife } from './life-file.js';
import { boundsFor, cleanSize, defaultSpot, sameScreen, SIZES, windowSize } from './place.js';
import { loadStreet, saveStreet } from './street-file.js';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const WEB = { preload: here('./preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false };
const WORDS = { calm: 'Calm', busy: 'Working hard', gaming: 'Game on', asleep: 'Asleep' };

let settings = { spot: null, size: SIZES.normal, inFront: true, visible: true, hiddenParts: [] };
let building = null;
let details = null;
let tray = null;
let live = null;
let life = null;    // what the building remembers
let news = [];      // small signs above the roof, shown one after another
let preview = null;
let drag = null;
let steppedAside = false;
let reach = { left: 0, right: 0 }; // how far the street goes to each side of the building

const RELAY = cleanRelay(process.env.STREET_RELAY);
let street = null; // the live connection, or null when you live alone
let streetInfo = { secret: null, name: '', hideAway: false };

const settingsFile = () => join(app.getPath('userData'), 'settings.json');
const streetFile = () => join(app.getPath('userData'), 'street.bin');

function loadSettings() {
  try {
    const saved = JSON.parse(readFileSync(settingsFile(), 'utf8'));
    if (Number.isFinite(saved.spot?.x) && Number.isFinite(saved.spot?.bottom)) settings.spot = { x: saved.spot.x, bottom: saved.spot.bottom };
    settings.size = cleanSize(saved.size);
    for (const key of ['inFront', 'visible']) if (typeof saved[key] === 'boolean') settings[key] = saved[key];
    if (Array.isArray(saved.hiddenParts)) settings.hiddenParts = Object.keys(PARTS).filter((name) => saved.hiddenParts.includes(name));
  } catch { /* first start, or an unreadable file: keep the defaults */ }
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
  const { mood, floors, parts } = live.public;
  return { mood: streetInfo.hideAway && mood === 'asleep' ? 'calm' : mood, floors, parts, name: streetInfo.name };
}

function tellStreet() {
  if (street && live) street.show(forNeighbours());
}

function sendStreetToDetails() {
  details?.webContents.send('street', {
    active: street !== null,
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
    onChange: () => { keepStreet(); refresh(); sendStreetToDetails(); },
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
  building?.webContents.send('shown', { ...data, neighbours: neighbours(), visits: visits(), news: news[0]?.text ?? '' });
  tray?.setToolTip(`Neighbrick: ${WORDS[data.public.mood]}, ${data.public.floors} floors`);
}

function onReading({ mood, here, ...data }) {
  const before = grown(life.hours);
  life.add({ mood, here });
  const { floors, parts } = grown(life.hours);
  live = {
    ...data,
    life: { hours: life.hours, since: life.since, hidden: settings.hiddenParts },
    public: publicView({ mood, floors, parts: withoutHidden(parts, settings.hiddenParts) }),
  };
  const grew = growthNews(before, { floors, parts });
  if (grew.length) { life.keep(); announce(...grew); }
  // Step aside only for a full-screen app on the same screen as the building
  const physical = data.fullScreenOn && screen.screenToDipRect(null, data.fullScreenOn);
  steppedAside = sameScreen(physical, currentDisplay().bounds);
  // News waits until somebody is there to read it
  if (news.length && here && building?.isVisible() && (news[0].left -= 2) < 0) news.shift();
  tellStreet();
  refresh();
  updateVisibility();
  details?.webContents.send('live', data);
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
  building.on('session-end', () => life.keep()); // Windows is shutting down
  building.webContents.on('did-finish-load', refresh);
  building.loadFile(here('../public/desktop.html'));
}

function openDetails() {
  if (details) {
    if (details.isMinimized()) details.restore();
    return details.focus();
  }
  details = new BrowserWindow({
    width: 1080, height: 780, minWidth: 380, minHeight: 560, show: false, backgroundColor: '#18284f',
    title: 'Neighbrick', icon: buildingIcon(4), autoHideMenuBar: true, webPreferences: WEB,
  });
  details.removeMenu();
  lockDown(details);
  details.once('ready-to-show', () => details?.show());
  details.webContents.on('did-finish-load', () => { details?.webContents.send('size', settings.size); if (live) details?.webContents.send('live', live); sendStreetToDetails(); });
  details.on('closed', () => { details = null; preview = null; refresh(); });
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
  menu = Menu.buildFromTemplate([
    { label: 'Look closer', click: openDetails },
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
  ]));
}

const from = (event, window) => window !== null && event.sender === window.webContents;

ipcMain.on('solid', (event, on) => { if (from(event, building)) building.setIgnoreMouseEvents(!on, { forward: true }); });
ipcMain.on('open-details', (event) => { if (from(event, building)) openDetails(); });
ipcMain.on('open-menu', (event) => { if (from(event, building)) tray?.popUpContextMenu(menu); });
ipcMain.on('open-visit-menu', (event, id) => { if (from(event, building)) openVisitMenu(id); });
ipcMain.on('news-read', (event) => { if (from(event, building) && news.length) { news.shift(); refresh(); } });
ipcMain.handle('visit', (event, id, what) => (from(event, details) ? visit(id, what) : 'failed'));
ipcMain.on('show-part', (event, name, on) => {
  if (!from(event, details) || !Object.hasOwn(PARTS, name)) return;
  setSetting('hiddenParts', Object.keys(PARTS).filter((part) => (part === name ? !on : settings.hiddenParts.includes(part))));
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
    // Only lib/street.js talks to the outside, and only while you are on a street.
    session.defaultSession.webRequest.onBeforeRequest((request, done) => done({ cancel: !/^(file|devtools|data|blob):/.test(request.url) }));
    session.defaultSession.setPermissionRequestHandler((_contents, _permission, done) => done(false));

    loadSettings();
    life = openLife(join(app.getPath('userData'), 'life.json'));
    createBuilding();
    tray = new Tray(buildingIcon(2));
    tray.on('click', openDetails);
    buildMenu();
    restoreStreet();
    const stop = watchPc(onReading);
    const keeping = setInterval(() => life.keep(), 60_000);
    app.on('will-quit', () => { stop(); clearInterval(keeping); life.keep(); });
    powerMonitor.on('suspend', () => life.keep());
    powerMonitor.on('resume', () => street?.reconnect());
    let saidGoodbye = false;
    app.on('before-quit', (event) => {
      if (!street || saidGoodbye) return;
      // Turn off our lights on the street first, but never keep the PC waiting for long
      event.preventDefault();
      saidGoodbye = true;
      keepStreet();
      Promise.race([street.close(), new Promise((resolve) => setTimeout(resolve, 2000))]).finally(() => app.quit());
    });
    for (const change of ['display-added', 'display-removed', 'display-metrics-changed']) screen.on(change, place);
  });
}
