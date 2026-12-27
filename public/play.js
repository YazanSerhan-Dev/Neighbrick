// The game: your own eyes on your street. Everybody has a building with their room in it, and shares a living
// room. Friends who play too walk around with you, and everybody else sits at their desk, like in the other looks.
import { cleanDesk, kindsOf, PLAIN_DESK } from '../lib/desk.js';
import { COTTAGE, frontOf } from '../lib/block.js';
import { ARCADE, ARMCHAIR, BENCH, BIG_WINDOW, DESK, FRONT_DOOR, HOME, MOST_ROOMS, SOFA, TABLE, WARDROBE, fromPart, roomSpot } from '../lib/house.js';
import { createFollower } from '../lib/follow.js';
import { onlyEarned, starter } from '../lib/outfit.js';
import { barsFor, cleanBest, createLimit, createPing, createShared, doorFor, GAMES, hits, packMove, PILLOWS, REACH, readAct, readMove, roomsFor } from '../lib/together.js';
import { BODY, doorSpot, fly, lookFar, seatsOf, solidsOf, walk, whereIs as spotAt } from '../lib/walk.js';
import { createCloset } from './closet.js';
import { HOW, MAKE, TITLES, W as DOTS_W, H as DOTS_H } from './game/arcade.js';
import { createBody } from './game/bodies.js';
import { createCrowd, dress } from './game/crowd.js';
import { createDraw, lightAt, loadWorld } from './game/draw.js';
import { clamp, dot, lens, looking, matrix, mix, norm, onScreen, place, soft, standing, sub, times, turnBy, wayOf } from './game/maths.js';
import { MOVE_IDS, MOVES, ACTS } from './game/moves.js';
import { createOutside } from './game/outside.js';
import { createPanels } from './game/panels.js';
import { createSounds } from './game/sounds.js';
import { createTraffic } from './game/traffic.js';
import { LOOKS } from './colors.js';
import { isWithUs } from './mic.js';
import { paintScreen } from './onscreen.js';
import { createVoice } from './voice.js';

const $ = (id) => document.getElementById(id), canvas = $('view'), still = matchMedia('(prefers-reduced-motion: reduce)');
const NOBODY = '0'.repeat(16), WALLS = ['#c99a89', '#d9c096', '#96a6bf', '#9db09f', '#b592a7', '#ddd1ba', '#a09eae'], PLAIN = 5, FAR = 2.3;
const lin = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2), nameOf = (who) => who.name || 'A neighbour', TAU = Math.PI * 2;
const wish = JSON.parse(localStorage.getItem('game') ?? 'null') ?? {}; // how you like to play
const like = { mouse: clamp(Number(wish.mouse) || 1, 0.3, 2.5), fov: clamp(Number(wish.fov) || 74, 55, 95), sharp: ['auto', 'best', 'fast'].includes(wish.sharp) ? wish.sharp : 'auto', sound: wish.sound !== false, view: [0, 1, 2].includes(wish.view) ? wish.view : 0 };
const keepLikes = () => localStorage.setItem('game', JSON.stringify(like));

function trouble(text) { $('problem').textContent = text; $('problem').hidden = false; $('pause').hidden = true; $('ask').hidden = true; }

// The house and everything in it ----------------------------------------------------------

let draw, world, people, outside;
try {
  const picture = async () => createImageBitmap(await (await fetch('game/pictures.webp')).blob()); let pictures;
  [world, people, pictures] = await Promise.all([loadWorld('game/world.bin'), loadWorld('game/people.bin'), picture()]); draw = await createDraw(canvas, world, pictures); draw.outside = outside = createOutside(draw);
} catch (error) { trouble('This PC can’t show the game. It needs a graphics card with WebGL 2.'); throw error; }
canvas.addEventListener('webglcontextlost', () => trouble('The graphics card needed a break. Close the game and open it again.'));
createCrowd(draw, people); const panels = createPanels(draw), sounds = createSounds(); sounds.on = like.sound;

const seats = seatsOf(), L = world.lamps.house, LAMPS = { living: L.slice(0, 4) };
const dens = Array.from({ length: MOST_ROOMS }, (_, i) => {
  const s = roomSpot(i), model = standing(s.x, 0, s.z, s.yaw), k = Math.cos(s.yaw), turn = (v) => (v ? [v[0] * k, v[1], v[2] * k] : undefined), at = fromPart(s, DESK.x, DESK.z, DESK.yaw), lamps = world.lamps.den.map((l) => ({ ...l, p: place(model, l.p), u: turn(l.u), v: turn(l.v) }));
  return { i, spot: s, model, lamps, all: lamps.slice(0, 4), desk: standing(at.x, 0, at.z, at.yaw), handle: doorSpot(i), front: frontOf(i), wall: lin(WALLS[PLAIN]), who: null, set: null, setIs: '', open: 0, on: [0, 0, 0, 1] };
});
const glowOf = (l) => ({ p: l.p, size: l.r > 0.06 ? 0.62 : l.r > 0.03 ? 0.4 : 0.11, near: 0.16, color: l.e.map((v) => v / l.e[0]), much: l.r > 0.06 ? 0.35 : 0.3 }), GLOWS = L.map((l) => ({ ...glowOf(l), g: l.g, flat: !!l.u })).filter((g) => !g.flat);
const HOMES = [[SOFA, -0.74, 0.68, 0.0, 0.45], [SOFA, 0.76, 0.68, 0.02, -0.4], [ARMCHAIR, 0.02, 0.7, -0.12, 0.1], [BENCH, 0.0, 0.62, -0.02, 0.2]].map(([at, x, y, z, turn]) => { const s = fromPart(at, x, z, turn); return { p: [s.x, y, s.z], yaw: s.yaw }; });
const BOWL = [TABLE.x - 0.04 * Math.cos(TABLE.yaw) - 0.12 * Math.sin(TABLE.yaw), 0.47, TABLE.z - 0.12 * Math.cos(TABLE.yaw) + 0.04 * Math.sin(TABLE.yaw)], MACHINE = fromPart(ARCADE, 0, 0), MIRROR = (() => { const s = fromPart(WARDROBE, -0.32, 0.2925), f = fromPart(WARDROBE, -0.32, 1.2925); return { p: [s.x, 1.1, s.z], n: [f.x - s.x, 0, f.z - s.z] }; })();

// Who is here -----------------------------------------------------------------------------

/** Where a place is: the number of somebody's room, or "home", or "street". Where nobody lives there is only grass. */
const whereIs = (x, z) => { const at = spotAt(x, z); return typeof at === 'number' && !dens[at].who ? 'street' : at; };
let data = null, me = null, myId = NOBODY, shared = createShared(NOBODY), together = false, solids = [], still_ = [], doorsAre = '', leaving = false;
const STARTS = [[-0.62, 5.3], [-1.35, 5.05], [0.12, 5.05], [-1, 4.45], [-0.25, 4.45], [0.75, 4.6], [-1.75, 4.4], [1.35, 4.95]]; // so friends don't come in on top of each other
const others = new Map(); // id -> what we know about a friend
const my = { x: -0.62, y: 0, z: 5.3, vx: 0, vy: 0, vz: 0, ground: true, dizzy: 0, yaw: Math.PI, pitch: -0.05, body: createBody(0.3), bodyYaw: Math.PI, seat: null, move: null, moveAt: 0, act: null, actAt: 0, hold: -1, corn: 0, hurtAt: -9, slapped: -9, fit: '' };
const pillows = HOMES.map((h, i) => ({ i, p: [...h.p], v: [0, 0, 0], yaw: h.yaw, tilt: -0.3, spin: 0, still: true, held: null, by: null, at: 0, late: 0 })), corn = [], stars = [];
let now = performance.now() / 1000, playing = false, view = like.view, eye = [0, 1.6, 0], dir = [0, 0, -1], camera = null, thing = null, ring = null; // ring: who knocks at your door

const doorRule = (den) => (den.who?.own ? data.me.door : den.who?.door ?? 0);
const isOpen = (i) => { const den = dens[i]; return !!den.who && shared.get(`door${i}`, doorRule(den) === 1 ? 1 : 0) === 1; };
const isHome = (who) => who.own || (who.mood !== 'off');
/** The little roof over the front door is only in the way of the camera. */
const PORCH = [{ x: FRONT_DOOR.x, z: -0.62, a: 0.95, b: 0.45, low: 2.24, high: 2.62, c: 1, s: 0 }];
const frontOpen = () => shared.get('front', 1) === 1; let frontIs = 1;
function newSolids() { const is = dens.map((d) => (!d.who ? '-' : isOpen(d.i) ? 1 : 0)).join('') + frontOpen(); if (is !== doorsAre) { doorsAre = is; still_ = solidsOf((i) => (i === 'front' ? frontOpen() : isOpen(i)), (i) => !!dens[i].who); solids = [...still_, ...traffic.walls()]; } }
/** Everything the light depends on, for a place in the house. */
function lightFor(p) { const at = whereIs(p[0], p[2]); if (typeof at === 'number') { const den = dens[at]; return { air: world.air.den, on: den.on, lamps: den.all, in: (q) => { const x = q[0] - den.spot.x, z = q[2] - den.spot.z, k = Math.cos(den.spot.yaw); return [x * k, q[1], z * k]; }, turned: den.spot.yaw !== 0 }; } return at === 'home' ? { air: world.air.house, on: lampsOn, lamps: LAMPS.living, in: (q) => q, turned: false } : null; }
const lampsOn = [1, 1, 0, 1], ALL_ON = [1, 1, 1, 1];
/** In an open door it is a bit of both: the light of the room and the light of the street. From 0 to 1, how much is street. */
function outdoors([x, , z]) { const at = whereIs(x, z); if (at === 'street') { const d = Math.abs(x - FRONT_DOOR.x) < 0.6 && z > -1 && frontIs > 0.5 ? clamp((-0.1 - z) / 0.7) : 1; return 0.5 + d * 0.5; } const den = typeof at === 'number' ? dens[at] : null, h = den ? den.handle : { x: FRONT_DOOR.x, z: -0.1 }; return (den ? den.open : frontIs) > 0.4 && Math.abs(x - h.x) < 0.75 ? 0.5 * (1 - clamp(Math.abs(z - h.z) / 0.9)) : 0; }
function cubeFor(p, low, high) {
  const out = outdoors(p); if (out < 0.999 && out > 0.001) { const at = whereIs(p[0], p[2]), room = at === 'street' ? [p[0], p[1], p[2] > -2 && Math.abs(p[0] - FRONT_DOOR.x) < 1 ? 0.12 : p[2]] : p, l = lightFor(room); if (l) { const a = roomCube(l, room, low, high), b = outside.cube(p, low, high); return { cube: a.cube.map((v, i) => mix(v, b[i], out)), heights: a.heights, on: a.on, lamps: a.lamps, out }; } }
  if (out > 0.5) return { cube: outside.cube(p, low, high), heights: [p[1] + low, p[1] + high], on: ALL_ON, lamps: outside.lampsAt(p), out: 1 }; return roomCube(lightFor(p), p, low, high);
}
function roomCube(l, p, low, high) { const cube = new Float32Array(36); cube.set(lightAt(l.air, l.in([p[0], p[1] + low, p[2]]), l.on, l.turned)); cube.set(lightAt(l.air, l.in([p[0], p[1] + high, p[2]]), l.on, l.turned), 18); return { cube, heights: [p[1] + low, p[1] + high], on: l.on, lamps: l.lamps }; }

