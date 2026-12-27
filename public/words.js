const DOING = {
  calm: 'is taking it easy', busy: 'is working hard', gaming: 'is gaming', asleep: 'is away', off: 'is offline',
};
export const describe = ({ name, mood, floors }) => ({
  who: name || 'A neighbour',
  what: `${DOING[mood]}, ${floors} floors`,
});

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
/** What it says when you point at a room. */
export function describeRoom({ room, used, own }) {
  const [who, what] = OTHER_ROOMS[room] ?? [ROOM_NAMES[room], used ? (room === 'band' ? 'the band is playing' : own ? 'you were last here' : 'in use') : ''];
  return { who, what };
}
export function roomNews(before, after) {
  return Object.keys(ROOM_NAMES).filter((room) => after[room] > before[room]).map((room) => {
    const name = ROOM_NAMES[room].toLowerCase();
    return after[room] > 1 ? `The ${name} got bigger` : `${/^[aeiou]/.test(name) ? 'An' : 'A'} ${name} opened inside`;
  });
}

/** Someone came to your door. */
export function visitNews({ what, name, late }) {
  const who = name || 'A neighbour';
  return what === 'knock' ? `${who} knocked${late ? ' while you were out' : ''}` : `${who} left you ${GIFTS[what]}`;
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
export const deliveredNews = (bytes) => `Delivery done: ${sizeOf(bytes)} came in`;
