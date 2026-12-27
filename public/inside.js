// The building with its front wall open, like a doll's house: rooms, a lift, and the residents.
// Everything here is flat. x runs from the building's left edge, y goes up from the pavement.
import { planOf, UNITS } from '../lib/rooms.js';
import { foundAt, PLACE_IDS, residentsInside } from '../lib/trips.js';
import { createFinds, SLOT, slotOf } from './finds.js';
import { drawResident, lookOf } from './residents.js';
import { createRooms, HIGH, UNIT, WALLS } from './rooms.js';

const WALL = 4;                // thickness of the outer walls
const SHAFT = 16;              // the lift
const STOREY = HIGH + 3;       // a room and the floor under it
const ROOMS_AT = WALL + SHAFT + 2;
export const WIDE = ROOMS_AT + UNITS * UNIT - 2 + WALL;
const LIFT_AT = WALL + SHAFT / 2;
const ROOF = 46;               // chimney, tank and some air above the top floor
const RIDERS = 4;
const OPENING_SECONDS = 0.9;

/** What people do in each room, when they have arrived. */
const DOES = { library: 'read', radio: 'talk', arcade: 'dance', band: 'play', office: 'type', lab: 'type', cinema: 'watch', art: 'paint', museum: 'look' };

const random = (from, to) => from + Math.random() * (to - from);

const planFor = ({ rooms, finds }) => planOf(rooms, PLACE_IDS.filter((place) => foundAt(finds, place).length));

/** How much room the open building needs, in drawing pixels. */
export function insideSize(house) {
  const storeys = planFor(house).length - 1; // the cellar is below the pavement
  return { width: WIDE + 26, above: storeys * STOREY + ROOF, below: STOREY + 10 };
}