/** Cars, bikes and skateboards. */
const traffic = createTraffic({ my, others, sounds, get myId() { return myId; }, get solids() { return still_; }, isPlaying: (o) => isPlaying(o), get: (key) => shared.get(key), set: (key, v) => set(key, v), hurt: (d, much, how) => hurt(d, much, how), toast: (text) => toast(text) });

function moveIn(who) {
  const o = { who, body: createBody(parseInt(who.id.slice(0, 4), 16) / 6553), fit: '', walk: createFollower({ clear: clearWay }), pos: null, act: null, actAt: 0, ping: createPing(), many: createLimit(), best: cleanBest(null), tag: document.createElement('div'), says: null, shown: null, seatWas: null }; o.tag.className = 'name'; o.tag.append(document.createElement('b')); $('names').append(o.tag); return o;
}
const isPlaying = (o) => together && o.who.play && o.walk.newest !== null && performance.now() - o.walk.heard < 12_000 && voice.with(o.who.id).line !== 'left';
/** How much of a way is free of walls, from 0 to 1. */
function clearWay([x, y, z], to) { const dx = to[0] - x, dz = to[2] - z, l = Math.hypot(dx, dz); return l < 1e-3 ? 1 : clamp((lookFar(solids, [x, y + 0.3, z], [dx / l, 0, dz / l], l + BODY) - BODY) / l); }
function wearOf(o) { const fit = onlyEarned(o.told ?? o.who.fit ?? starter(o.who.person ?? parseInt(o.who.id.slice(-2), 16)), o.who.rare ?? ''); if (fit !== o.fit) { o.fit = fit; o.body.look = dress(fit); o.face = null; } }

function show(next) {
  const first = data === null; data = next; me = { ...data.me, own: true }; const id = me.id ?? NOBODY; if (id !== myId || first) { myId = id; shared = createShared(id); doorsAre = ''; traffic.reset(); }
  if (first) [my.x, my.z] = STARTS[parseInt(id.slice(-2), 16) % STARTS.length];
  if (!my.fit) { my.fit = onlyEarned(me.fit ?? starter(me.person ?? 0), me.rare); my.body.look = dress(my.fit); }
  for (const [key, o] of others) if (!data.neighbours.some((n) => n.id === key)) { o.tag.remove(); others.delete(key); }
  for (const who of data.neighbours) { let o = others.get(who.id); if (!o) others.set(who.id, o = moveIn(who)); o.who = who; if (!who.play) { o.walk.forget(); o.told = null; } wearOf(o); o.tag.firstChild.textContent = nameOf(who); }
  const rooms = roomsFor([myId, ...others.keys()]); for (const den of dens) { den.who = null; for (const [who, i] of rooms) if (i === den.i) den.who = who === myId ? me : others.get(who)?.who ?? null; den.wall = lin(WALLS[(den.who?.color ?? PLAIN) % 7]); furnish(den); } outside.settle(dens.map(({ who }) => who && { name: nameOf(who), color: who.color, floors: who.floors ?? 5, parts: who.parts ?? {}, mood: who.mood, cpu: who.cpu, memory: who.memory }));
  together = me.play === true; voice.update(together && me.id ? me.id : null, data.neighbours.filter((n) => n.voice && isWithUs(n)).map((n) => n.id)); newSolids();
  if (first) { ready(); } menuNow();
}
function furnish(den) { const desk = den.who ? cleanDesk(den.who.desk) ?? PLAIN_DESK : null, is = JSON.stringify(desk); if (is === den.setIs) return; den.set?.forget(); den.setIs = is; den.set = desk && panels.deskOf(desk, den.desk); den.tower = desk?.tower === true; }

// What friends tell us ----------------------------------------------------------------------

const voice = createVoice({ media: navigator.mediaDevices, send: (calls) => window.pc.call(calls), changed: () => micNow(), lines: { moves: { id: 1, ordered: false, maxRetransmits: 0 }, acts: { id: 2 } }, opened(id, line) { if (line === 'acts') greet(id); else others.get(id)?.walk.forget(); }, heard(id, line, text) { const o = others.get(id); if (o && o.many(performance.now())) (line === 'moves' ? hearMove : hearAct)(o, text); } });
const tell = (what, id = null) => voice.tell('acts', JSON.stringify(what), id);
function greet(id) { tell({ k: 'hi', fit: my.fit, best: data.me.best }, id); for (const one of shared.all()) tell(one, id); tell({ k: 'ping', t: Math.round(performance.now()) }, id); }

function hearMove(o, text) { const m = readMove(text); if (m) o.walk.hear(m, performance.now()); }
/** Where I was when a friend saw me there. They see everybody a little late, and a slap that looks right should hit. */
const trail = [];
function whereWas(at) { if (at === null || !trail.length || at < trail[0].at) return my; return trail.findLast((p) => p.at <= at) ?? my; }
function hearAct(o, text) {
  const m = readAct(text), t = performance.now(); if (!m) return; const at = o.pos ?? { x: 0, y: 0, z: 5 }, p = [at.x, at.y + 1.2, at.z];
  if (m.k === 'hi') { const news = o.told === undefined || o.told === null; o.told = m.fit; o.best = m.best; window.pc.gameSeen(o.who.id, m.best); wearOf(o); if (news) toast(`${nameOf(o.who)} is here`), sounds.play('note'); }
  else if (m.k === 'set') { const old = shared.get(m.key); if (mayChange(o, m) && shared.hear(m)) changed(m.key, old, m.v, m.by === o.who.id); }
  else if (m.k === 'act') { o.act = m.a; o.actAt = now; if (m.a === 'hurt') { shine(o); if (now - my.slapped > 0.6) sounds.play('slap', p); sounds.play('oof', p); } else if (m.a === 'slap' || m.a === 'throw') sounds.play('swish', p); }
  else if (m.k === 'slap') { if (o.pos && isPlaying(o) && [o.pos, o.walk.newest].some((from) => hits(from, m.d, whereWas(m.at), REACH + 0.55))) hurt(m.d, 3.7, 'slap'); }
  else if (m.k === 'corn') pop(m.p, m.v, m.s);
  else if (m.k === 'knock') { const den = dens[m.room]; sounds.play('knock', [den.handle.x, 1.2, den.handle.z], 1.2); if (den.who?.own) { ring = { name: nameOf(o.who), until: now + 20, room: m.room }; toast(`${nameOf(o.who)} knocks at your door. Press O to open it.`, 8); } }
  else if (m.k === 'sound') sounds.play(m.s, m.s === 'bell' ? BELL : m.s === 'purr' ? CAT : p, m.s === 'horn' ? 4 : 2);
  else if (m.k === 'best') { if (m.n > o.best[m.g]) { o.best[m.g] = m.n; window.pc.gameSeen(o.who.id, o.best); toast(`${nameOf(o.who)}: ${m.n} in ${TITLES[GAMES[m.g]]}`); } }
  else if (m.k === 'ping') tell({ k: 'pong', t: m.t }, o.who.id); else if (m.k === 'pong') { const ms = t - m.t; if (ms >= 0 && ms < 20_000) o.ping.add(ms); }
}
/** Doors keep their rule, whatever another PC says. */
function mayChange(o, { key, v, by }) { const door = /^door(\d)$/.exec(key); if (!door || v === 0) return true; const den = dens[door[1]], inside = o.pos && whereIs(o.pos.x, o.pos.z) === den.i; return by === myId || !den.who || by !== o.who.id || doorFor({ rule: doorRule(den), owner: den.who.id === by, inside }) === 'open'; }

/** Something that belongs to everybody is different now. */
function changed(key, old, v, live = true) {
  if (/^pillow/.test(key)) { const q = pillows[key.at(-1)]; if (typeof v === 'string') { q.held = v; q.still = false; if (live) sounds.play('take', q.p); } else { Object.assign(q, { held: null, still: false, p: v.slice(0, 3), v: v.slice(3), by: shared.who(key), at: now, late: 0, spin: 6 + Math.hypot(...v.slice(3)) }); if (!live) { q.late = 12; } } return; }
  if (/^ride/.test(key)) { traffic.hear(Number(key.at(-1)), v); return; } if (key === 'front') { newSolids(); if (live && old !== v) sounds.play(v ? 'open' : 'shut', [FRONT_DOOR.x, 1.1, -0.1]); return; }
  if (/^door/.test(key)) { newSolids(); const den = dens[key.at(-1)]; if (live && old !== v) sounds.play(v ? 'open' : 'shut', [den.handle.x, 1.1, den.handle.z]); return; }
  if (key === 'record') sounds.record(v === 1); if (live && old !== v) sounds.play('click', { lamp: [0.35, 2, 2], stand: [3.38, 1.5, 1.75], tv: [-1.6, 0.8, 2.1], record: [2.16, 0.8, 0.24] }[key] ?? (key.startsWith('light') ? [dens[key.at(-1)].handle.x, 1.2, dens[key.at(-1)].handle.z] : null));
}
function set(key, v) { const old = shared.get(key); tell(shared.set(key, v)); changed(key, old, v); }

// What you do ----------------------------------------------------------------------------------

