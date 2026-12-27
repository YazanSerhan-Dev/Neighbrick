// Cars, bikes and skateboards in the game: who sits on them, where they are, and how they look. How they drive
// is in lib/ride.js. Whoever drives says where it is, and everybody else sits on what the driver's PC says.
import { fromRoad, groundAt } from '../../lib/block.js';
import { fromPart } from '../../lib/house.js';
import { KINDS, RIDES, asSolid, bumps, codeOf, drive, forRides, kindOf, readCode, seatAt, stepOff } from '../../lib/ride.js';
import { floorAt, whereIs } from '../../lib/walk.js';
import { clamp, matrix, place, standing, times, turnBy } from './maths.js';

const CARS = ['#b02a20', '#2f7672'], BIKES = ['#e0a43a', '#7fb8a4', '#5f7fb0'], SIDEWAYS = -1.25, GONE = 6; // seconds without a word from the driver
const tipX = (a) => { const c = Math.cos(a), s = Math.sin(a); return matrix([[1, 0, 0], [0, c, s], [0, -s, c]], [0, 0, 0]); }, tipZ = (a) => { const c = Math.cos(a), s = Math.sin(a); return matrix([[c, s, 0], [-s, c, 0], [0, 0, 1]], [0, 0, 0]); }, moved = (x, y, z) => standing(x, y, z);
const lin = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
const poseOf = (r) => times(standing(r.x, r.y, r.z, r.yaw), times(tipX(-(r.pitch ?? 0)), tipZ(r.lean ?? 0)));