export function createInside({ noise, mix, rgb, css, reducedMotion }) {
  const { still, moving, inFront } = createRooms(noise);
  const museum = createFinds(noise);
  let house = null, plan = [], planned = '';
  let people = [];
  let lift = { y: 0, stops: [], wait: 0 };
  let open = 0; // 0: the front wall is closed, 1: it is open

  const roomAt = (floor, x) => plan.find((s) => s.floor === floor)?.rooms.find((room) => x >= left(room) - 1 && x < left(room) + room.units * UNIT);
  const left = ({ from }) => ROOMS_AT + from * UNIT;
  const whereIs = (name) => { for (const { floor, rooms } of plan) for (const room of rooms) if (room.room === name) return { ...room, floor }; return null; };

  // Residents ------------------------------------------------------------------

  const isUp = () => house.mood !== 'asleep' && house.mood !== 'off';
  const wanted = () => residentsInside(house.floors);
  /** Everyone who isn't on a trip. */
  const atHome = () => people.filter((p) => !house.away.includes(p.i));

  function newPerson(i) {
    const p = { i, ...lookOf(noise, house.crew, i), pace: 0.8 + noise(i, 4) * 0.5, floor: 0, y: 0, x: 0, steps: [], walking: false, riding: false, act: null, facing: 1 };
    const goal = goalFor(p); // everybody is somewhere already when the wall opens
    return Object.assign(p, { floor: goal.floor, y: goal.floor * STOREY, x: goal.x, act: goal.act, steps: [{ wait: random(1, 6), act: goal.act }], for: goal.for });
  }

  /** The room you are using gets most of the residents. The last few play in the band while there is music. */
  function goalFor(p) {
    const many = wanted();
    if (!isUp()) {
      const attic = plan.at(-1);
      return { floor: attic.floor, x: ROOMS_AT + 3 + (p.i % 5) * 32 + 9, act: 'sleep', for: 'attic' };
    }
    const active = house.room && whereIs(house.room), band = house.music && whereIs('band');
    let room = null;
    if (band && p.i >= many - 3) room = band;
    else if (active && p.i < Math.ceil(many * 0.6)) room = active;
    else {
      const all = plan.flatMap(({ floor, rooms }) => rooms.map((r) => ({ ...r, floor }))).filter(({ room: name }) => !['empty', 'attic', 'boiler'].includes(name));
      room = all[Math.floor(Math.random() * all.length)];
    }
    const busy = room.room === house.room || (room.room === 'band' && house.music);
    let x = left(room) + random(6, room.units * UNIT - 12);
    if (room.room === 'band' && house.music && p.i >= many - 3) x = left(room) + [11, 47, room.units > 1 ? 70 : 30][p.i - many + 3];
    if (room.room === 'cinema') x = left(room) + 9 + 9 * Math.floor(random(0, Math.min(room.units * UNIT - 18, 108) / 9));
    return { floor: room.floor, x, act: busy || Math.random() < 0.5 ? DOES[room.room] ?? null : null, for: busy ? room.room : null };
  }

  function sendTo(p, goal) {
    p.for = goal.for;
    p.act = null;
    p.steps = p.floor === goal.floor ? [] : [{ x: LIFT_AT + (p.i % 3) * 2 - 2 }, { ride: goal.floor }];
    p.steps.push({ x: goal.x }, { wait: goal.act === 'sleep' ? 1e9 : random(6, 16), act: goal.act });
  }

  /** Everyone who should be somewhere else sets off, but not all at the same moment. */
  function rearrange() {
    for (const p of atHome()) {
      if (p.riding) { p.again = true; continue; }
      p.steps = [{ wait: random(0, 1.5), act: p.act === 'sleep' ? null : p.act }, { think: true }];
    }
  }

  function live(p, dt) {
    if (!p.steps.length) sendTo(p, goalFor(p));
    const now = p.steps[0];
    p.walking = false;
    if (now.think) { sendTo(p, goalFor(p)); return; }
    if ('wait' in now) { p.act = now.act ?? null; now.wait -= dt; if (now.wait <= 0) { p.act = null; p.steps.shift(); } return; }
    if ('x' in now) {
      const gap = now.x - p.x, step = 17 * p.pace * dt * (house.mood === 'busy' ? 1.7 : 1);
      p.facing = Math.sign(gap) || p.facing;
      p.walking = Math.abs(gap) > step;
      p.x = p.walking ? p.x + Math.sign(gap) * step : now.x;
      if (!p.walking) p.steps.shift();
      return;
    }
    // Riding the lift: call it, step in, and step out at the right floor
    if (!p.riding) {
      if (!lift.stops.includes(p.floor)) lift.stops.push(p.floor);
      if (lift.wait > 0 && lift.y === p.floor * STOREY && atHome().filter((q) => q.riding).length < RIDERS) { p.riding = true; if (!lift.stops.includes(now.ride)) lift.stops.push(now.ride); }
      return;
    }
    p.y = lift.y;
    if (lift.wait > 0 && lift.y === now.ride * STOREY) {
      Object.assign(p, { riding: false, floor: now.ride, y: lift.y });
      p.steps.shift();
      if (p.again) { p.again = false; p.steps = [{ think: true }]; }
    }
  }

  function stepLift(dt) {
    if (lift.wait > 0) { lift.wait -= dt; return; }
    if (!lift.stops.length) return;
    const goal = lift.stops[0] * STOREY, step = 46 * dt;
    if (Math.abs(goal - lift.y) > step) { lift.y += Math.sign(goal - lift.y) * step; return; }
    lift.y = goal;
    lift.stops.shift();
    lift.wait = 1;
  }

  // Drawing --------------------------------------------------------------------

  function drawPerson(r, p, time) {
    const { skin, hair, act } = p;
    if (act === 'sleep') { // only the head on the pillow. The blanket is part of the bed.
      const x = Math.round(p.x) - 2, y = p.y + (p.i < 5 ? 3 : 14);
      r(x - 7, y + 4, 4, 3, skin); r(x - 8, y + 5, 2, 3, hair);
      const t = (time / 2600 + p.i * 0.31) % 1;
      if (!reducedMotion) { const s = `rgb(246 234 216 / ${1 - t})`, zx = Math.round(x - 4 + t * 5), zy = Math.round(y + 8 + t * 5); r(zx, zy + 2, 3, 1, s); r(zx + 1, zy + 1, 1, 1, s); r(zx, zy, 3, 1, s); }
      return;
    }
    drawResident(r, p, p.x, p.y, time);
  }

  /** Windows in the back wall show the real time of day. */
  function backWindow(r, x, sky) {
    r(x, 13, 13, 14, '#ecd3ae');
    r(x + 1, 14, 11, 12, css(mix(sky.middle, sky.shade, sky.shadeAmount * 0.5)));
    if (sky.night > 0.5) { r(x + 3, 22, 1, 1, '#f6ead8'); r(x + 9, 18, 1, 1, '#f6ead8'); r(x + 8, 24, 1, 1, '#f6ead8'); }
    r(x + 6, 14, 1, 12, '#ecd3ae'); r(x, 19, 13, 1, '#ecd3ae');
  }
  const WINDOWS = { library: [], office: [1, 24], lab: [], art: [], lobby: [], attic: [], empty: [36] };

  function drawRoom(at, room, floor, time, sky) {
    const { room: name, units, from } = room, x0 = left(room), y0 = floor * STOREY, w = units * UNIT - 2, [wall, pattern, ground, edge] = WALLS[name];
    const r = (x, y, wide, h, color) => at(x0 + x, y0 + y, wide, h, color);
    if (name === 'museum') { r(0, -3, w, 3, ground); r(0, -1, w, 1, edge); return museum.wall(r, room.where); }
    r(0, 0, w, HIGH, wall);
    for (let x = 3; x < w; x += 6) r(x, 0, 1, HIGH, pattern);
    r(0, 0, w, 1, edge); r(0, -3, w, 3, ground); r(0, -1, w, 1, edge);
    for (const x of WINDOWS[name] ?? []) backWindow(r, x, sky);
    still[name](r, units, from);
    const used = isUsed(name);
    moving[name](r, units, reducedMotion ? 0 : time, used, Math.min(1, house.cpu / 100), sky.night, from);
  }

  const isUsed = (name) => isUp() && (name === house.room || (name === 'band' && house.music));

  /** Rooms nobody uses are dim. At night they are darker, and when the PC sleeps only the moon is left. */
  function drawDark(at, room, floor, sky) {
    const { room: name, units } = room;
    if (isUsed(name)) return at(left(room), floor * STOREY, units * UNIT - 2, HIGH, 'rgb(255 217 138 / .09)');
    const lived = name === 'lobby' || atHome().some((p) => !p.riding && p.floor === floor && p.act !== 'sleep' && roomAt(floor, p.x)?.from === room.from);
    const dark = !isUp() ? 0.62 : (lived ? 0.08 : 0.24) + sky.night * 0.16;
    at(left(room), floor * STOREY, units * UNIT - 2, HIGH, `rgb(18 16 48 / ${dark})`);
  }

  function drawShell(at, sky, time) {
    const [wall, wallShade] = house.look.map((hex) => css(mix(rgb(hex), sky.shade, sky.shadeAmount * 0.6)));
    const shade = (hex) => css(mix(rgb(hex), sky.shade, sky.shadeAmount * 0.6));
    const top = plan.at(-1).floor * STOREY + HIGH;
    at(0, 0, WIDE, top + 3, wallShade);
    at(0, 0, WALL, top + 3, wall); at(WIDE - WALL, 0, WALL, top + 3, wall);
    for (let y = 3; y < top; y += 6) for (const x of [0, WIDE - WALL]) at(x + (y % 4 ? 0 : 1), y, 3, 1, wallShade);
    at(-2, top + 1, WIDE + 4, 4, shade('#ecd3ae')); at(-2, top + 1, WIDE + 4, 1, shade('#c4a289'));
    // The same roof as outside: chimney, water tank and antenna
    const roof = top + 5;
    at(14, roof, 14, 17, wall); at(24, roof, 4, 17, wallShade); at(12, roof + 17, 18, 3, shade('#ecd3ae')); at(16, roof + 20, 10, 1, shade('#3a2d3a'));
    for (const x of [WIDE - 42, WIDE - 24]) at(x, roof, 2, 7, shade('#4b3a42'));
    at(WIDE - 46, roof + 7, 28, 14, shade('#a5724f')); at(WIDE - 28, roof + 7, 10, 14, shade('#80543f')); at(WIDE - 46, roof + 11, 28, 1, shade('#6d4738')); at(WIDE - 44, roof + 21, 24, 2, shade('#d8a67c'));
    at(70, roof, 1, 24, shade('#4b4a5c')); at(66, roof + 17, 9, 1, shade('#4b4a5c')); at(68, roof + 21, 5, 1, shade('#4b4a5c'));
    if (house.mood !== 'off' && (reducedMotion || Math.floor(time / 1200) % 2)) at(70, roof + 24, 2, 2, '#ff5a4a');
    // The cellar's walls, and the shaft
    const bottom = -STOREY;
    at(-1, bottom - 5, WIDE + 2, STOREY + 5, shade('#8b7e7b')); at(-1, bottom - 5, WIDE + 2, 1, shade('#6c6163'));
    at(WALL, bottom, SHAFT, top - bottom, '#241f31');
    at(WALL + SHAFT, bottom, 2, top - bottom, wallShade);
    for (const { floor } of plan) { at(WALL, floor * STOREY - 1, 1, 1, '#4b4a5c'); at(WALL + SHAFT, floor * STOREY, 2, 18, '#3a2d3a'); at(WALL + SHAFT, floor * STOREY + 21, 2, 2, lift.stops.includes(floor) ? '#ffd36b' : '#4b3a42'); }
  }

  function drawLift(at, top) {
    const y = Math.round(lift.y);
    at(LIFT_AT, y + 20, 1, Math.max(0, top - y - 20), '#66647a');
    at(WALL + 1, y - 1, SHAFT - 2, 22, '#8a8a98'); at(WALL + 2, y, SHAFT - 4, 20, isUp() ? '#f0dcae' : '#5d5670'); at(WALL + 2, y, SHAFT - 4, 1, '#6d4738');
  }

  /** The front wall, the way it looks when it is closed. It slides away to the right. */
  function drawFront(ctx, at, x0, y0, sky) {
    if (open >= 1) return;
    const top = plan.at(-1).floor * STOREY + HIGH + 1, moved = Math.round(WIDE * open * open * (3 - 2 * open));
    const shade = (hex) => css(mix(rgb(hex), sky.shade, sky.shadeAmount * 0.6)), [wall, dark, awning] = house.look;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, y0 - top, WIDE, top);
    ctx.clip();
    const f = (x, y, w, h, color) => at(x + moved, y, w, h, color);
    f(0, 0, WIDE, top, shade(wall));
    for (let i = 0; i < top * 1.6; i++) f(Math.floor(noise(i, 91) * (WIDE - 4)), Math.floor(noise(i, 92) * top), 4, 1, shade(dark));
    for (const { floor } of plan) {
      if (floor < 0) continue;
      f(0, floor * STOREY - 2, WIDE, 2, shade('#ecd3ae'));
      if (!floor) continue;
      for (let x = 10; x < WIDE - 14; x += 22) { const lit = isUp() && noise(house.seed, floor, x) < 0.55; f(x - 1, floor * STOREY + 7, 13, 17, shade('#ecd3ae')); f(x, floor * STOREY + 8, 11, 15, lit ? '#ffd98a' : shade('#5c8096')); f(x + 5, floor * STOREY + 8, 1, 15, shade('#ecd3ae')); }
    }
    f(0, 0, WIDE, STOREY - 4, shade('#e0c3a0'));
    f(14, 5, 74, 19, shade('#4a2f38')); f(16, 6, 70, 17, isUp() ? '#f9cf7d' : shade('#33405c')); for (let i = 0; i < 20; i++) f(12 + i * 4, 23, 4, 5, i % 2 ? shade('#f0e2c8') : shade(awning));
    f(WIDE - 52, 0, 22, 27, shade('#4a2f38')); f(WIDE - 50, 0, 18, 25, shade('#7a4640')); f(WIDE - 36, 11, 2, 3, shade('#e9c46a'));
    ctx.restore();
  }

  function drawGround(at, x0, W, below, sky) {
    const shade = (hex) => css(mix(rgb(hex), sky.shade, sky.shadeAmount * 0.75));
    at(-x0, -below, W, below, shade('#5c3d3f'));
    for (let i = 0; i < W / 5; i++) at(-x0 + Math.floor(noise(i, 95) * W), -8 - Math.floor(noise(i, 96) * (below - 8)), 4, 2, shade(i % 2 ? '#744f4f' : '#4d3336'));
    at(-x0, -5, W, 5, shade('#7a5246'));
    at(-x0, -2, W, 2, shade('#c9b9a4'));
  }

  return {
    /** Which building to look into, and what goes on there. */
    set(next, justEntered) {
      const back = people.filter((p) => house?.away.includes(p.i) && !next.away.includes(p.i));
      const doing = () => [house.room, house.music, isUp(), house.away].join();
      const before = house && doing();
      house = next;
      const now = JSON.stringify([house.rooms, house.finds, house.crew]);
      if (justEntered || now !== planned) {
        planned = now;
        plan = planFor(house);
        lift = { y: 0, stops: [], wait: 0 };
        people = [];
      }
      // Whoever was away comes in through the front door
      for (const p of back) Object.assign(p, { floor: 0, y: 0, x: ROOMS_AT + 144, riding: false, again: false, walking: false, act: null, steps: [] });
      if (justEntered) open = reducedMotion ? 1 : 0;
      for (let i = people.length; i < wanted(); i++) people.push(newPerson(i));
      people.length = wanted();
      if (reducedMotion) people = people.map((p) => newPerson(p.i));
      else if (before && !justEntered && before !== doing()) rearrange();
    },

    draw(ctx, x0, y0, W, H, sky, time, dt) {
      const at = (x, y, w, h, color) => {
        const l = Math.round(x), b = Math.round(y), high = Math.max(1, Math.round(h));
        ctx.fillStyle = color;
        ctx.fillRect(x0 + l, y0 - b - high, Math.max(1, Math.round(w)), high);
      };
      open = Math.min(1, open + dt / OPENING_SECONDS);
      if (!reducedMotion) { stepLift(dt); for (const p of atHome()) live(p, dt); }
      drawGround(at, x0, W, H - y0, sky);
      drawShell(at, sky, time);
      for (const { floor, rooms } of plan) {
        at(ROOMS_AT, floor * STOREY - 3, UNITS * UNIT - 2, 3, '#3a2d3a');
        for (const room of rooms) drawRoom(at, room, floor, time, sky);
        // Doorways between rooms on the same floor
        for (const { from } of rooms) if (from) { const x = ROOMS_AT + from * UNIT - 2; at(x, floor * STOREY + 18, 2, HIGH - 18, css(rgb(house.look[1]))); at(x, floor * STOREY, 2, 18, '#3a2d3a'); }
      }
      drawLift(at, plan.at(-1).floor * STOREY + HIGH);
      for (const p of atHome()) drawPerson(at, p, reducedMotion ? 0 : time);
      for (const { floor, rooms } of plan) for (const room of rooms) {
        inFront[room.room]?.((x, y, w, h, color) => at(left(room) + x, floor * STOREY + y, w, h, color), room.units);
        drawDark(at, room, floor, sky);
        // The finds have their own little spotlights, so the dark doesn't reach them
        if (room.room === 'museum') museum.stands((x, y, w, h, color) => at(left(room) + x, floor * STOREY + y, w, h, color), room.where, foundAt(house.finds, room.where), reducedMotion ? 3000 : time, { sky, house });
      }
      drawFront(ctx, at, x0, y0, sky);
    },

    /** Where smoke comes out. */
    chimney: () => ({ x: 21, y: plan.at(-1).floor * STOREY + HIGH + 26 }),

    /** Which room is at this point? Null means outside the building. */
    at(x, y) {
      const top = plan.at(-1).floor * STOREY + HIGH;
      if (x < 0 || x >= WIDE || y < -STOREY || y > top) return null;
      const who = atHome().findLast((p) => Math.abs(p.x - x) <= 4 && y >= p.y - 1 && y <= p.y + 14 && p.act !== 'sleep');
      if (who && open >= 1) return { room: 'resident', i: who.i, act: who.walking || who.riding ? 'walk' : who.act, x: who.x, y: who.y + 15, used: false };
      const floor = Math.floor(y / STOREY), room = roomAt(floor, x);
      if (!room) return { room: 'lift', x: LIFT_AT, y: floor * STOREY + HIGH, used: false };
      if (room.room === 'museum') {
        const find = foundAt(house.finds, room.where).find((one) => x - left(room) >= slotOf(one) - 1 && x - left(room) < slotOf(one) + SLOT - 1);
        return { room: 'museum', where: room.where, find, x: find ? left(room) + slotOf(find) + 7 : left(room) + UNIT / 2, y: floor * STOREY + HIGH, used: false };
      }
      return { room: room.room, x: left(room) + room.units * UNIT / 2, y: floor * STOREY + HIGH, used: isUsed(room.room) };
    },
  };
}