const held = new Set(); let steer = { x: 0, y: 0 }, wheelOpen = false, wheelWay = [0, 0], tabOpen = false, talkOpen = false, playingAt = null; // playingAt: the arcade machine
const act = (a) => { my.act = a; my.actAt = now; tell({ k: 'act', a }); };
function standUp() { if (!my.seat) return; const s = my.seat, side = s.side ?? 0, out = s.out; my.seat = null; my.x = s.x + Math.sin(s.yaw) * out * (side ? 0 : 1) + Math.cos(s.yaw) * out * side; my.z = s.z + Math.cos(s.yaw) * out * (side ? 0 : 1) - Math.sin(s.yaw) * out * side; my.y = 0; my.vx = my.vz = my.vy = 0; my.ground = true; playingAt = null; for (let i = 0; i < 6; i++) walk(my, {}, 1 / 60, solids); }
function sitDown(s) { my.move = null; if (my.hold >= 0) drop(); my.seat = s; my.vx = my.vz = my.vy = 0; my.yaw = s.yaw; my.bodyYaw = s.yaw; my.pitch = -0.08; my.x = s.x; my.z = s.z; my.y = 0; sounds.play('sit', [s.x, 0.6, s.z]); }
const takenBy = (s) => { for (const o of others.values()) if (o.seat === s) return o; return null; };
function drop() { if (my.hold >= 0 && my.hold < PILLOWS) { const [x, z] = [Math.sin(my.yaw), Math.cos(my.yaw)]; set(`pillow${my.hold}`, [my.x + x * 0.3, my.y + 1.1, my.z + z * 0.3, x * 0.8, 0.4, z * 0.8].map(cut)); } my.hold = -1; my.corn = 0; }
const cut = (n) => Math.round(n * 1000) / 1000;

function hurt(d, much, how) {
  if (now - my.hurtAt < 0.65 || closet.isOpen || !playing) return; my.hurtAt = now; if (traffic.on) { if (traffic.kind === 'car') { act('hurt'); shine(null); sounds.play('oof', [my.x, 1.4, my.z], 0.7); return; } traffic.getOff(true); } if (my.seat) standUp(); if (my.hold >= 0) drop(); my.move = null; const l = Math.hypot(d[0], d[1]) || 1; my.vx += d[0] / l * much; my.vz += d[1] / l * much; my.vy = 1.3 + much * 0.22; my.ground = false; my.dizzy = how === 'slap' ? 0.7 : 0.4; act('hurt'); shine(null); sounds.play(how === 'slap' ? 'slap' : 'thump', [my.x, 1.4, my.z]); sounds.play('oof', [my.x, 1.4, my.z], 0.7);
}
function hit() {
  if (traffic.on) { if (traffic.kind !== 'board' && traffic.on.seat === 0) { if (now - (my.rangAt ?? -9) < 0.5) return; my.rangAt = now; const s = traffic.kind === 'car' ? 'horn' : 'ring'; sounds.play(s); tell({ k: 'sound', s }); return; } if (traffic.kind !== 'board') return; }
  if (my.act && now - my.actAt < 0.42) return; if (my.seat) { if (my.seat.kind !== 'arcade') toast('Stand up first'); return; } my.move = null; const flat = [Math.sin(my.yaw), Math.cos(my.yaw)];
  if (my.hold >= 0) { act('throw'); sounds.play('swish'); my.todo = { at: now + ACTS.throw.hit, do: () => { const from = [my.x + dir[0] * 0.35 + flat[1] * -0.16, Math.max(0.5, headY() + dir[1] * 0.3 - 0.05), my.z + dir[2] * 0.35 - flat[0] * -0.16]; if (my.hold < PILLOWS) { const v = [dir[0] * 8.6 + my.vx * 0.6, dir[1] * 8.6 + 1.5, dir[2] * 8.6 + my.vz * 0.6]; const n = my.hold; my.hold = -1; set(`pillow${n}`, [...from, ...v].map(cut)); } else { const s = Math.floor(Math.random() * 1e6), v = [dir[0] * 6 + my.vx * 0.6, dir[1] * 6 + 1.2, dir[2] * 6 + my.vz * 0.6].map(cut); pop(from.map(cut), v, s); tell({ k: 'corn', p: from.map(cut), v, s }); if (--my.corn <= 0) my.hold = -1; } } }; return; }
  act('slap'); sounds.play('swish'); my.todo = { at: now + ACTS.slap.hit, do: () => {
    let best = null, near = 9, asleep = null; for (const o of others.values()) { if (!o.pos || !hits(my, flat, o.pos)) continue; const d = Math.hypot(o.pos.x - my.x, o.pos.z - my.z); if (isPlaying(o)) { if (d < near) { near = d; best = o; } } else asleep = o; }
    if (best) { tell({ k: 'slap', d: flat.map(cut), at: Math.round(best.walk.time) }, best.who.id); my.slapped = now; sounds.play('slap', [best.pos.x, 1.4, best.pos.z]); best.stars = now; } else if (asleep) toast(`${nameOf(asleep.who)} isn’t playing right now, so that did nothing`);
  } };
}
const headY = () => (my.body.model ? my.body.at('head')[1] : 1.6);
/** Three or four stars turn around somebody's head for a moment. */
function shine(o) { stars.push({ o, at: now }); if (stars.length > 8) stars.shift(); }
function pop(p, v, s) { let r = s || 1; const rnd = () => (r = (r * 16807 + 11) % 2147483647) / 2147483647; for (let i = 0; i < 9; i++) corn.push({ p: [...p], v: v.map((n) => n + (rnd() - 0.5) * 2.1), at: now, late: 0, a: rnd() * TAU, still: false }); while (corn.length > 90) corn.shift(); for (let i = 0; i < 3; i++) setTimeout(() => sounds.play('pop', p), i * 50); }

const BELL = [-2.72, 1.3, 0.1], CAT = [0.72, 1, 0.1];
/** Everything you can use from where you stand. */
function findThing() {
  if (my.seat || traffic.on || my.act === 'hurt') return null; const from = my.body.model ? my.body.at('head') : [my.x, 1.6, my.z], list = [], room = whereIs(my.x, my.z), add = (p, text, use, wide = 0.25, far = FAR) => list.push({ p, text, use, wide, far });
  if (my.hold >= 0) return { text: my.hold < PILLOWS ? 'Click to throw it' : 'Click to throw popcorn', plain: true };
  if (room === 'home') {
    add([0.35, 2.36, 2], shared.get('lamp', 1) ? 'Turn the lights off' : 'Turn the lights on', () => set('lamp', shared.get('lamp', 1) ? 0 : 1), 0.35, 4.4); add([3.38, 1.5, 1.75], shared.get('stand', 1) ? 'Turn the lamp off' : 'Turn the lamp on', () => set('stand', shared.get('stand', 1) ? 0 : 1)); const tv = shared.get('tv', 0); add([-1.6, 0.86, 2.16], ['Turn the TV on', 'Next channel', 'Next channel', 'Turn the TV off'][tv], () => set('tv', (tv + 1) % 4), 0.45, 3.4);
    add([2.16, 0.82, 0.24], shared.get('record', 0) ? 'Stop the record' : 'Play a record', () => set('record', shared.get('record', 0) ? 0 : 1), 0.3); add(BELL, 'Ring the bell', () => { sounds.play('bell', BELL); tell({ k: 'sound', s: 'bell' }); }, 0.35); add(CAT, 'Pet the cat', () => { sounds.play('purr', CAT); tell({ k: 'sound', s: 'purr' }); });
    add(BOWL, 'Take some popcorn', () => { my.hold = PILLOWS; my.corn = 3; sounds.play('take'); }, 0.2); add([WARDROBE.x, 1.2, WARDROBE.z - 0.3], 'Change clothes', openCloset, 0.5, 2.6);
  }
  for (const s of seats) { if ((s.room ?? 'home') !== room) continue; const o = takenBy(s); if (o) continue; add([s.x, s.kind === 'arcade' ? 1.2 : 0.55, s.z].map((v, i) => (s.kind === 'arcade' ? [MACHINE.x, 1.2, MACHINE.z][i] : v)), s.kind === 'arcade' ? 'Play on the arcade machine' : 'Sit down', () => { sitDown(s); if (s.kind === 'arcade') startMachine(); }, s.room === 'street' ? 0.48 : 0.34, s.kind === 'arcade' ? 2.6 : FAR); }
  for (const q of pillows) if (q.held === null) add(q.p, 'Take the pillow', () => { my.hold = q.i; set(`pillow${q.i}`, myId); }, 0.17);
  if (room === 'home' || room === 'street') { const open = frontOpen(); add(open ? [FRONT_DOOR.x - 0.38, 1.3, 0.4] : [FRONT_DOOR.x, 1.3, -0.1], open ? 'Close the front door' : 'Open the front door', () => set('front', open ? 0 : 1), 0.42, 2.4); } if (room === 'street') list.push(...traffic.offers());
  for (const den of dens) { const at = den.handle, inside = room === den.i; if (!den.who || (!inside && room !== 'street')) continue; const out = Math.cos(den.spot.yaw), open = isOpen(den.i), p = open ? [at.x - Math.cos(den.spot.yaw) * 0.45, 1.1, at.z - out * 0.4] : [at.x, 1.15, at.z]; add(p, doorText(den, inside, open), () => useDoor(den, inside, open), 0.42); if (inside) add([at.x - Math.cos(den.spot.yaw) * 0.72, 1.2, at.z - out * 0.1], den.on[0] > 0.5 ? 'Turn the light off' : 'Turn the light on', () => set(`light${den.i}`, den.on[0] > 0.5 ? 0 : 1), 0.12); }
  let best = null, most = 0; for (const t of list) { const to = sub(t.p, from), far = Math.hypot(...to); if (far > t.far) continue; const off = Math.acos(clamp(dot(to, dir) / far, -1, 1)), wide = Math.atan2(t.wide, far) + 0.07; if (off > wide) continue; const k = 2 - off / wide - far * 0.16; if (k > most) { most = k; best = t; } } return best;
}
const whose = (den) => (den.who?.own ? 'your home' : `${nameOf(den.who)}’s home`);
function doorText(den, inside, open) { if (open) return 'Close the door'; const how = doorFor({ rule: doorRule(den), owner: den.who.own, inside }); return how === 'open' ? (inside ? 'Open the door' : `Open ${whose(den)}`) : how === 'knock' ? `Knock at ${whose(den)}` : `${nameOf(den.who)} keeps this door closed`; }
function useDoor(den, inside, open) {
  const p = [den.handle.x, 1.2, den.handle.z]; if (open) { set(`door${den.i}`, 0); return; } const how = doorFor({ rule: doorRule(den), owner: den.who.own, inside });
  if (how === 'open') set(`door${den.i}`, 1); else if (how === 'closed') { sounds.play('locked', p); toast(`${nameOf(den.who)} keeps this door closed`); }
  else { act('knock'); sounds.play('knock', p); tell({ k: 'knock', room: den.i }); const o = others.get(den.who.id); toast(o && isPlaying(o) ? `You knocked. ${nameOf(den.who)} can open the door.` : `You knocked, but ${nameOf(den.who)} isn’t playing right now`); }
}
function use() { if (traffic.on) { traffic.getOff(); return; } if (my.seat) { if (my.seat.kind === 'arcade') endMachine(); standUp(); return; } if (thing?.use) { if (/^Turn|^Open|door/.test(thing.text)) act('use'); thing.use(); } }
function doMove(id) { if (traffic.on) return; if (my.hold >= 0) drop(); if (my.seat && !MOVES[id].time) standUp(); my.move = my.move === id && !MOVES[id].time ? null : id; my.moveAt = now; }

