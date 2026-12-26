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
    const half = label.offsetWidth / 2;
    label.style.left = `${Math.max(half, Math.min(window.innerWidth - half, house.x))}px`;
    label.style.top = `${Math.max(label.offsetHeight, house.y)}px`;
  };
}
