// The rooms inside the building. Each one belongs to a kind of app, never to one app:
// lib/windows-sensors.ps1 looks at the app in front and passes on only the room's name.

export const ROOMS = ['library', 'radio', 'arcade', 'band', 'office', 'lab', 'cinema', 'art'];
/** Hours until a room opens, and until it grows. */
export const ROOM_AT = [0.25, 8, 50];
/** A storey is this many units wide, and so is a finished room. */
export const UNITS = ROOM_AT.length;

const each = (value) => Object.fromEntries(ROOMS.map((room) => [room, value(room)]));

export const cleanRoom = (room) => (ROOMS.includes(room) ? room : null);
export const roomsGrown = (hours) => each((room) => ROOM_AT.filter((needed) => (hours?.[room] ?? 0) >= needed).length);

/** Turns anything into a full set of rooms. Whatever doesn't make sense counts as not there. */
export const cleanRooms = (levels) => each((room) => {
  const n = levels?.[room];
  return Number.isInteger(n) && n >= 0 && n <= UNITS ? n : 0;
});

/** What visitors may see: the rooms you opened to them. Nothing tells them that there are others. */
export const onlyOpen = (levels, open) => cleanRooms(each((room) => (open.includes(room) ? levels[room] : 0)));

/** Made-up hours after so many weeks, for the examples. */
export const exampleRooms = (weeks) => {
  const perWeek = { library: 9, radio: 4, arcade: 6, band: 5, office: 3, lab: 2.5, cinema: 1.5, art: 1 };
  return each((room) => perWeek[room] * weeks);
};

/**
 * Who is where: storeys from the basement up. The band plays downstairs, the lobby is on the
 * ground floor, everyone sleeps at the top, and the other rooms are packed in between.
 * `museum` lists the places that something was brought home from. Each has its own piece of wall.
 */
export function planOf(levels, museum = []) {
  const place = (rooms, rest) => {
    let from = 0;
    const placed = rooms.map((room) => { const units = levels[room]; from += units; return { room, from: from - units, units }; });
    if (from < UNITS) placed.push({ room: rest, from, units: UNITS - from });
    return placed;
  };
  const storeys = [[]];
  for (const room of ROOMS) {
    if (room === 'band' || !levels[room]) continue;
    const fits = storeys.find((s) => s.reduce((sum, r) => sum + levels[r], 0) + levels[room] <= UNITS);
    if (fits) fits.push(room); else storeys.push([room]);
  }
  const whole = (room) => [{ room, from: 0, units: UNITS }];
  const halls = [];
  for (let i = 0; i < museum.length; i += UNITS) {
    const walls = museum.slice(i, i + UNITS).map((where, from) => ({ room: 'museum', where, from, units: 1 }));
    if (walls.length < UNITS) walls.push({ room: 'empty', from: walls.length, units: UNITS - walls.length });
    halls.push(walls);
  }
  return [place(levels.band ? ['band'] : [], 'boiler'), whole('lobby'), ...storeys.map((s) => place(s, 'empty')), ...halls, whole('attic')]
    .map((rooms, i) => ({ floor: i - 1, rooms }));
}
