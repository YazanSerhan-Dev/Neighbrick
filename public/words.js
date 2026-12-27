import { kindsOf } from '../lib/desk.js';
import { lookOf, RARE_IDS } from '../lib/rare.js';
import { stageOf } from '../lib/trips.js';

const DOING = {
  calm: 'is taking it easy', busy: 'is working hard', gaming: 'is gaming', asleep: 'is away', off: 'is offline',
};
export const describe = ({ name, mood, floors }) => ({
  who: name || 'A neighbour',
  what: `${DOING[mood]}, ${floors} floors`,
});

const ROOM_DOING = {
  library: 'browsing', radio: 'chatting', arcade: 'playing a game', band: 'listening to music', office: 'reading and writing', lab: 'coding', cinema: 'watching something', art: 'making something',
};
/** What it says next to a name in the room. Friends who don't share what they do have only a mood. */
export function describeDoing({ mood, doing, hang, away }) {
  if (mood === 'off') return 'PC is off';
  if (mood === 'asleep' || away) return 'away';
  const known = Object.hasOwn(ROOM_DOING, doing ?? '') ? ROOM_DOING[doing] : null;
  const what = known ?? { busy: hang ? null : 'working hard', gaming: 'playing a game' }[mood];
  return hang ? ['hanging out', what].filter(Boolean).join(', ') : what ?? 'at the PC';
}
const ON_SCREEN = { library: 'a browser', radio: 'a chat', arcade: 'a game', band: 'music', office: 'documents', lab: 'code', cinema: 'a film', art: 'a drawing' };
/** The kinds of apps on the screens, each one once. */
function describeShows(shows) {
  const all = [...new Set(kindsOf(shows) ?? [])].filter(Boolean).map((kind) => ON_SCREEN[kind]);
  return all.length < 2 ? all.join('') : `${all.slice(0, -1).join(', ')} and ${all.at(-1)}`;
}
export function describeDesk({ own, desk, shows }) {
  if (!desk) return 'They don’t share their screens yet';
  const more = desk.screens.length - (desk.laptop ? 1 : 0), count = `${more} screen${more === 1 ? '' : 's'}`;
  const seen = describeShows(shows);
  return `${own ? 'Your' : 'Their'} real desk: ${desk.laptop ? `a laptop${more ? ` and ${count}` : ''}` : count}${seen && ` with ${seen}`}`;
}
/** Who you can be in the room. The pictures are in public/room. */
export const PEOPLE_NAMES = ['Yellow hoodie', 'Red cap', 'Red hair and glasses', 'Curls and headphones', 'Green beanie', 'Long blond hair', 'Short dark hair'];

export const COLOR_NAMES = ['Red brick', 'Sandstone', 'Blue', 'Sage', 'Plum', 'Cream', 'Slate'];

export const PART_NAMES = { arcade: 'Arcade', cafe: 'Late-night café', workshop: 'Workshop', garden: 'Garden' };
const OPENED = { arcade: 'An arcade opened', cafe: 'A late-night café opened', workshop: 'A workshop opened', garden: 'A garden is growing' };
const IMPROVED = { arcade: 'The arcade got a roof sign', cafe: 'The café got a moon sign', workshop: 'The workshop got bigger', garden: 'The garden is in full bloom' };

export const GIFTS = { flowers: 'flowers', cake: 'a cake', lantern: 'a lantern' };
export const VISIT_CHOICES = { knock: 'Knock', flowers: 'Flowers', cake: 'Cake', lantern: 'Lantern' };

/** What changed between two moments in the building's life, in words. */
export function growthNews(before, after) {
  const news = [];
  for (const [name, level] of Object.entries(after.parts)) if (level > before.parts[name]) news.push((level === 1 ? OPENED : IMPROVED)[name]);
  if (after.floors > before.floors) news.push(`A new floor! Now ${after.floors}`);
  return news;
}

