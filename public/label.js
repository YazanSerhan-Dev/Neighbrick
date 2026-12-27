import { describe } from './words.js';

/** A small sign above a neighbour's roof that says who lives there. */
export function hangLabel() {
  const [label, who, what] = ['label', 'who', 'what'].map((id) => document.getElementById(id));
  return (house) => {
    label.hidden = !house || house.own;
    if (label.hidden) return;
    const text = describe(house);
    who.textContent = text.who;
    what.textContent = text.what;
    hangAbove(label, house);
  };
}

/** Centres a sign above a building without letting it leave the window. */
export function hangAbove(sign, { x, y }) {
  const half = sign.offsetWidth / 2;
  sign.style.left = `${Math.max(half, Math.min(window.innerWidth - half, x))}px`;
  sign.style.top = `${Math.max(sign.offsetHeight, y)}px`;
}