// The arcade machine ------------------------------------------------------------------------------

const machine = Object.assign(document.createElement('canvas'), { width: 480, height: 540 }), ink = machine.getContext('2d'); let pick = 0, demo = MAKE.tower(), demoAt = 0, over = 0, saidBest = false;
const bestOf = (g) => [{ name: 'You', n: data?.me.best?.[g] ?? 0 }, ...[...others.values()].map((o) => ({ name: nameOf(o.who), n: Math.max(o.best[g], data.bests?.[o.who.id]?.[g] ?? 0) }))].filter((b) => b.n > 0).sort((a, b) => b.n - a.n).slice(0, 4);
function startMachine() { playingAt = { game: null }; over = 0; }
function endMachine() { finishGame(); playingAt = null; }
function finishGame() { const g = playingAt?.game; if (!g || playingAt.counted) return; playingAt.counted = true; if (g.score > (data.me.best?.[pick] ?? 0)) { data.me.best = cleanBest(data.me.best).map((n, i) => (i === pick ? g.score : n)); window.pc.gameBest(pick, g.score); tell({ k: 'best', g: pick, n: g.score }); saidBest = true; sounds.play('best'); } }
function machineKey(key) { if (!playingAt) return false; if (!playingAt.game) { if (key === 'left' || key === 'right') { pick = (pick + (key === 'left' ? 2 : 1)) % 3; sounds.play('blip'); } else if (key === 'jump') { playingAt.game = MAKE[GAMES[pick]](); playingAt.counted = false; saidBest = false; over = 0; sounds.play('good'); } return true; } if (playingAt.game.over) { if (key === 'jump' && over > 0.7) playingAt.game = null; return true; } const said = playingAt.game.press(key); if (said) sounds.play(said); return true; }
function paintMachine(dt) {
  const x = ink, g = playingAt?.game; x.save(); x.scale(3, 3); x.imageSmoothingEnabled = false; const text = (t, a, b, size = 9, c = '#fff6e6', how = 'center') => { x.font = `700 ${size}px "Segoe UI", sans-serif`; x.textAlign = how; x.fillStyle = 'rgba(10,6,20,.75)'; x.fillText(t, a + 0.7, b + 0.7); x.fillStyle = c; x.fillText(t, a, b); };
  if (g) { g.hold?.((held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0)); if (!paused()) { const said = g.step(Math.min(dt, 0.05)); if (said) sounds.play(said); } g.draw(x); text(`${TITLES[GAMES[pick]]}`, 5, 13, 9, '#f0b440', 'left'); text(String(g.score), DOTS_W / 2, 14, 12); if (g.over) { over += dt; finishGame(); x.fillStyle = 'rgba(14,8,26,.72)'; x.fillRect(16, 46, DOTS_W - 32, 92); text(saidBest ? 'New best score!' : 'Game over', DOTS_W / 2, 64, 12, '#f0b440'); text(`${g.score} points`, DOTS_W / 2, 82, 11); text(`Your best: ${data.me.best?.[pick] ?? 0}`, DOTS_W / 2, 99); text('Space to go on', DOTS_W / 2, 126, 8, '#cfc3d8'); } }
  else { demoAt += dt; if (demo.over || demoAt > 14) { demo = MAKE.tower(); demoAt = 0; } if (demoAt % 1.1 < dt) demo.press('jump'); demo.step(Math.min(dt, 0.05)); demo.draw(x); x.fillStyle = 'rgba(14,8,26,.62)'; x.fillRect(0, 0, DOTS_W, DOTS_H); text('NEIGHBRICK', DOTS_W / 2, 22, 15, '#f0b440'); text(playingAt ? `‹  ${TITLES[GAMES[pick]]}  ›` : TITLES[GAMES[pick]], DOTS_W / 2, 48, 14); text(HOW[GAMES[pick]], DOTS_W / 2, 62, 8, '#cfc3d8'); text('Best scores', DOTS_W / 2, 86, 9, '#f0b440'); const list = bestOf(pick); if (!list.length) text('Nobody yet', DOTS_W / 2, 103); list.forEach((b, i) => { text([...b.name].slice(0, 14).join(''), 24, 102 + i * 14, 9, '#fff6e6', 'left'); text(String(b.n), DOTS_W - 24, 102 + i * 14, 9, '#fff6e6', 'right'); }); if (playingAt ? now % 1 < 0.65 : now % 2 < 1.3) text(playingAt ? 'Space to start' : 'Come and play!', DOTS_W / 2, 170, 10); if (!playingAt && now % 24 < dt) pick = (pick + 1) % 3; }
  x.restore(); draw.screen(1, machine);
}
const telly = Object.assign(document.createElement('canvas'), { width: 640, height: 360, scale: 2.2 });

// Words -----------------------------------------------------------------------------------------------

function toast(text, seconds = 3.5) { const box = $('toasts'); if (box.lastChild?.textContent === text) box.lastChild.remove(); const li = document.createElement('li'); li.textContent = text; box.append(li); while (box.children.length > 3) box.firstChild.remove(); setTimeout(() => li.remove(), seconds * 1000); }
let known = null, chat = { on: false, lines: [] };
function hearChat(next) {
  chat = next; const fresh = known === null ? [] : chat.lines.filter((l) => !known.has(l.key) && Date.now() - l.at < 60_000), log = $('log'); known = new Set(chat.lines.map((l) => l.key));
  for (const l of fresh) { const li = document.createElement('li'), b = document.createElement('b'); li.dir = 'auto'; li.dataset.key = l.key; b.textContent = l.from === null ? 'You' : nameOf(l); li.append(b, l.text); log.append(li); setTimeout(() => li.classList.add('old'), 12_000); const o = others.get(l.from); if (o) { o.says = { text: l.text, until: now + clamp(l.text.length * 0.09, 4, 12) }; sounds.play('note', null); } }
  while (log.children.length > 8) log.firstChild.remove(); for (const li of log.children) { const l = chat.lines.find((q) => q.key === li.dataset.key); li.classList.toggle('waiting', l?.waiting === true); } if (fresh.some((l) => l.from !== null) && document.hasFocus()) window.pc.chatRead();
}
function openTalk() { if (!chat.on) { toast('The chat needs a friend on your street'); return; } talkOpen = true; held.clear(); $('say').hidden = false; $('log').classList.add('open'); $('words').focus(); }
function closeTalk() { talkOpen = false; $('say').hidden = true; $('log').classList.remove('open'); $('words').value = ''; canvas.focus(); }
$('words').maxLength = 300; $('say').addEventListener('submit', async (e) => { e.preventDefault(); const text = $('words').value; closeTalk(); if (text.trim() && !await window.pc.say(text)) toast('That could not be sent'); });

let wrongMic = '';
function micNow() { const p = $('mic'), many = [...others.values()].filter((o) => o.who.play || o.who.voice).length; p.hidden = !playing || !together || !voice.there || !many; p.classList.toggle('on', voice.micOn); p.textContent = voice.micOn ? 'Your microphone is on (V)' : 'V to talk'; window.pc.micIs(voice.micOn); if (wrongMic) { toast(wrongMic, 7); wrongMic = ''; } }
async function turnMic(on = !voice.micOn) { if (!voice.there) { if (on) toast('Talking needs friends who play too'); return; } const answer = await voice.mic(on); wrongMic = { none: 'No microphone found', taken: 'Another app is holding on to the microphone', refused: 'Windows doesn’t let the app use the microphone' }[answer] ?? ''; micNow(); }

// The list of players, with their faces -------------------------------------------------------------------

/** A picture of somebody's face, drawn by the game itself. */
function faceFor(o) {
  if (o.face) return o.face; const size = 96, body = createBody(1); body.look = o.body.look; body.step(0.01, { x: 0, y: -60, z: 0, yaw: 0.35, vx: 0, vz: 0, look: [0, 0], air: false, seat: null }); const cube = new Float32Array(36); for (let i = 0; i < 12; i++) cube.set([0.34, 0.36, 0.5, 0.42, 0.2, 0.44].map((v, k) => v * [1, 0.93, 0.86][k % 3]).slice(0, 3).map((v) => v * [1.15, 0.7, 1.1, 0.4, 1.25, 0.5][i % 6]), i * 3); const lamps = [{ p: [0.7, -57.8, 1.2], r: 0.15, e: [9, 8, 7], g: 0 }], head = body.at('head');
  const s = Math.min(canvas.width, canvas.height), fov = 0.42 * canvas.height / s; draw.frame({ eye: [head[0] + 0.05, head[1] + 0.045, head[2] + 1.0], dir: norm([-0.05, -0.02, -1]), fov, on: [1, 1, 1, 1], living: false, rooms: [], things: [], people: [{ look: body.look, model: body.model, bones: body.bones, hands: [], face: 'calm', cube, heights: [-60, -58], lamps, on: [1, 1, 1, 1] }], lamps: LAMPS, glows: [], less: true, desks: [] });
  const face = document.createElement('canvas'); face.className = 'face'; face.width = face.height = size; const x = face.getContext('2d'); x.fillStyle = '#5a4470'; x.fillRect(0, 0, size, size); x.drawImage(canvas, (canvas.width - s) / 2, (canvas.height - s) / 2, s, s, 0, 0, size, size); return o.face = face;
}
const mine = { get body() { return my.body; }, face: null };
function drawTab() {
  const list = $('tab').querySelector('ol'), rows = [], row = (o, name, note, ms, bars, off) => { const li = document.createElement('li'), text = document.createElement('div'), b = document.createElement('b'), small = document.createElement('small'), sign = document.createElement('div'), num = document.createElement('span'); b.textContent = name; small.textContent = note; text.append(b, small); sign.className = `bars ${bars <= 1 ? 'bad' : bars <= 3 ? 'slow' : ''}`; for (let i = 0; i < 5; i++) { const bar = document.createElement('i'); bar.style.height = `${(i + 1) * 20}%`; bar.classList.toggle('on', i < bars); sign.append(bar); } num.className = 'ms'; num.textContent = ms; li.append(faceFor(o), text, sign, num); li.classList.toggle('off', off); rows.push(li); };
  row(mine, me.name ? `${me.name} (you)` : 'You', placeName(my), '', 5, false); for (const o of [...others.values()].sort((a, b) => (isPlaying(b) ? 1 : 0) - (isPlaying(a) ? 1 : 0))) { const { line, mic } = voice.with(o.who.id), on = isPlaying(o), ms = o.ping.ms; row(o, nameOf(o.who), on ? `${placeName(o.pos)}${mic ? ', microphone on' : ''}` : o.who.play && together ? { calling: 'connecting…', failed: 'no connection: your internet lines can’t reach each other' }[line] ?? 'on the way in' : o.who.old ? 'playing, but needs the update to meet you' : o.who.mood === 'off' ? 'PC is off' : o.who.play ? 'playing' : o.who.hang ? 'hanging out' : 'not playing', on && ms !== null ? `${ms} ms` : '', on ? barsFor(ms) : 0, !on); }
  const n = [...others.values()].filter(isPlaying).length + 1; $('tab').querySelector('h2').textContent = n === 1 ? '1 player' : `${n} players`; $('tab').querySelector('p').textContent = together ? 'The number is how long a message takes to your friend and back. There is no server in between.' : others.size ? 'You are looking around alone. Turn on “Play together” in the menu to meet the others.' : 'Invite friends to your street, and they get a building here.'; list.replaceChildren(...rows);
}
function placeName(p) { if (!p) return ''; const on = p === my ? traffic.kind : p.from?.kind; if (on) return { car: 'in a car', bike: 'on a bike', board: 'on a skateboard' }[on]; const at = whereIs(p.x, p.z); return at === 'home' ? 'in the living room' : at === 'street' ? 'on the street' : dens[at].who.own ? 'at your home' : p !== my && others.get(dens[at].who.id)?.pos === p ? 'at home' : `at ${nameOf(dens[at].who)}’s home`; }

