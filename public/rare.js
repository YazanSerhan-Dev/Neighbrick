// The "Rare" tab: every rare thing, how to get it, and how far you are.
import { lastLook, lookOf, RARE, RARE_IDS } from '../lib/rare.js';
import { howFar, RARE_NAMES, RARE_STEPS } from './words.js';

const make = (tag, props = {}, ...children) => { const element = Object.assign(document.createElement(tag), props); element.append(...children); return element; };
const say = (element, text) => { if (element.textContent !== text) element.textContent = text; };
const MOST_LOOKS = Math.max(...RARE_IDS.map(lastLook));

/** Fills the list once, and gives back what brings it up to date. `onHide` hears which things you take down. */
export function createRareList(list, title, onHide) {
  const cards = RARE_IDS.map((thing, i) => {
    const picture = make('div', { className: 'thing' }), box = make('input', { type: 'checkbox', ariaLabel: `Show the ${RARE_NAMES[thing].toLowerCase()}` });
    picture.style.setProperty('--column', i);
    const steps = RARE[thing].steps.map((_step, n) => {
      const text = make('span', { textContent: RARE_STEPS[thing][n] }), far = make('span', { className: 'far' }), bar = make('progress', { max: 1, ariaLabel: RARE_STEPS[thing][n] });
      return { item: make('li', {}, text, bar, far), far, bar };
    });
    const show = make('label', { className: 'check' }, box, ' Show it');
    box.addEventListener('change', () => onHide(thing, box.checked));
    list.append(make('li', {}, picture, make('div', {}, make('strong', { textContent: RARE_NAMES[thing] }), make('ol', {}, ...steps.map((step) => step.item)), show)));
    return { thing, picture, steps, box, show };
  });
  return ({ code, things, hidden }) => {
    let done = 0;
    for (const { thing, picture, steps, box, show } of cards) {
      const look = lookOf(code, thing), { at, steps: progress } = things[thing];
      if (at === -1) done++;
      // Nothing yet: a shadow of what it will be
      picture.classList.toggle('missing', look === 0);
      picture.style.setProperty('--row', (look || MOST_LOOKS) - 1);
      steps.forEach(({ item, far, bar }, i) => {
        const state = at === -1 || i < at ? 'done' : i === at ? 'now' : 'later';
        if (item.className !== state) item.className = state;
        bar.hidden = far.hidden = state !== 'now';
        const { have, most, enough } = progress[i];
        bar.value = have / most;
        say(far, state === 'now' ? howFar(RARE[thing].steps[i].do, have, most, enough) : '');
      });
      show.hidden = look === 0;
      if (document.activeElement !== box) box.checked = !hidden.includes(thing);
    }
    say(title, done ? `${done} of ${RARE_IDS.length} rare things` : 'Rare things');
  };
}