export const ROOM_NAMES = { library: 'Library', radio: 'Radio station', arcade: 'Arcade', band: 'Music cellar', office: 'Office', lab: 'Laboratory', cinema: 'Cinema', art: 'Art studio' };
/** What you do to make each room grow. */
export const ROOM_FROM = {
  library: 'web browsing', radio: 'chats and calls', arcade: 'games', band: 'music', office: 'documents and mail',
  lab: 'coding', cinema: 'films in a video app', art: 'drawing and editing',
};
const OTHER_ROOMS = {
  lobby: ['Lobby', ''], attic: ['Bedrooms', ''], lift: ['Lift', ''], empty: ['Empty', 'a new room can open here'], boiler: ['Boiler room', 'burns harder when the processor works'],
};
const DOING_INSIDE = {
  read: 'is reading', talk: 'is on air', dance: 'is dancing', play: 'is playing in the band', type: 'is working', watch: 'is watching a film',
  paint: 'is painting', look: 'is looking at the finds', walk: 'is on the way somewhere',
};
/** What it says when you point at a room, or at something or someone in it. */
export function describeRoom({ room, used, own, crew, i, act, where, find }) {
  if (room === 'resident') return { who: own ? residentName(crew, i) : 'A resident', what: DOING_INSIDE[act] ?? 'is taking a break' };
  if (find) return { who: capital(FIND_WORDS[find][0]), what: FIND_WORDS[find][1] };
  if (room === 'museum') return { who: 'Museum', what: `things from ${PLACE_NAMES[where]}` };
  const [who, what] = OTHER_ROOMS[room] ?? [ROOM_NAMES[room], used ? (room === 'band' ? 'the band is playing' : own ? 'you were last here' : 'in use') : ''];
  return { who, what };
}
export function roomNews(before, after) {
  return Object.keys(ROOM_NAMES).filter((room) => after[room] > before[room]).map((room) => {
    const name = ROOM_NAMES[room].toLowerCase();
    return after[room] > 1 ? `The ${name} got bigger` : `${/^[aeiou]/.test(name) ? 'An' : 'A'} ${name} opened inside`;
  });
}

// Trips ------------------------------------------------------------------------

const NAMES = ['Mira', 'Otis', 'Juno', 'Bram', 'Ines', 'Teo', 'Suki', 'Nilo', 'Wanda', 'Ravi', 'Elsa', 'Kofi', 'Lene', 'Tariq', 'Pia', 'Hugo', 'Amal', 'Enzo', 'Yuki', 'Sami', 'Olga', 'Noor', 'Rufus', 'Dara'];
/** Steps of 7 through 24 names, so nobody in a building has the same one. */
export const residentName = (crew, i) => NAMES[(crew + i * 7) % NAMES.length];
export const bothNames = (crew, who) => who.map((i) => residentName(crew, i)).join(' and ');
const capital = (text) => text[0].toUpperCase() + text.slice(1);

export const PLACE_NAMES = { sea: 'the sea', forest: 'the old forest', mountains: 'the mountains', desert: 'the desert', city: 'the empty city', nowhere: 'the place that isn’t on the map' };
export const placeTitle = (place) => capital(PLACE_NAMES[place]);

/** What each find is called, and what there is to say about it. */
export const FIND_WORDS = {
  shell: ['a humming shell', 'It knows one song and won’t say where from.'],
  bottle: ['a storm in a bottle', 'Better not open it.'],
  octopus: ['an octopus', 'It waves back.'],
  mushrooms: ['glowing mushrooms', 'They’re brighter when nobody looks.'],
  door: ['a door', 'Now and then somebody knocks. From the other side.'],
  owl: ['an owl clock', 'It’s always right, and it knows it.'],
  cloud: ['a cloud on a string', 'It followed them to the van.'],
  goat: ['a stone goat', 'Every morning it faces the other way.'],
  lights: ['northern lights in a jar', 'They get stronger after dark.'],
  cactus: ['a dancing cactus', 'It dances best when you play music.'],
  hourglass: ['an hourglass that runs upwards', 'Nobody has seen it finish.'],
  star: ['a fallen star', 'Still too hot to touch.'],
  television: ['a television', 'It isn’t plugged in.'],
  signal: ['a traffic light', 'It has one colour too many.'],
  telephone: ['a ringing telephone', 'So far nobody has dared to answer.'],
  model: ['a model of this building', 'Its lights go on when the real ones do.'],
  hole: ['a hole', 'They rolled it up and put it in the van.'],
  moon: ['a small moon', 'It was just lying there.'],
};