// The wheel of moves -----------------------------------------------------------------------------------------

const MOVE_NAMES = { wave: 'Wave', dance: 'Dance', floss: 'Floss', cheer: 'Cheer', laugh: 'Laugh', point: 'Point', rest: 'Sit on the floor', flop: 'Fall asleep' };
const wheelPick = () => (Math.hypot(...wheelWay) < 26 ? -1 : Math.round((Math.atan2(wheelWay[0], -wheelWay[1]) / TAU) * 8 + 8) % 8);
function drawWheel() { const c = $('wheel').firstChild, x = c.getContext('2d'), on = wheelPick(); x.clearRect(0, 0, 440, 440); MOVE_IDS.forEach((id, i) => { const a = i / 8 * TAU - Math.PI / 2; x.beginPath(); x.arc(220, 220, 205, a - TAU / 16 + 0.02, a + TAU / 16 - 0.02); x.arc(220, 220, 78, a + TAU / 16 - 0.05, a - TAU / 16 + 0.05, true); x.closePath(); x.fillStyle = i === on ? '#f0b440' : 'rgba(33,22,44,.88)'; x.fill(); x.fillStyle = i === on ? '#2a1a10' : '#fff6e6'; x.textAlign = 'center'; const cx = 220 + Math.cos(a) * 143, cy = 220 + Math.sin(a) * 143, words = MOVE_NAMES[id].split(' '); x.font = '600 16px "Segoe UI", sans-serif'; if (words.length > 1) { x.fillText(words.slice(0, -1).join(' '), cx, cy - 3); x.fillText(words.at(-1), cx, cy + 15); } else x.fillText(words[0], cx, cy + 2); x.font = '400 12px "Segoe UI", sans-serif'; x.fillText(String(i + 1), cx, cy + (words.length > 1 ? 32 : 20)); }); }
function closeWheel(go) { if (!wheelOpen) return; wheelOpen = false; $('wheel').hidden = true; const n = wheelPick(); if (go && n >= 0) doMove(MOVE_IDS[n]); }

// Menu, clothes and buttons --------------------------------------------------------------------------------------

const paused = () => !$('pause').hidden || !$('ask').hidden;
function ready() { $('go').disabled = $('clothes').disabled = false; $('state').textContent = data.neighbours.length ? '' : 'Your street is ready. Friends who join it get a building here too.'; if (data.askTogether) { $('pause').hidden = true; $('ask').hidden = false; $('yes').focus(); } else $('go').focus(); }
function menuNow() {
  if (!data) return; for (const b of $('door').children) b.setAttribute('aria-checked', String(Number(b.dataset.n) === data.me.door)); for (const b of $('sharp').children) b.setAttribute('aria-checked', String(b.dataset.v === like.sharp)); $('together').checked = data.together === true; $('together').disabled = data.me.id === null; $('mouse').value = like.mouse; $('fov').value = like.fov; $('sound').checked = like.sound;
  const n = [...others.values()].filter((o) => o.who.play).length; if (data.neighbours.length) $('state').textContent = n ? `${n} ${n === 1 ? 'friend is' : 'friends are'} playing right now` : 'None of your friends is playing right now'; micNow();
}
let pausedAt = 0;
function pause() { if (paused() || leaving) return; if (closet.isOpen) return; pausedAt = performance.now(); held.clear(); closeWheel(false); tabOpen = false; $('tab').hidden = true; $('title').textContent = 'Neighbrick'; $('go').textContent = 'Go on'; menuNow(); $('pause').hidden = false; $('go').focus(); if (document.pointerLockElement) document.exitPointerLock(); }
/** Takes the mouse, to look around. After Escape the window has to wait a second before it may do that again. */
async function lock(tries = 4) { if (document.pointerLockElement === canvas) return; try { await canvas.requestPointerLock({ unadjustedMovement: true }); } catch { try { await canvas.requestPointerLock(); } catch { if (tries) setTimeout(() => { if (playing && !paused() && !closet.isOpen && !leaving && document.hasFocus()) lock(tries - 1); }, 450); } } }
function go() { sounds.start(); $('pause').hidden = true; $('ask').hidden = true; if (!playing) { playing = true; keysFor(9); if (!me.fit) setTimeout(() => toast('Your clothes are in the wardrobe at the back. Or press Escape and choose “Change clothes”.', 9), 10_000); } canvas.focus(); lock(); micNow(); }
$('go').addEventListener('click', go); $('leave').addEventListener('click', () => { leaving = true; window.pc.leaveGame(); }); window.addEventListener('pagehide', () => voice.update(null, [])); // hang up, so nobody waits for you
$('clothes').addEventListener('click', () => { go(); openCloset(); });
$('yes').addEventListener('click', () => { window.pc.gameTogether(true); $('ask').hidden = true; $('pause').hidden = false; $('go').focus(); }); $('no').addEventListener('click', () => { window.pc.gameTogether(false); $('ask').hidden = true; $('pause').hidden = false; $('go').focus(); });
$('together').addEventListener('change', (e) => window.pc.gameTogether(e.target.checked)); for (const b of $('door').children) b.addEventListener('click', () => { data.me.door = Number(b.dataset.n); window.pc.gameDoor(data.me.door); const den = dens.find((d) => d.who?.own); if (den) { den.who.door = data.me.door; set(`door${den.i}`, data.me.door === 1 ? 1 : 0); } menuNow(); });
for (const b of $('sharp').children) b.addEventListener('click', () => { like.sharp = b.dataset.v; keepLikes(); menuNow(); sharpen(); }); $('mouse').addEventListener('input', (e) => { like.mouse = Number(e.target.value); keepLikes(); }); $('fov').addEventListener('input', (e) => { like.fov = Number(e.target.value); keepLikes(); }); $('sound').addEventListener('change', (e) => { like.sound = sounds.on = e.target.checked; keepLikes(); });
const KEYS = [['W A S D', 'walk'], ['Shift', 'run'], ['Space', 'jump'], ['Mouse', 'look around'], ['Click', 'slap or throw'], ['E', 'use, sit, drive'], ['B', 'skateboard'], ['F5 or C', 'own eyes, from behind, from the front'], ['G', 'wave, dance and more'], ['Tab', 'who is here'], ['Enter', 'write something'], ['V', 'microphone on and off'], ['Q', 'put something down'], ['F11', 'full screen'], ['Esc', 'menu']];
$('help').replaceChildren(...KEYS.flatMap(([k, what]) => { const dt = document.createElement('dt'), dd = document.createElement('dd'), kbd = document.createElement('kbd'); kbd.textContent = k; dt.append(kbd); dd.textContent = what; return [dt, dd]; }));
function keysFor(seconds) { const box = $('keys'); box.replaceChildren(...KEYS.slice(0, 10).flatMap(([k, what]) => { const a = document.createElement('kbd'), b = document.createElement('span'); a.textContent = k; b.textContent = what; return [a, b]; })); box.hidden = false; box.style.opacity = 1; setTimeout(() => { box.style.opacity = 0; }, seconds * 1000); setTimeout(() => { box.hidden = true; }, seconds * 1000 + 1100); }

const closet = createCloset({ wear(code) { my.fit = code; my.body.look = dress(code); mine.face = null; }, done(code) { window.pc.gameFit(code); if (code !== my.toldFit) { my.toldFit = code; tell({ k: 'hi', fit: code, best: data.me.best }); } canvas.focus(); lock(); } });
let turned = 0;
function openCloset() { if (traffic.on) traffic.getOff(); if (my.seat) standUp(); if (my.hold >= 0) drop(); my.move = null; const s = fromPart(WARDROBE, 0.12, 0.95); Object.assign(my, { x: s.x, z: s.z, y: 0, vx: 0, vz: 0, vy: 0, ground: true, yaw: s.yaw, bodyYaw: s.yaw, pitch: 0 }); turned = 0; held.clear(); if (document.pointerLockElement) document.exitPointerLock(); my.toldFit = my.fit; closet.open(my.fit, me.rare); }

