const DOING = {
  calm: 'is taking it easy', busy: 'is working hard', gaming: 'is gaming', asleep: 'is away', off: 'is offline',
};
export const describe = ({ name, mood, floors }) => ({
  who: name || 'A neighbour',
  what: `${DOING[mood]}, ${floors} floors`,
});
