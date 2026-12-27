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