const CODES = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', ShiftLeft: 'run', ShiftRight: 'run', Space: 'jump' };
window.addEventListener('keydown', (e) => {
  if (['Tab', 'F5', 'F1', 'F3'].includes(e.key) && !paused() && !closet.isOpen) e.preventDefault(); if (!playing || !data) return;
  if (e.key === 'Escape') { if (talkOpen) { closeTalk(); return; } if (closet.isOpen) { closet.close(); return; } if (playingAt) { endMachine(); standUp(); return; } if (!$('pause').hidden) { if (performance.now() - pausedAt > 400) go(); return; } pause(); return; }
  if (paused() || closet.isOpen || talkOpen || e.isComposing) return; const code = CODES[e.code];
  if (code) { e.preventDefault(); if (!e.repeat) { held.add(code); if (playingAt && machineKey(code)) return; } return; } if (e.repeat) return;
  if (e.code === 'KeyE') use(); else if (e.key === 'F5' || e.code === 'KeyC') { view = (view + 1) % 3; like.view = view; keepLikes(); } else if (e.key === 'Tab') { tabOpen = true; drawTab(); $('tab').hidden = false; } else if (e.code === 'KeyG') { wheelOpen = true; wheelWay = [0, 0]; drawWheel(); $('wheel').hidden = false; } else if (e.key === 'Enter' || e.code === 'KeyT') { e.preventDefault(); openTalk(); } else if (e.code === 'KeyV') turnMic(); else if (e.code === 'KeyQ') drop(); else if (e.code === 'KeyB') { if (!my.seat && my.act !== 'hurt') { if (my.hold >= 0) drop(); my.move = null; traffic.board(); if (traffic.on && !my.rode) { my.rode = true; toast('Look where you want to go. W pushes, S brakes, Space jumps, B puts it away.', 7); } } }
  else if (e.code === 'KeyO' && ring && now < ring.until) { set(`door${ring.room}`, 1); ring = null; } else if (/^Digit[1-8]$/.test(e.code)) { closeWheel(false); doMove(MOVE_IDS[Number(e.code[5]) - 1]); }
});
window.addEventListener('keyup', (e) => { const code = CODES[e.code]; if (code) held.delete(code); if (e.key === 'Tab') { tabOpen = false; $('tab').hidden = true; } if (e.code === 'KeyG') closeWheel(true); });
window.addEventListener('blur', () => { held.clear(); closeWheel(false); tabOpen = false; $('tab').hidden = true; });
window.addEventListener('mousemove', (e) => { if (closet.isOpen && e.buttons & 1 && e.target === canvas) { turned += e.movementX * 0.01; return; } if (document.pointerLockElement !== canvas) return; const x = clamp(e.movementX, -400, 400), y = clamp(e.movementY, -400, 400); if (wheelOpen) { wheelWay = [clamp(wheelWay[0] + x, -110, 110), clamp(wheelWay[1] + y, -110, 110)]; drawWheel(); return; } steer.x += x; steer.y += y; });
canvas.addEventListener('mousedown', (e) => { if (!playing || paused() || closet.isOpen) return; if (talkOpen) closeTalk(); if (document.pointerLockElement !== canvas) { lock(); return; } if (wheelOpen) { closeWheel(true); return; } if (e.button === 0) { if (playingAt) machineKey('jump'); else hit(); } else if (e.button === 2) use(); }); window.addEventListener('contextmenu', (e) => { if (!e.target.closest('input')) e.preventDefault(); });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && playing && !closet.isOpen && !leaving && !paused()) { if (playingAt) { endMachine(); standUp(); } pause(); } });

// One picture after the other -----------------------------------------------------------------------------------------

let sharp = 1, less = false, slow = 0, quick = 0, sized = '';
function sharpen(k = null) { if (like.sharp === 'best') { sharp = 1; less = false; } else if (like.sharp === 'fast') { sharp = 0.66; less = true; } else if (k !== null) sharp = k; else { sharp = 1; less = false; } const w = Math.max(64, Math.round(innerWidth * devicePixelRatio * sharp)), h = Math.max(64, Math.round(innerHeight * devicePixelRatio * sharp)), is = `${w} ${h}`; if (is !== sized) { sized = is; canvas.width = w; canvas.height = h; } }
window.addEventListener('resize', () => sharpen(sharp));
/** When this PC is too slow for the picture, the picture gets a little less sharp. */
function watchSpeed(ms) { if (like.sharp !== 'auto' || document.hidden || ms > 200) return; if (ms > 23) { slow += ms; quick = 0; } else { quick += ms; slow = Math.max(0, slow - ms * 1.5); } if (slow > 1600) { slow = 0; if (sharp > 0.56) sharpen(sharp * 0.84); else less = true; } else if (quick > 45_000 && sharp < 1) { quick = 0; sharpen(Math.min(1, sharp / 0.84)); } }

/** Where a friend is now. lib/follow.js makes their way smooth, however uneven the line is. */
function follow(o, dt, ms) {
  if (isPlaying(o)) {
    const m = o.walk.at(ms); o.pos = { ...m, seat: seats[m.seat] ?? null, move: MOVE_IDS[m.move] ?? null }; o.seat = o.pos.seat; traffic.follow(o, dt, true);
  } else if (!isHome(o.who)) { o.pos = null; o.seat = null; } else if (o.who.hang && !o.who.play) { o.seat = o.seat && o.seat.room === undefined && o.seat.kind !== 'arcade' && my.seat !== o.seat ? o.seat : seats.filter((s) => s.room === undefined && s.kind !== 'arcade').find((s) => s !== my.seat && ![...others.values()].some((q) => q !== o && q.seat === s)) ?? null; sitAs(o); }
  else { const den = dens.find((d) => d.who?.id === o.who.id), nap = o.who.mood === 'asleep' || o.who.away; o.seat = den ? seats.find((s) => s.room === den.i && s.kind === (nap ? 'bean' : 'desk') && s !== my.seat) ?? null : null; sitAs(o, nap); }
}
function moveFriend(o, dt) {
  if (!o.pos) { o.tag.hidden = true; return; } traffic.follow(o, dt, false); if (o.act && now - o.actAt > (ACTS[o.act]?.time ?? 0)) o.act = null; const s = o.pos, p = [s.x, s.y, s.z]; o.talking = loud.includes(o.who.id); const look = s.sits === 'board' ? [s.look[0] - traffic.SIDEWAYS, s.look[1]] : s.look;
  o.body.step(dt, { ...s, look, ...(s.sits ? { vx: 0, vz: 0, ride: s.from } : {}), seat: s.sits ?? s.seat?.kind ?? null, act: o.act, actT: now - o.actAt, hold: s.hold >= 0, talking: o.talking }, (run) => sounds.play('step', p, 0.7 + run * 0.5));
}
function sitAs(o, nap = false) { const s = o.seat; o.pos = s && { x: s.x, y: 0, z: s.z, yaw: s.yaw, look: nap ? [0.25, -0.5] : [Math.sin(now * 0.21 + s.x) * 0.25, -0.12], vx: 0, vz: 0, air: false, seat: s, move: null, moveT: 0, hold: -1, asleep: nap }; }

let turnedAt = 0, hour = null, skyAt = -9, loud = [], sentAt = 0, pingAt = 0, paintAt = 0, tabAt = 0, lookAt = 0, talkedAt = 0, before = performance.now(), cameraFar = 0, roll = 0, high = 1.6;
function tick(ms) {
  requestAnimationFrame(tick); if (!data) { before = ms; return; } const gap = Math.max(0, ms - before), dt = Math.min(0.1, gap / 1000); before = ms; now = performance.now() / 1000; watchSpeed(gap); const free = playing && !paused() && !closet.isOpen && !talkOpen && !playingAt;
  // Looking around
  const speed = 0.0021 * like.mouse; if (steer.x || steer.y) { if (!playingAt && !closet.isOpen) { my.yaw -= steer.x * speed; my.pitch = clamp(my.pitch - steer.y * speed, -1.45, 1.45); turnedAt = now; } steer = { x: 0, y: 0 }; } if (my.seat && !playingAt) my.yaw = my.seat.yaw + clamp(turnBy(my.seat.yaw, my.yaw), -1.9, 1.9);
  // Walking. What is left and right depends on where you look
  const f = free ? (held.has('up') ? 1 : 0) - (held.has('down') ? 1 : 0) : 0, r = free ? (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0) : 0, sin = Math.sin(my.yaw), cos = Math.cos(my.yaw), jump = free && held.has('jump'); solids = [...still_, ...traffic.walls()]; if (my.seat && my.seat.kind !== 'arcade' && (f || r || jump)) standUp(); if (my.move && (f || r || jump) && !MOVES[my.move].time) my.move = null; if (my.move && MOVES[my.move].time && now - my.moveAt > MOVES[my.move].time) my.move = null; const wasUp = !my.ground;
  if (traffic.on) { my.move = null; traffic.drive(dt, { go: f, side: r, jump }); if (traffic.on && traffic.kind !== 'board' && now - turnedAt > 1.1 && Math.abs(traffic.ride.speed) > 2) my.yaw += turnBy(my.yaw, traffic.ride.yaw) * (1 - Math.exp(-dt * 2.6)); if (traffic.on) my.yaw = traffic.ride.yaw + clamp(turnBy(traffic.ride.yaw, my.yaw), -2.6, 2.6); }
  else if (!my.seat) { walk(my, { x: sin * f - cos * r, z: cos * f + sin * r, run: free && held.has('run') && f > 0, jump }, dt, solids); if (wasUp && my.ground) sounds.play('land', null, 0.6); bump(); }
  if (my.todo && now >= my.todo.at) { const { do: it } = my.todo; my.todo = null; if (my.act !== 'hurt') it(); } if (my.act && now - my.actAt > ACTS[my.act].time) my.act = null;
  // The body follows the eyes, a little later when you stand still
  const moving = Math.hypot(my.vx, my.vz) > 0.4, off = turnBy(my.bodyYaw, my.yaw); const on = traffic.seat; if (closet.isOpen) my.bodyYaw = my.yaw + turned; else if (on) my.bodyYaw = on.from.yaw; else if (my.seat) my.bodyYaw = my.seat.yaw; else if (moving || my.act) my.bodyYaw += off * (1 - Math.exp(-dt * 14)); else if (Math.abs(off) > 0.75) my.bodyYaw += (off - Math.sign(off) * 0.75) * (1 - Math.exp(-dt * 12));
  loud = voice.there && ms - lookAt > 90 ? (lookAt = ms, voice.speaking(ms)) : loud; const talks = loud.includes(null); if (loud.length && ms - talkedAt > 20_000) { talkedAt = ms; window.pc.talking(talks ? 'me' : 'friend'); }
  const state = { x: my.x, y: my.y, z: my.z, yaw: my.bodyYaw, vx: my.seat ? 0 : my.vx, vz: my.seat ? 0 : my.vz, vy: my.vy, look: closet.isOpen ? [Math.sin(now * 0.4) * 0.12, 0.02] : [turnBy(my.bodyYaw, my.yaw), my.pitch], air: !my.ground && !my.seat, seat: my.seat?.kind ?? null, move: my.move, moveT: now - my.moveAt, act: my.act, actT: now - my.actAt, hold: my.hold >= 0, talking: talks };
  my.body.step(dt, on ? { ...state, look: on.sideways ? [state.look[0] - traffic.SIDEWAYS, state.look[1]] : state.look, vx: 0, vz: 0, air: on.sideways && on.from.ground === false, seat: on.sits, on: on.on, ride: on.from } : state, (run) => sounds.play('step', null, 0.45 + run * 0.4)); for (const o of others.values()) follow(o, dt, ms); for (const o of others.values()) moveFriend(o, dt); traffic.step(dt); traffic.hum(sounds);
  if (together && ms - sentAt > 30) { sentAt = ms; voice.tell('moves', packMove({ at: ms, ...state, seat: my.seat ? seats.indexOf(my.seat) : -1, move: my.move ? MOVE_IDS.indexOf(my.move) : -1, hold: my.hold, ride: traffic.code() })); } if (together && ms - pingAt > 2000) { pingAt = ms; tell({ k: 'ping', t: Math.round(ms) }); }
  trail.push({ at: ms, x: my.x, y: my.y, z: my.z }); while (trail[0].at < ms - 800) trail.shift();
  things(dt); lampsNow(dt); look(dt); const scene = sceneNow(); if (ms - paintAt > 100) { const since = Math.min(0.2, (ms - paintAt) / 1000); paintAt = ms; paint(scene, since); } else if (playingAt) paintMachine(dt); if (tabOpen && ms - tabAt > 700) { tabAt = ms; drawTab(); }
  const seen = draw.frame(scene); words(seen, free);
}
/** Friends are soft walls: you can squeeze past them, but not stand inside of them. */
function bump() { for (const o of others.values()) { if (!o.pos || o.pos.seat || o.pos.sits || Math.abs(o.pos.y - my.y) > 1.2) continue; const x = my.x - o.pos.x, z = my.z - o.pos.z, d = Math.hypot(x, z); if (d < 0.42 && d > 1e-3) { const k = (0.42 - d) * 0.3 / d; my.x += x * k; my.z += z * k; } } }

