// What your character looks like. An outfit is a short text with one letter or digit for every choice,
// so it fits into the messages that friends send each other anyway. The studio has a shape for each name.
import { isDone } from './rare.js';

export const SKINS = ['#f3cdb0', '#e8b896', '#e0ae8b', '#d3a07a', '#c08a62', '#a56f4a', '#8a5a3c', '#6b422c', '#4f2f1f', '#3a2218', '#8fb57a', '#8aa6d6'];
export const HAIRS = ['#17110f', '#2c1d17', '#4a2f20', '#6e452b', '#8f3f22', '#b8622e', '#c4924e', '#e3c27a', '#efe3c8', '#9a9aa0', '#d8d8dc', '#d9466f', '#7a55c9', '#3f86d6', '#3aa67a', '#c9372c'];
export const EYES = ['#4a3020', '#2a180f', '#7a5a2e', '#3f6b4a', '#3f6f92', '#4a6a7a', '#7a4fa0', '#b8453a'];
export const CLOTHES = ['#f4f1ea', '#d8d2c4', '#9a9aa0', '#5a5d66', '#2f3138', '#17181c', '#b8372b', '#e0563b', '#e8704a', '#d9a441', '#f0c94f', '#c3cf5a', '#6f8a45', '#3f6b45', '#3d8078', '#3fc7c0', '#5fa8e8', '#33598f', '#3b4a63', '#4b3f8f', '#7d6fb3', '#b5677c', '#e58fb0', '#f3b9a0', '#6b4630', '#a87b4f'];

/** Every choice, in the order of the letters. A list of colours is a choice too. */
export const CHOICES = [
  { id: 'body', of: ['regular', 'slim', 'curvy'] }, { id: 'height', of: ['tiny', 'small', 'medium', 'tall', 'giant'] }, { id: 'skin', colors: SKINS }, { id: 'eyes', colors: EYES }, { id: 'lashes', of: ['none', 'long'] },
  { id: 'hair', of: ['none', 'buzz', 'short', 'messy', 'curls', 'afro', 'bob', 'long', 'pony', 'bun', 'mohawk'] }, { id: 'hairColor', colors: HAIRS }, { id: 'beard', of: ['none', 'short', 'moustache'] }, { id: 'glasses', of: ['none', 'round', 'sun', 'pixel'] },
  { id: 'hat', of: ['none', 'cap', 'beanie', 'headphones', 'party', 'tophat', 'captain', 'crown', 'dragonhood'] }, { id: 'hatColor', colors: CLOTHES },
  { id: 'top', of: ['tee', 'shirt', 'sweater', 'hoodie', 'dragon'] }, { id: 'topColor', colors: CLOTHES }, { id: 'pattern', of: ['plain', 'stripes', 'dots', 'checks', 'half', 'heart', 'star', 'smile'] }, { id: 'patternColor', colors: CLOTHES },
  { id: 'legs', of: ['jeans', 'wide', 'shorts', 'skirt'] }, { id: 'legsColor', colors: CLOTHES }, { id: 'shoes', of: ['sneakers', 'boots', 'socks'] }, { id: 'shoesColor', colors: CLOTHES },
  { id: 'extra', of: ['none', 'backpack', 'scarf', 'cape', 'bell'] }, { id: 'extraColor', colors: CLOTHES },
];
const sizeOf = ({ of, colors }) => (of ?? colors).length;
/** Some things are only for people who finished a rare thing. */
export const SPECIAL = { hat: { captain: 'lighthouse', crown: 'arcade', dragonhood: 'dragon' }, top: { dragon: 'dragon' }, extra: { cape: 'star', bell: 'bell' } };
export const needs = (id, name) => SPECIAL[id]?.[name] ?? null;