/** `game` gives: my, myId, others, isPlaying, solids (without rides), get, set, hurt, toast, sounds. */
export function createTraffic(game) {
  const start = (r) => ({ x: r.x, y: groundAt(r.x, r.z), z: r.z, yaw: r.yaw, speed: 0, steer: 0, pitch: 0, lean: 0, turn: 0, vy: 0, ground: true });
  const rides = RIDES.map((r, i) => ({ i, kind: r.kind, by: null, gone: 0, ...start(r), color: lin(r.kind === 'car' ? CARS[i % 2] : BIKES[(i + 1) % 3]) })), boards = new Map(); let me = null, walls = null, wallsFor = null, hopped = false, pushing = 0;
  const kind = () => (me ? kindOf(me.ride) : null), ride = () => (me ? (me.ride === 'board' ? boards.get(game.myId) : rides[me.ride]) : null), mine = (r) => me && ride() === r;
  const park = (r, [x, z, yaw]) => Object.assign(r, { x, z, yaw, y: floorAt(game.solids, x, z, 0.3), speed: 0, vy: 0, by: null, gone: 0, steer: 0 });
  const spotOf = (r) => [r.x, r.z, ((r.yaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)].map((n) => Math.round(n * 1000) / 1000);
  /** Who sits where. */
  function taken(i) { const list = new Set(); if (me?.ride === i) list.add(me.seat); for (const o of game.others.values()) { const c = o.pos && game.isPlaying(o) && readCode(o.pos.ride ?? -1); if (c && c.ride === i) list.add(c.seat); } return list; }
  const freeSeat = (i) => { const t = taken(i); for (let s = 1; s < KINDS[rides[i].kind].seats.length; s++) if (!t.has(s)) return s; return -1; };

  function getOn(i) {
    const r = rides[i]; if (me) return; let seat = 0; if (r.by !== null) { seat = freeSeat(i); if (seat < 0) { game.toast('No free seat'); return; } } me = { ride: i, seat }; if (seat === 0) { r.by = game.myId; r.gone = 0; game.set(`ride${i}`, game.myId); } hopped = true; game.my.yaw = r.yaw; game.my.pitch = r.kind === 'car' ? -0.1 : -0.28; game.sounds.play(r.kind === 'car' ? 'shut' : 'take', [r.x, 0.8, r.z], 0.6); sit();
  }
  /** `flung`: not on purpose. */
  function getOff(flung = false) {
    if (!me) return; const { my } = game, r = ride(), k = kind(), one = KINDS[k].seats[me.seat], was = me; me = null; const at = k === 'board' ? { x: r.x, z: r.z } : stepOff(r, k, one, game.solids, (p) => whereIs(p.x, p.z) === 'street' && fromRoad(p.x, p.z) < 7), keep = flung ? 0.7 : k === 'board' ? 0.5 : 0;
    Object.assign(my, { x: at.x, z: at.z, y: Math.max(floorAt(game.solids, at.x, at.z, r.y + 0.1), k === 'board' ? r.y : -1), vx: Math.sin(r.yaw) * r.speed * keep, vz: Math.cos(r.yaw) * r.speed * keep, vy: 0, ground: true, bodyYaw: r.yaw }); if (k === 'board') boards.delete(game.myId); else if (was.seat === 0) { const spot = spotOf(r); park(r, spot); game.set(`ride${r.i}`, spot); } game.sounds.play(k === 'car' ? 'shut' : 'take', [at.x, 0.8, at.z], 0.5);
  }
  function board() { const { my } = game; if (me) { if (me.ride === 'board') getOff(); return; } if (whereIs(my.x, my.z) !== 'street') { game.toast('The skateboard is for the street'); return; } boards.set(game.myId, { kind: 'board', ...start({ x: my.x, z: my.z, yaw: my.yaw }), y: my.y, speed: Math.max(0, my.vx * Math.sin(my.yaw) + my.vz * Math.cos(my.yaw)) }); me = { ride: 'board', seat: 0 }; hopped = true; game.sounds.play('take'); sit(); }

  /** The body goes where the seat is. */
  const seatOn = (r, k, seat) => { const s = KINDS[k].seats[seat]; return k === 'board' ? times(poseOf(r), standing(0, 0, 0, SIDEWAYS)) : times(poseOf(r), moved(s.x, 0, s.z)); };
  function sit() { const { my } = game, r = ride(), s = seatAt(r, KINDS[kind()].seats[me.seat]); Object.assign(my, { x: s.x, y: r.y, z: s.z, vx: Math.sin(r.yaw) * r.speed, vz: Math.cos(r.yaw) * r.speed, vy: 0, ground: true, bodyYaw: r.yaw }); }
  /** How it looks when it moves. */
  function show(r, k, dt) { const wheel = k === 'car' ? 0.3 : k === 'bike' ? 0.34 : 0.03; r.turn = (r.turn + r.speed * dt / wheel) % (Math.PI * 200); const want = k === 'car' ? -r.steer * Math.min(0.05, Math.abs(r.speed) * 0.005) : r.steer * Math.min(0.34, Math.abs(r.speed) * 0.045); r.lean += (want - r.lean) * (1 - Math.exp(-dt * 8)); }
  const slope = (r, k, dt) => { const l = KINDS[k].base / 2, s = Math.sin(r.yaw), c = Math.cos(r.yaw), f = floorAt(game.solids, r.x + s * l, r.z + c * l, r.y + 0.1, 0.04), b = floorAt(game.solids, r.x - s * l, r.z - c * l, r.y + 0.1, 0.04), up = r.y - (f + b) / 2 > 0.12; r.pitch += ((up ? 0 : Math.atan2(f - b, KINDS[k].base)) - r.pitch) * (1 - Math.exp(-dt * 14)); };

  return {
    rides, boards, getOn, getOff, board, get on() { return me; }, get kind() { return kind(); }, get ride() { return ride(); }, code: () => (me ? codeOf(me.ride, me.seat) : -1),
    /** Somebody got on or off, on any PC. */
    hear(i, v) { const r = rides[i]; if (typeof v === 'string') { r.by = v; r.gone = 0; if (me?.ride === i && me.seat === 0 && v !== game.myId) { const seat = freeSeat(i); if (seat > 0) me.seat = seat; else { me = null; getOffSoftly(r); } } } else { if (me?.ride === i && me.seat === 0) return; park(r, v); if (me?.ride === i) getOff(); } },
    reset() { if (me) getOff(); rides.forEach((r, i) => Object.assign(r, start(RIDES[i]), { by: null, gone: 0 })); boards.clear(); },
    /** Cars and bikes are in the way of everybody who isn't on them. */
    walls: () => rides.filter((r) => !mine(r)).map((r) => asSolid(r.kind, r)),
    /** `keys`: go and side from -1 to 1, and jump. */
    drive(dt, keys) {
      if (!me) return; const { my } = game, r = ride(), k = kind(); if (me.seat === 0) {
        if (wallsFor !== game.solids) { wallsFor = game.solids; walls = forRides(game.solids); } const all = [...walls, ...rides.filter((q) => q !== r && Math.hypot(q.x - r.x, q.z - r.z) < 6).map((q) => asSolid(q.kind, q))], before = r.yaw, tap = keys.jump && !hopped; hopped = keys.jump; r.landed = false; pushing = k === 'board' && keys.go > 0 && r.speed < 6.2 && r.ground ? pushing + dt : 0;
        const crash = drive(r, k, k === 'board' ? { go: Math.max(0, keys.go), brake: keys.go < 0, turn: clamp(-turnBy(r.yaw, my.yaw) * 1.8, -1, 1), hop: tap } : { go: keys.go, turn: keys.side, brake: k === 'car' && keys.jump, hop: k === 'bike' && tap }, dt, all); r.pushing = pushing; if (k !== 'board') my.yaw += r.yaw - before; if (tap && KINDS[k].hop && !r.ground) game.sounds.play('hop'); if (r.landed) game.sounds.play('clack');
        if (crash > 1.6) game.sounds.play(k === 'car' ? 'crash' : 'thump', null, clamp(crash / 8, 0.15, 1)); if ((k === 'board' && crash > 4.6) || (k === 'bike' && crash > 6)) { const back = [-Math.sin(r.yaw), -Math.cos(r.yaw)]; getOff(true); game.hurt(back, 1.5, 'fall'); return; }
      } show(r, k, dt); if (me.seat > 0 && r.gone > 2) { getOff(); return; } sit();
    },
    /** Where a friend is who rides something. First everybody who drives, then who sits with them. */
    follow(o, dt, drivers) {
      const code = readCode(o.pos?.ride ?? -1), id = o.who.id; if (!code || !game.isPlaying(o)) { boards.delete(id); return; } const p = o.pos, speed = p.vx * Math.sin(p.yaw) + p.vz * Math.cos(p.yaw);
      if (drivers && code.seat === 0) { const k = kindOf(code.ride); let r; if (code.ride === 'board') { r = boards.get(id); if (!r) boards.set(id, r = { kind: 'board', ...start(p) }); } else { r = rides[code.ride]; if (r.by !== id) { if (r.by !== null || game.get(`ride${code.ride}`) !== id) return; r.by = id; } r.gone = 0; r.seen = true; } /* after they parked it, the last bit of their way still arrives */ const at = fromPart(p, -code.x, -code.z), rate = turnBy(r.yaw, p.yaw) / Math.max(dt, 1e-3), steer = Math.abs(speed) > 0.6 ? clamp(-rate * KINDS[k].base / speed / KINDS[k].turn, -1, 1) : 0; r.steer += (steer - r.steer) * (1 - Math.exp(-dt * 7)); Object.assign(r, { x: at.x, y: p.y, z: at.z, yaw: p.yaw, speed }); slope(r, k, dt); show(r, k, dt); r.pushing = k === 'board' && speed > 0.5 && speed < 6 && Math.sin(performance.now() / 260) > 0 ? 1 : 0; p.on = seatOn(r, k, 0); p.sits = code.kind; p.from = r; }
      else if (!drivers && code.seat > 0) { const r = rides[code.ride], s = seatAt(r, code); Object.assign(p, { x: s.x, y: r.y, z: s.z, yaw: r.yaw, vx: Math.sin(r.yaw) * r.speed, vz: Math.cos(r.yaw) * r.speed, on: seatOn(r, r.kind, code.seat), sits: code.kind, from: r }); }
    },
    /** Drivers who went away, and people who are in the way. */
    step(dt) {
      for (const r of rides) { if (r.by === null || r.by === game.myId) continue; const o = game.others.get(r.by), there = o && game.isPlaying(o) && readCode(o.pos?.ride ?? -1)?.ride === r.i; if (there) continue; r.gone += dt; r.speed *= Math.exp(-dt * 5); if (r.gone > GONE) { const spot = spotOf(r); park(r, spot); if (r.seen) game.set(`ride${r.i}`, spot); r.seen = false; /* whoever saw it says where it stands now */ } }
      for (const id of boards.keys()) if (id !== game.myId && !game.others.has(id)) boards.delete(id); if (me) return; const { my } = game; for (const r of [...rides.filter((q) => q.by !== null && q.by !== game.myId), ...[...boards].filter(([id]) => id !== game.myId).map(([, b]) => b)]) { const d = bumps(r, r.kind, my); if (d) game.hurt(d, 2.4 + Math.min(4, Math.abs(r.speed) * 0.3), 'ride'); }
    },
    /** Everything about how I sit, for my own body. */
    get seat() { return me && { sits: KINDS[kind()].seats[me.seat].kind, on: seatOn(ride(), kind(), me.seat), from: ride(), sideways: me.ride === 'board' }; },
    SIDEWAYS,
    /** What you can get on from where you stand. */
    offers: () => rides.map((r) => { const car = r.kind === 'car', full = r.by !== null && freeSeat(r.i) < 0; return { p: [r.x, r.y + (car ? 0.75 : 0.8), r.z], text: full ? 'No free seat' : r.by !== null ? (car ? 'Get in' : 'Sit on the back') : car ? 'Drive' : 'Ride the bike', use: full ? null : () => getOn(r.i), wide: car ? 1.0 : 0.6, far: car ? 3.1 : 2.4 }; }),
    /** Puts everything into the picture. `light(p)` gives the light at a place, `night` is from 0 to 1. */
    draw(scene, eye, light, night, colorOf) {
      const add = (mesh, model, l, tint) => scene.things.push({ mesh, model, ...l, ...(tint ? { tint: [...tint, 1] } : {}) });
      for (const r of rides) {
        if (Math.hypot(r.x - eye[0], r.z - eye[2]) > 75) continue; const P = poseOf(r), l = light([r.x, r.y, r.z]);
        if (r.kind === 'car') { add('carPaint', P, l, r.color); add('carRest', P, l); scene.panes.push({ mesh: 'carGlass', model: P, lamps: l.lamps }); for (const [x, z] of [[0.66, 1.15], [-0.66, 1.15], [0.66, -1.15], [-0.66, -1.15]]) add('carWheel', times(times(P, standing(x, 0.3, z, z > 0 ? -r.steer * 0.5 : 0)), tipX(r.turn)), l); if (night > 0.2 && r.by !== null) for (const s of [-1, 1]) scene.glows.push({ p: place(P, [s * 0.53, 0.63, 1.72]), size: 0.75, near: 0.1, color: [1, 0.9, 0.7], much: 0.7 * night }, { p: place(P, [s * 0.55, 0.6, -1.8]), size: 0.35, near: 0.1, color: [1, 0.15, 0.08], much: 0.5 * night }); }
        else { add('bikePaint', P, l, r.color); add('bikeRest', P, l); add('bikeWheel', times(times(P, moved(0, 0.34, -0.53)), tipX(r.turn)), l); const F = times(P, standing(0, 0.75, 0.37, -r.steer * 0.55)); add('bikeFork', F, l); add('bikeWheel', times(times(F, moved(0, -0.41, 0.16)), tipX(r.turn)), l); const a = r.turn * 0.42, C = times(times(P, moved(0, 0.3, -0.05)), tipX(a)); add('bikeCrank', C, l); for (const s of [-1, 1]) add('bikePedal', times(P, moved(s * 0.12, 0.3 + Math.cos(a) * s * 0.16, -0.05 + Math.sin(a) * s * 0.16)), l); }
      }
      for (const [id, r] of boards) { const P = poseOf(r), l = light([r.x, r.y, r.z]); add('boardPaint', P, l, colorOf(id)); add('boardRest', P, l); }
    },
    /** The sound of everything that rolls. */
    hum(sounds) { for (const r of rides) sounds.roll(`ride${r.i}`, r.by !== null && r.gone < 1 ? { kind: r.kind, p: [r.x, 0.5, r.z], speed: Math.abs(r.speed), near: mine(r) } : null); for (const [id, r] of boards) sounds.roll(id, { kind: 'board', p: [r.x, r.y, r.z], speed: r.ground === false ? 0 : Math.abs(r.speed), near: id === game.myId }); sounds.keep([...rides.map((r) => `ride${r.i}`), ...boards.keys()]); },
  };
  function getOffSoftly(r) { const at = stepOff(r, r.kind, KINDS[r.kind].seats[0], game.solids, () => true); Object.assign(game.my, { x: at.x, z: at.z, y: 0, vx: 0, vz: 0, vy: 0, ground: true }); game.toast('Somebody was faster'); }
}