const FIXED = 1 / 90;
function things(dt) {
  for (const q of pillows) {
    if (q.held !== null) { const o = q.held === myId ? my : others.get(q.held); if ((o === my && my.hold === q.i) || (o && o !== my && isPlaying(o) && o.pos)) { q.p = o.body.at('hand'); q.yaw = (o === my ? my.bodyYaw : o.pos.yaw) + 0.3; q.tilt = -0.2; continue; } if (o === my || !o || now - (q.lost ??= now) > 4) { q.held = null; q.lost = undefined; q.still = false; q.p[1] = Math.max(q.p[1], 0.3); q.v = [0, 0, 0]; } continue; }
    if (q.still) { const want = Math.round((q.tilt - Math.PI / 2) / Math.PI) * Math.PI + Math.PI / 2; if (q.at) q.tilt += (want - q.tilt) * (1 - Math.exp(-dt * 9)); continue; } q.late += dt; while (q.late >= FIXED && !q.still) { q.late -= FIXED; const knocked = fly(q, FIXED, solids, { size: q.p[1] > 0.4 ? 0.1 : 0.075, bounce: 0.3, heavy: 0.8 }); if (knocked && now - (q.thud ?? 0) > 0.25) { q.thud = now; sounds.play('thump', q.p, 1); } } q.spin *= Math.exp(-dt * 1.4); q.tilt += q.spin * dt * Math.min(1, Math.hypot(...q.v) / 3); if (now - q.at > 14) q.still = true;
    // Did it hit me? Only my own PC decides that
    const fast = Math.hypot(...q.v); if (q.by && q.by !== myId && fast > 2.6 && Math.hypot(q.p[0] - my.x, q.p[2] - my.z) < 0.4 && q.p[1] > my.y + 0.15 && q.p[1] < my.y + 1.95 && playing) { const d = [q.v[0], q.v[2]]; hurt(d, 1.9, 'pillow'); set(`pillow${q.i}`, [...q.p, ...q.v.map((v, k) => (k === 1 ? 1.2 : -v * 0.18))].map(cut)); }
  }
  for (let i = corn.length - 1; i >= 0; i--) { const q = corn[i]; q.late += dt; while (q.late >= FIXED) { q.late -= FIXED; if (!q.still) fly(q, FIXED, solids, { size: 0.012, bounce: 0.4 }); } if (now - q.at > 9) corn.splice(i, 1); }
  frontIs += clamp((frontOpen() ? 1 : 0) - frontIs, -dt * 2.6, dt * 2.6); for (const den of dens) { const want = isOpen(den.i) ? 1 : 0; den.open += clamp(want - den.open, -dt * 2.6, dt * 2.6); }
}
function lampsNow(dt) {
  if (now - skyAt > 1) { skyAt = now; const d = new Date(), sky = outside.at(hour ?? d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600); for (const [name, less_] of [['house', 1], ['den', 0.7]]) { const air = world.air[name]; air.dusk ??= [...air.tint[2]]; const much = (air.dusk[0] + air.dusk[1] + air.dusk[2]) / 3, c = [0, 1, 2].map((k) => sky.all[k] * 0.75 + sky.mid[k] * 0.25 + sky.c[k] * 0.07), k = less_ * much * 3.4; air.tint[2] = c.map((v, i) => Math.max(v * k, air.dusk[i] * 0.16)); } }
  const k = 1 - Math.exp(-dt * 16), to = (list, want) => want.forEach((v, i) => { list[i] += (v - list[i]) * k; if (Math.abs(list[i] - v) < 0.004) list[i] = v; }); to(lampsOn, [shared.get('lamp', 1), shared.get('stand', 1), shared.get('tv', 0) ? 1 : 0, 1]);
  for (const den of dens) { const { who } = den, home = who && isHome(who), dark = who && !who.own && (who.mood === 'asleep' || who.away), light = shared.get(`light${den.i}`, home && !dark ? 1 : 0); to(den.on, [light, home ? (dark ? 0.6 : light) : 0, home && !dark ? 1 : 0, 1]); }
}

/** Where the picture is taken from: your own eyes, from behind, or from the front. */
function look(dt) {
  dir = wayOf(my.yaw, my.pitch); const head = my.body.at('head'), k = 1 - Math.exp(-dt * 20), long = my.move && !MOVES[my.move].time; roll += ((my.act === 'hurt' && !still.matches ? Math.sin((now - my.actAt) * 9) * 0.16 * (1 - (now - my.actAt)) : 0) - roll) * k; high += (head[1] - high) * (1 - Math.exp(-dt * 26)); let mode = long && view === 0 ? 1 : view, at, way = dir;
  if (closet.isOpen) { const s = fromPart(WARDROBE, 0.12, 0.95), side = Math.min(0.62, 0.5 * innerWidth / innerHeight * 0.45); at = [s.x + Math.sin(s.yaw) * 2.35 - Math.cos(s.yaw) * side * -1, 1.15, s.z + Math.cos(s.yaw) * 2.35 + Math.sin(s.yaw) * side]; way = [-Math.sin(s.yaw), -0.045, -Math.cos(s.yaw)]; mode = 3; }
  else if (playingAt) { const a = fromPart(ARCADE, 0, 0.74), b = fromPart(ARCADE, 0, 0.15); at = [a.x, 1.5, a.z]; way = norm([b.x - a.x, -0.29, b.z - a.z]); mode = 4; }
  else if (mode === 0) { cameraFar = 0; const lean = [head[0] - my.x, 0, head[2] - my.z]; at = [my.x + lean[0] * 0.8 + Math.sin(my.yaw) * 0.09, high + 0.035, my.z + lean[2] * 0.8 + Math.cos(my.yaw) * 0.09]; }
  else { const front = mode === 2, on = traffic.kind, back = front ? dir : dir.map((v) => -v), side = front || on ? 0 : 0.32, from = [my.x - Math.cos(my.yaw) * side, high + 0.12, my.z + Math.sin(my.yaw) * side]; const clear = side ? lookFar(solids, [my.x, from[1], my.z], [-Math.cos(my.yaw), 0, Math.sin(my.yaw)], side, 0.12) : 0; if (side) { from[0] = my.x - Math.cos(my.yaw) * clear; from[2] = my.z + Math.sin(my.yaw) * clear; } if (on === 'car') from[1] += 0.35; const far = Math.max(0.35, lookFar(PORCH.concat(solids), from, back, { car: 5.4, bike: 3.4, board: 3 }[on] ?? 2.3, 0.14)); cameraFar = far < cameraFar ? far : cameraFar + (far - cameraFar) * (1 - Math.exp(-dt * 7)); at = from.map((v, i) => v + back[i] * cameraFar); if (front) way = back.map((v) => -v); }
  // Changing the camera is a short flight, everything else is direct
  if (camera && camera.mode !== mode) { camera.from = { at: camera.at, way: camera.way }; camera.t = still.matches ? 1 : 0; } camera ??= { t: 1 }; camera.mode = mode; camera.t = Math.min(1, camera.t + dt / 0.28); if (camera.t < 1) { const q = soft(camera.t); at = at.map((v, i) => mix(camera.from.at[i], v, q)); way = norm(way.map((v, i) => mix(camera.from.way[i], v, q))); } camera.at = at; camera.way = way; eye = at; sounds.listen(eye, Math.atan2(way[0], way[2]));
  for (const o of others.values()) if (o.pos) { const h = sounds.heard([o.pos.x, 1.5, o.pos.z]), here = whereIs(my.x, my.z), there = whereIs(o.pos.x, o.pos.z), shut = here !== there && [here, there].some((w) => (w === 'home' ? !frontOpen() : typeof w === 'number' && !isOpen(w))); voice.from(o.who.id, h.side, clamp(h.loud * 1.7, 0.12, 1) * (shut ? 0.3 : 1)); }
}