const make = (o) => CHOICES.map((c) => (c.of ? c.of.indexOf(o[c.id] ?? c.of[0]) : o[c.id] ?? 0));
const write = (list) => list.map((n) => n.toString(36)).join('');
/** What the seven people in the films wear, more or less. In the order of PEOPLE in desk.js. */
export const STARTERS = [
  { skin: 2, eyes: 0, hair: 'messy', hairColor: 1, top: 'hoodie', topColor: 9, legsColor: 18, shoesColor: 6, height: 'medium' },
  { skin: 6, eyes: 1, hair: 'buzz', hairColor: 0, beard: 'short', hat: 'cap', hatColor: 6, top: 'shirt', topColor: 17, legsColor: 24, shoesColor: 4, height: 'tall' },
  { body: 'curvy', skin: 1, eyes: 3, lashes: 'long', hair: 'pony', hairColor: 4, glasses: 'round', top: 'sweater', topColor: 14, legsColor: 4, shoesColor: 0, height: 'small' },
  { body: 'curvy', skin: 7, eyes: 1, lashes: 'long', hair: 'afro', hairColor: 0, hat: 'headphones', hatColor: 15, top: 'tee', topColor: 8, legs: 'wide', legsColor: 17, shoesColor: 0, height: 'medium' },
  { skin: 3, eyes: 5, hair: 'short', hairColor: 3, hat: 'beanie', hatColor: 12, top: 'shirt', topColor: 0, pattern: 'stripes', patternColor: 6, legsColor: 17, shoesColor: 24, height: 'medium' },
  { body: 'curvy', skin: 1, eyes: 4, lashes: 'long', hair: 'long', hairColor: 6, top: 'sweater', topColor: 20, legsColor: 3, shoes: 'socks', shoesColor: 1, height: 'medium' },
  { skin: 4, eyes: 0, hair: 'short', hairColor: 0, top: 'shirt', topColor: 21, legsColor: 3, shoes: 'socks', shoesColor: 2, height: 'tall' },
].map((o) => write(make({ height: 'medium', ...o })));

/** The code, if it is one, and otherwise null. */
export const cleanOutfit = (code) => (typeof code === 'string' && code.length === CHOICES.length && CHOICES.every((c, i) => /[0-9a-z]/.test(code[i]) && parseInt(code[i], 36) < sizeOf(c)) ? code : null);
export const starter = (person) => STARTERS[Number.isInteger(person) && person >= 0 ? person % STARTERS.length : 0];
/** The choices by name. Colours come out as colours. */
export const readOutfit = (code) => { const c = cleanOutfit(code) ?? STARTERS[0]; return Object.fromEntries(CHOICES.map((q, i) => { const n = parseInt(c[i], 36); return [q.id, q.of ? q.of[n] : q.colors[n]]; })); };
/** The same outfit with one other choice. */
export const change = (code, id, n) => { const i = CHOICES.findIndex((c) => c.id === id), old = cleanOutfit(code) ?? STARTERS[0]; return cleanOutfit(old.slice(0, i) + Number(n).toString(36) + old.slice(i + 1)) ?? old; };
/** Takes off what somebody hasn't earned. `rare` is the text from rare.js. */
export const onlyEarned = (code, rare) => CHOICES.reduce((o, c) => { const thing = c.of && needs(c.id, readOutfit(o)[c.id]); return thing && !isDone(rare, thing) ? change(o, c.id, 0) : o; }, cleanOutfit(code) ?? STARTERS[0]);
/** Something random to wear, without special things. */
export const surprise = (random = Math.random, keep = []) => CHOICES.reduce((o, c) => { if (keep.includes(c.id)) return o; const free = (c.of ?? c.colors).map((name, i) => [name, i]).filter(([name]) => !c.of || !needs(c.id, name)); const often = { beard: 0.7, glasses: 0.6, hat: 0.45, extra: 0.7, pattern: 0.4 }[c.id]; return change(o, c.id, often && random() < often ? 0 : c.id === 'skin' ? Math.floor(random() * 10) : free[Math.floor(random() * free.length)][1]); }, STARTERS[0]);
