import { describe, describeEvent, describeRoom, describeTrip } from './words.js';

/** A small sign above the roof that says who a neighbour is, or what is going on at your own building. */
export function hangLabel() {
  const [label, who, what] = ['label', 'who', 'what'].map((id) => document.getElementById(id));
  return (house) => {
    label.hidden = !house || (house.own && !house.event && !house.room);
    label.classList.toggle('long', Boolean(house?.find));
    if (label.hidden) return;
    const text = house.trip ? describeTrip(house) : house.room ? describeRoom(house) : house.event ? describeEvent(house.event) : describe(house);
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