/** Windows and doors, as boxes that can be on the screen or not. */
const hole = (x, z, a, y0, y1, b = 0.3) => ({ lo: [x - a, y0, z - b], hi: [x + a, y1, z + b] }), UNIT = standing(0, 0, 0), GLASS = hole((BIG_WINDOW.x0 + BIG_WINDOW.x1) / 2, 0, (BIG_WINDOW.x1 - BIG_WINDOW.x0) / 2, BIG_WINDOW.y0, BIG_WINDOW.y1), FRONTWAY = hole(FRONT_DOOR.x, 0, FRONT_DOOR.w / 2, 0, FRONT_DOOR.h), INNER = { lo: [-COTTAGE.a, 0, COTTAGE.front], hi: [COTTAGE.a, HOME.h, COTTAGE.back] };
function sceneNow() {
  const at = whereIs(eye[0], eye[2]), inDen = typeof at === 'number', fov = (playingAt ? 52 : closet.isOpen ? 50 : like.fov) * Math.PI / 180, seen = times(lens(fov, canvas.width / canvas.height, 0.05, 260), looking(eye, camera.way, roll)), sees = (box) => draw.inSight(seen, box, UNIT), doorway = (den) => hole(den.handle.x, den.handle.z, 0.45, 0, 2.05), inStreet = at === 'street';
  // What is outside only has to be drawn when a window or an open door is on the screen
  const out = inStreet || (inDen ? dens[at].open > 0.01 && sees(doorway(dens[at])) : closet.isOpen || playingAt || sees(GLASS) || (frontIs > 0.01 && sees(FRONTWAY)) || camera.way[2] > 0.2), living = at === 'home' || (out && sees(INNER) && Math.hypot(eye[0], eye[2]) < 34);
  const scene = { eye, dir: camera.way, roll, fov, on: lampsOn, living, daylight: true, outside: !!out, inStreet, time: now, still: still.matches, rooms: [], things: [], panes: [], people: [], desks: [], glows: [], lamps: LAMPS, less };
  for (const den of dens) { if (!den.who || !(den.i === at || (out && den.open > 0.01 && sees(doorway(den)) && Math.hypot(eye[0] - den.handle.x, eye[2] - den.handle.z) < 40))) continue; scene.rooms.push({ model: den.model, wall: den.wall, on: den.on, lamps: den.all }); if (den.set) { const c = place(den.desk, [0, 1.05, 0.1]), l = cubeFor([c[0], 0, c[2]], 1.05, 1.05); scene.desks.push({ boxes: den.set.boxes, ...l, lamps: den.all, den }); if (den.tower) scene.things.push({ mesh: 'tower', model: den.model, ...cubeFor(place(den.model, [-0.05, 0, 0.4]), 0.35, 0.7) }); } if (den.on[0] > 0.02) for (const l of den.lamps) if (!l.u && l.g === 0) scene.glows.push({ ...glowOf(l), much: 0.3 * den.on[0] }); }
  if (living) for (const g of GLOWS) if (lampsOn[g.g] > 0.02) scene.glows.push({ ...g, much: g.much * lampsOn[g.g] });
  if (out) { const { puffs, glows } = outside.soft(scene, eye); scene.puffs = puffs; scene.glows.push(...glows); traffic.draw(scene, eye, (p) => cubeFor(p, 0.3, 1.2), outside.sky.night, (id) => lin(LOOKS[((id === myId ? me.color : others.get(id)?.who.color) ?? 0) % LOOKS.length][2])); }
  // Doors hang on one side and swing into the room
  if (living || at === 'home') { const p = [FRONT_DOOR.x, 0, inStreet ? -0.6 : 0.4]; scene.things.push({ mesh: 'door', model: times(standing(FRONT_DOOR.x - 0.43, 0, -0.07, -soft(frontIs) * 1.5), standing(0.43, 0, 0.02, 0)), tint: [...lin('#4d6a55'), 1], ...cubeFor(p, 0.5, 1.6) }); }
  for (const den of dens) { if (!den.who || Math.hypot(eye[0] - den.handle.x, eye[2] - den.handle.z) > 60) continue; const { spot } = den, hinge = fromPart(spot, 0.62 - 0.43, 4.06), a = -soft(den.open) * 1.6, way = Math.cos(den.front.yaw), light = cubeFor([den.handle.x, 0, den.handle.z + way * (den.i === at ? -0.45 : 0.6)], 0.5, 1.6); scene.things.push({ mesh: 'door', model: times(standing(hinge.x, 0, hinge.z, spot.yaw - a), standing(0.43, 0, 0.02, 0)), tint: [...lin(LOOKS[(den.who.color ?? 0) % LOOKS.length][2]), 1], ...light }); }
  for (const q of pillows) { if (q.held === myId && camera.mode === 0) { const flat = [Math.sin(my.yaw), Math.cos(my.yaw)]; q.p = [eye[0] + dir[0] * 0.78 - flat[1] * 0.42, eye[1] + dir[1] * 0.78 - 0.42, eye[2] + dir[2] * 0.78 + flat[0] * 0.42]; } const c = Math.cos(q.yaw), s = Math.sin(q.yaw), a = Math.cos(q.tilt), b = Math.sin(q.tilt); scene.things.push({ mesh: `pillow${q.i}`, model: matrix([[c, 0, -s], [s * b, a, c * b], [s * a, -b, c * a]], q.p), ...cubeFor([q.p[0], 0, q.p[2]], 0.4, 1.5) }); }
  if (corn.length) { let light = null; for (const q of corn) { light ??= cubeFor([q.p[0], 0, q.p[2]], 0.4, 1.5); scene.things.push({ mesh: 'corn', model: standing(q.p[0], q.p[1], q.p[2], q.a, 1.15), ...light, flat: q.still }); } }
  for (let i = stars.length - 1; i >= 0; i--) { const { o, at: since } = stars[i], t = now - since; if (t > 1.3 || (o && !o.pos)) { stars.splice(i, 1); continue; } if (!o && camera.mode === 0) continue; const h = (o?.body ?? my.body).at('head'), light = cubeFor([h[0], 0, h[2]], 1.5, 1.5); for (let n = 0; n < 4; n++) { const a = t * 5 + n / 4 * TAU, k = Math.min(1, t * 6, (1.3 - t) * 5); scene.things.push({ mesh: 'star', model: standing(h[0] + Math.cos(a) * 0.24, h[1] + 0.2 + Math.sin(a * 2) * 0.025, h[2] + Math.sin(a) * 0.24, a * 2, Math.max(0.01, k)), ...light, flat: true }); } }
  const body = (b, p, self) => scene.people.push({ look: b.look, model: b.model, bones: b.bones, hands: b.hands, face: b.face, self, flash: 0, ...cubeFor([p.x, p.y, p.z], 0.4, 1.5) }); if (camera.mode !== 4) body(my.body, my, camera.mode === 0); for (const o of others.values()) if (o.pos && Math.hypot(...sub(o.body.at('head'), eye)) > (camera.mode === 0 ? 0.2 : 0.8) && Math.hypot(o.pos.x - eye[0], o.pos.z - eye[2]) < 70) body(o.body, o.pos, false); // not from inside of somebody's head
  if (at === 'home' && scene.living && Math.hypot(eye[0] - MIRROR.p[0], eye[2] - MIRROR.p[2]) < (less ? 2.6 : 4.5) && dot(sub(eye, MIRROR.p), MIRROR.n) > 0.02 && dot(camera.way, MIRROR.n) < 0.55) scene.mirror = { ...MIRROR }; return scene;
}
/** The pictures on the screens. Ten times a second is enough. */
function paint(scene, dt) {
  const near = Math.hypot(eye[0] - MACHINE.x, eye[2] - MACHINE.z); if (scene.living && !playingAt && near < 7) paintMachine(dt); const tv = shared.get('tv', 0); if (scene.living && tv && Math.hypot(eye[0], eye[2]) < 12) { paintScreen(telly, ['cinema', 'arcade', 'band'][tv - 1], now, 2); draw.screen(0, telly); }
  for (const { den } of scene.desks) { const { who } = den, on = isHome(who) && !(who.mood === 'asleep' && !who.own), kinds = kindsOf(who.shows) ?? [who.doing ?? null]; den.set.refresh((c, q) => { if (!on) return false; paintScreen(c, kinds[q.i] ?? null, now + den.i * 7, (who.color ?? 0) + q.i); return true; }); }
}

/** Names, bubbles and what you can do. */
function words(seen, free) {
  for (const o of others.values()) { if (!o.pos || playingAt || closet.isOpen) { o.tag.hidden = true; continue; } const h = o.body.at('head'), p = [h[0], h[1] + 0.33, h[2]], s = onScreen(seen, p), to = sub(h, eye), far = Math.hypot(...to); let there = s && far < 26 && Math.abs(s[0]) < 1.1 && Math.abs(s[1]) < 1.15; if (there) { const clear = lookFar(solids, eye, to.map((v) => v / far), far, 0); there = clear > far - 0.45; } o.tag.hidden = !there; if (!there) continue; if (o.says && now > o.says.until) o.says = null; if (o.says?.text !== o.shown) { o.shown = o.says?.text; o.tag.querySelector('p')?.remove(); if (o.says) { const b = document.createElement('p'); b.dir = 'auto'; b.textContent = o.says.text; o.tag.prepend(b); } } o.tag.classList.toggle('talks', o.talking === true); o.tag.classList.toggle('away', !isPlaying(o)); const k = clamp(2.6 / far, 0.55, 1); o.tag.style.transform = `translate(${((s[0] * 0.5 + 0.5) * innerWidth).toFixed(1)}px, ${((0.5 - s[1] * 0.5) * innerHeight).toFixed(1)}px) translate(-50%, -100%) scale(${k.toFixed(3)})`; }
  thing = free || (playing && my.seat && !playingAt) ? findThing() : null; const text = playingAt ? '' : traffic.on ? (traffic.kind === 'board' || Math.abs(traffic.ride.speed) > 0.7 ? '' : traffic.kind === 'car' ? 'Get out' : 'Get off') : my.seat ? 'Stand up' : thing?.text ?? ''; $('prompt').hidden = !text || !free; if ($('prompt').lastChild.textContent !== text) $('prompt').lastChild.textContent = text; $('prompt').classList.toggle('plain', thing?.plain === true && !my.seat); $('cross').hidden = !free || view === 2; $('cross').classList.toggle('on', !!thing?.use);
}

sharpen(); window.pc.onChat(hearChat); window.pc.onCall((call) => voice.hear(call)); window.pc.onQuiet(() => turnMic(false)); window.pc.onGame(show); requestAnimationFrame(tick);
// While the window is hidden no pictures are drawn, but friends should still see you standing there
setInterval(() => { if (document.hidden && together && data) voice.tell('moves', packMove({ at: performance.now(), x: my.x, y: my.y, z: my.z, yaw: my.bodyYaw, look: [0, 0], vx: 0, vz: 0, air: false, seat: my.seat ? seats.indexOf(my.seat) : -1, move: -1, moveT: 0, hold: my.hold, ride: traffic.code() })); }, 1000);
if (new URLSearchParams(location.search).has('test')) window.game = { traffic, outside, draw, set hour(h) { hour = h; skyAt = -9; }, my, others, shared: () => shared, pillows, dens, seats, voice, held, set, hit, use, sitDown, standUp, doMove, openCloset, closet, go, machineKey, startMachine, drawTab, hurt, get thing() { return thing; }, get data() { return data; }, look(yaw, pitch) { my.yaw = yaw; my.pitch = pitch; }, set view(v) { view = v; }, get view() { return view; }, sharp: () => [sharp, less] };
