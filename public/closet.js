// The wardrobe: every choice as a button, and your character shows it at once.
import { change, CHOICES, needs, onlyEarned, surprise } from '../lib/outfit.js';
import { isDone } from '../lib/rare.js';

const $ = (id) => document.getElementById(id);
const PAGES = { Body: ['body', 'height', 'skin', 'eyes', 'lashes'], Hair: ['hair', 'hairColor', 'beard'], Head: ['hat', 'hatColor', 'glasses'], Top: ['top', 'topColor', 'pattern', 'patternColor', 'extra', 'extraColor'], Legs: ['legs', 'legsColor', 'shoes', 'shoesColor'] };
const TITLES = { body: 'Body', height: 'Height', skin: 'Skin', eyes: 'Eyes', lashes: 'Lashes', hair: 'Hair', hairColor: 'Hair colour', beard: 'Beard', glasses: 'Glasses', hat: 'Hat', hatColor: 'Hat colour', top: 'Top', topColor: 'Colour', pattern: 'Pattern', patternColor: 'Pattern colour', legs: 'Trousers', legsColor: 'Colour', shoes: 'Shoes', shoesColor: 'Colour', extra: 'Something extra', extraColor: 'Its colour' };
const WORDS = { none: 'None', regular: 'Regular', slim: 'Slim', curvy: 'Curvy', tiny: 'Tiny', small: 'Small', medium: 'Medium', tall: 'Tall', giant: 'Giant', long: 'Long', buzz: 'Very short', short: 'Short', messy: 'Messy', curls: 'Curls', afro: 'Afro', bob: 'Bob', pony: 'Ponytail', bun: 'Bun', mohawk: 'Mohawk', moustache: 'Moustache', round: 'Round', sun: 'Sunglasses', pixel: 'Pixels', cap: 'Cap', beanie: 'Beanie', headphones: 'Headphones', party: 'Party hat', tophat: 'Top hat', captain: 'Captain’s hat', crown: 'Golden crown', dragonhood: 'Dragon hood', tee: 'T-shirt', shirt: 'Long sleeves', sweater: 'Sweater', hoodie: 'Hoodie', dragon: 'Dragon suit', plain: 'Plain', stripes: 'Stripes', dots: 'Dots', checks: 'Checks', half: 'Half and half', heart: 'Heart', star: 'Star', smile: 'Smile', jeans: 'Jeans', wide: 'Wide', shorts: 'Shorts', skirt: 'Skirt', sneakers: 'Sneakers', boots: 'Boots', socks: 'Socks', backpack: 'Backpack', scarf: 'Scarf', cape: 'Cape of stars', bell: 'Golden bell' };
const RARE_NAMES = { lighthouse: 'the lighthouse', arcade: 'the arcade machine', star: 'the star', dragon: 'the dragon', bell: 'the bell' };
const capital = (text) => text[0].toUpperCase() + text.slice(1);
const COLOR_NAMES = ['white', 'cream', 'light grey', 'grey', 'dark grey', 'black', 'red', 'orange red', 'orange', 'mustard', 'yellow', 'lime', 'olive', 'green', 'teal', 'turquoise', 'light blue', 'blue', 'dark blue', 'purple', 'lavender', 'old pink', 'pink', 'peach', 'brown', 'camel'];

/** `wear(code)` puts it on, `done(code)` closes the wardrobe. */
export function createCloset({ wear, done }) {
  let code = '', before = '', rare = '', page = 'Body'; const box = $('choices'), nav = document.querySelector('#closet nav');
  const button = (text, on, click) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.setAttribute('aria-pressed', String(on)); b.addEventListener('click', click); return b; };
  function put(next) { code = next; wear(code); draw(); }
  function draw() {
    nav.replaceChildren(...Object.keys(PAGES).map((name) => button(name, name === page, () => { page = name; draw(); box.scrollTop = 0; }))); const focus = document.activeElement?.dataset?.choice, parts = [], now = Object.fromEntries(CHOICES.map((c, i) => [c.id, parseInt(code[i], 36)])), named = (id) => { const c = CHOICES.find((q) => q.id === id); return c.of?.[now[id]]; };
    for (const id of PAGES[page]) {
      if ((id === 'patternColor' && named('pattern') === 'plain' && named('top') !== 'dragon') || (id === 'extraColor' && !['backpack', 'scarf'].includes(named('extra'))) || (id === 'hatColor' && !['cap', 'beanie', 'headphones', 'party', 'tophat'].includes(named('hat')))) continue;
      const choice = CHOICES.find((c) => c.id === id), title = document.createElement('h3'), row = document.createElement('div'); title.textContent = TITLES[id]; row.className = 'options'; row.setAttribute('role', 'group'); row.setAttribute('aria-label', TITLES[id]);
      (choice.of ?? choice.colors).forEach((name, n) => {
        const thing = choice.of && needs(id, name), locked = thing && !isDone(rare, thing), b = button(choice.of ? WORDS[name] ?? capital(name) : '', now[id] === n, () => { if (locked) $('why').textContent = `${WORDS[name]}: finish ${RARE_NAMES[thing]} first. The Rare tab in the app shows how far you are.`; else put(change(code, id, n)); }); b.dataset.choice = `${id} ${n}`;
        if (locked) { b.classList.add('locked'); b.title = `Finish ${RARE_NAMES[thing]} to wear this`; } if (choice.colors) { b.className = 'color'; b.style.background = name; b.setAttribute('aria-label', choice.colors.length === COLOR_NAMES.length ? COLOR_NAMES[n] : `${TITLES[id]} ${n + 1}`); } row.append(b);
      }); parts.push(title, row);
    }
    const why = document.createElement('p'); why.id = 'why'; why.setAttribute('role', 'status'); box.replaceChildren(...parts, why); if (focus) box.querySelector(`[data-choice="${focus}"]`)?.focus();
  }
  $('surprise').addEventListener('click', () => put(surprise(Math.random, ['body', 'height', 'skin'])));
  $('undo').addEventListener('click', () => put(before));
  $('dressed').addEventListener('click', () => close());
  function close() { if ($('closet').hidden) return; $('closet').hidden = true; done(code); }
  return { open(outfit, has) { rare = has; before = code = onlyEarned(outfit, rare); $('closet').hidden = false; draw(); nav.firstChild.focus(); }, close, get isOpen() { return !$('closet').hidden; } };
}