const DIARY = {
  sea: ['{a} drives. {b} can smell the salt already.', 'The water is freezing. {a} went in anyway.', 'There’s sand everywhere, also in the sandwiches.'],
  forest: ['The road gets narrower and the trees lean in.', 'Someone lives in the big tree. There was tea outside, for two.', '{b} keeps looking back. Something waved.'],
  mountains: ['The van complains, but it climbs.', 'So much snow. {a} built a second van out of it.', 'Downhill all the way. {b} is singing.'],
  desert: ['Nothing but sand since this morning, and one sign that said “no”.', 'They’re camping next to a skeleton. It’s very big and very polite.', '{a} emptied a whole dune out of one shoe.'],
  city: ['Not one other car all day. The radio plays the same song on every station.', 'The traffic lights still work. One window is lit, high up. {b} waved, and someone waved back.', 'They locked the city behind them, to be safe.'],
  nowhere: ['All the road signs are blank now.', 'Down is a matter of taste here. {a} had lunch on the ceiling.', 'They left tomorrow and will be back yesterday. Or the other way round.'],
};
const PARTS_OF_A_TRIP = ['going', 'there', 'returning'];
/** What they have written so far, the newest line last. */
export function diaryOf({ to, who }, part, crew) {
  const [a, b] = who.map((i) => residentName(crew, i));
  return DIARY[to].slice(0, PARTS_OF_A_TRIP.indexOf(part) + 1).map((line) => line.replaceAll('{a}', a).replaceAll('{b}', b));
}

export function describeTrip({ trip: { to, who, left, back }, crew }, now = Date.now()) {
  const { part } = stageOf({ to, left, back }, now);
  return { who: bothNames(crew, who), what: { going: `are on their way to ${PLACE_NAMES[to]}`, there: `are at ${PLACE_NAMES[to]}`, returning: 'are driving home' }[part] };
}

/** The signs above the roof. */
export function tripNews({ kind, to, who, find }, crew, piece = null) {
  if (kind === 'map') return `New on the map: ${PLACE_NAMES[to]}`;
  const names = bothNames(crew, who);
  if (kind === 'packing') return `${names} are packing for a trip`;
  if (kind === 'left') return `${names} left for ${PLACE_NAMES[to]}`;
  if (piece) return `${names} are back, with a piece of a lighthouse (${piece.have} of ${piece.most})`;
  return find ? `${names} are back, with ${FIND_WORDS[find][0]}` : `${names} are back from ${PLACE_NAMES[to]}`;
}

// Rare things ------------------------------------------------------------------

export const RARE_NAMES = { lighthouse: 'Lighthouse', arcade: 'Golden arcade machine', star: 'Star machine', dragon: 'Dragon', bell: 'Twin bell' };
export const RARE_STEPS = {
  lighthouse: ['Bring home everything from the sea', 'Send them to the sea again, for the broken pieces', 'Repair it, in calm hours at the PC'],
  arcade: ['Play games. Every 25 hours, another part gets built'],
  star: ['Bring home the northern lights, the hourglass and the fallen star', 'Build it: code, write or draw, or let your PC work hard'],
  dragon: ['Bring home everything from the place that isn’t on the map', 'Keep the egg warm: be at the PC on 30 different days'],
  bell: ['Bring home everything from the empty city, and half a bell', 'A friend on your street finds the other half', 'Hang out together in the living room'],
};
const RARE_NEWS = {
  lighthouse: ['Those are pieces of a lighthouse', 'All pieces are there. Now the lighthouse needs calm hours', 'The lighthouse shines!'],
  arcade: ['The golden arcade machine is a quarter done', 'The golden arcade machine is half done', 'The arcade machine only needs its gold', 'The golden arcade machine is finished!'],
  star: ['Now the star machine can be built', 'The star machine is half done', 'The star machine runs!'],
  dragon: ['There was an egg in the van. It’s warm', 'Something moves inside the egg', 'The egg hatched. You have a dragon!'],
  bell: ['Half a bell was in the van. A friend has to find the other half', 'The twin bell is whole!'],
};
/** What stands on somebody's shelf. */
const RARE_LOOKS = {
  lighthouse: ['pieces of a lighthouse', 'a lighthouse without light', 'a lighthouse'],
  arcade: ['the start of an arcade machine', 'an unpainted arcade machine', 'an arcade machine without gold', 'a golden arcade machine'],
  star: ['the parts of a star machine', 'half a star machine', 'a star machine'], dragon: ['a dragon egg', 'a cracked dragon egg', 'a dragon'], bell: ['half a bell', 'the twin bell'],
};
export function rareNews({ kind, name, thing, look }) {
  const who = name || 'A neighbour';
  if (kind === 'rare') return RARE_NEWS[thing][look - 1];
  if (kind === 'ring') return `The twin bell rings: ${who} is here`;
  return { lighthouse: `${who}’s lighthouse shines`, dragon: `${who} has a dragon now` }[thing] ?? `${who} finished the ${RARE_NAMES[thing].toLowerCase()}`;
}
export function describeShelf(code) {
  const all = RARE_IDS.filter((thing) => lookOf(code, thing)).map((thing) => RARE_LOOKS[thing][lookOf(code, thing) - 1]);
  return all.length ? `On the shelf: ${all.length < 2 ? all[0] : `${all.slice(0, -1).join(', ')} and ${all.at(-1)}`}` : '';
}
/** For the shelf in the living room: whose it is, or that the place is still free. */
export function describePlace(thing, names) {
  if (!names.length) return `${RARE_NAMES[thing]}: nobody here has it yet`;
  return `${RARE_NAMES[thing]}: ${names.length < 2 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`}`;
}
/** "2 of 5 pieces", "12.5 of 100 hours". */
export function howFar(kind, have, most, enough) {
  const n = ['calm', 'gaming', 'work', 'together'].includes(kind) ? Math.floor(have * 10 + 1e-6) / 10 : Math.floor(have);
  const unit = { find: '', pieces: ' pieces', days: ' days', friend: '' }[kind] ?? ' hours';
  return kind === 'friend' ? 'Not yet' : `${n} of ${most}${unit}${enough ? '. That’s all that counts for today' : ''}`;
}

/** Someone came to your door. */
export function visitNews({ what, name, late }) {
  const who = name || 'A neighbour';
  return what === 'knock' ? `${who} knocked${late ? ' while you were out' : ''}` : `${who} left you ${GIFTS[what]}`;
}

/** Somebody said something while you look at the building instead of the room. */
export function chatNews({ name, text, late }) {
  const who = name || 'A neighbour', letters = [...text];
  return late ? `${who} wrote in the room while you were out` : `${who}: ${letters.length > 90 ? `${letters.slice(0, 89).join('').trim()}…` : text}`;
}

/** One line for the list of the last day. Null means you. */
export function visitLine({ from, to, what }, nameOf) {
  const who = from === null ? 'You' : nameOf(from), whom = to === null ? 'you' : nameOf(to);
  return what === 'knock' ? `${who} knocked on ${to === null ? 'your' : `${whom}’s`} door` : `${who} left ${whom} ${GIFTS[what]}`;
}

/** Sizes the way Windows shows them. */
export function sizeOf(bytes) {
  const gb = bytes / 2 ** 30;
  return gb >= 100 ? `${Math.round(gb)} GB` : gb >= 1 ? `${gb.toFixed(1).replace('.0', '')} GB` : `${Math.round(bytes / 2 ** 20)} MB`;
}

export const EVENT_NAMES = { heat: 'Fire', space: 'Rubbish', battery: 'Low battery', offline: 'No internet', delivery: 'Download' };
const HOT_PART = { graphics: 'graphics card', processor: 'processor' };

/** Trouble with the PC: what you see at the building, and what is really going on. */
export function describeEvent({ kind, level, part, degrees, disk, free, percent, bytes }) {
  if (kind === 'heat') {
    const how = degrees ? `${level > 1 ? 'reached' : 'got up to'} ${degrees} °C` : `${level > 1 ? 'is' : 'was'} too hot`;
    return { who: level > 1 ? 'Fire!' : 'The fire is out', what: `Your ${HOT_PART[part]} ${how}` };
  }
  if (kind === 'space') return { who: level > 1 ? 'Rubbish everywhere' : 'Rubbish is piling up', what: `Disk ${disk} has ${sizeOf(free)} left` };
  if (kind === 'battery') return { who: level > 1 ? 'Candles are out' : 'The lights flicker', what: `${percent}% battery left` };
  if (kind === 'offline') return { who: 'Road closed', what: 'There’s no internet' };
  return { who: 'Big delivery', what: `${sizeOf(bytes)} so far` };
}

export const EVENT_ADVICE = {
  heat: 'It slows itself down to stay safe. Check that the fans turn and that nothing blocks the air.',
  space: 'Windows gets slow and updates can fail when a disk is full.',
  battery: 'Plug it in to get the lights back.',
  offline: 'Windows says this PC has no connection. The road opens again by itself.',
  delivery: 'Something big is downloading. The crane stops when it’s done.',
};

/** The sign above the roof when something starts. Empty when a sign would only be in the way. */
export function eventNews({ kind, level, part, disk, free, percent }) {
  if (kind === 'heat') return `Fire! Your ${HOT_PART[part]} is too hot`;
  if (kind === 'space') return level > 1 ? `Only ${sizeOf(free)} left on disk ${disk}` : `Disk ${disk} is almost full`;
  if (kind === 'battery') return level > 1 ? `Only ${percent}% battery left` : '';
  if (kind === 'offline') return 'No internet, so the road is closed';
  return '';
}
export const playNews = ({ name }) => `${name || 'A neighbour'} is playing on your street. Press Play to join!`;
export const deliveredNews = (bytes) => `Delivery done: ${sizeOf(bytes)} came in`;
