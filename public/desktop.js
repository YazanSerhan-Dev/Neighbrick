import { createScene } from './building.js';
import { hangAbove, hangLabel } from './label.js';

const canvas = document.getElementById('scene');
const scene = createScene(canvas, {
  backdrop: false,
  reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
});
const news = document.getElementById('news'), update = document.getElementById('update');
window.pc.onShown((data) => {
  scene.set({
    ...data.public,
    me: data.me,
    cpu: data.private.cpu,
    memory: data.private.memory,
    network: data.private.networkBytesPerSecond ?? 0,
    neighbours: data.neighbours,
    visits: data.visits,
    events: data.events,
    trips: data.trips,
    rare: data.shelf,
  });
  news.hidden = !data.news;
  if (data.news) { news.textContent = data.news; hangAbove(news, scene.home()); }
  // One sign at a time
  update.hidden = !data.update || !news.hidden;
  if (!update.hidden) hangAbove(update, scene.home());
});
document.getElementById('restart').addEventListener('click', () => { update.querySelector('span').textContent = 'Restarting…'; window.pc.updateNow(); });
document.getElementById('later').addEventListener('click', () => { update.hidden = true; window.pc.updateLater(); });
const label = hangLabel();

let over = false;
let press = null;

// Clicks on the empty air around the building go to whatever is behind it
function setOver(next) {
  if (next === over) return;
  over = next;
  document.body.classList.toggle('over', over);
  window.pc.solid(over);
}

window.addEventListener('pointermove', (event) => {
  if (press) {
    if (!press.moved && Math.hypot(event.screenX - press.x, event.screenY - press.y) < 5) return;
    if (!press.moved) { press.moved = true; label(null); window.pc.drag('start'); }
    window.pc.drag('move');
    return;
  }
  if (update.contains(event.target)) { setOver(true); label(null); return; }
  const house = scene.at(event.clientX, event.clientY);
  // Pointing at your building means that you have read its sign
  if (house?.own && !over && !news.hidden) window.pc.newsRead();
  setOver(house !== null);
  label(house);
});
document.addEventListener('pointerleave', () => { if (!press) { setOver(false); label(null); } });

window.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 || update.contains(event.target) || !scene.at(event.clientX, event.clientY)) return;
  press = { x: event.screenX, y: event.screenY, moved: false, on: scene.at(event.clientX, event.clientY) };
  canvas.setPointerCapture(event.pointerId);
  document.body.classList.add('dragging');
});
function release(event) {
  if (!press) return;
  const { moved, on } = press;
  press = null;
  document.body.classList.remove('dragging');
  if (moved) window.pc.drag('end');
  else if (event.type === 'pointerup') { if (on.own) window.pc.openDetails(on.event ? 'event' : 'inside'); else window.pc.openVisitMenu(on.id); }
}
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);
// Scroll on the building to make it bigger or smaller
let scrolled = 0;
window.addEventListener('wheel', (event) => {
  if (press || !scene.at(event.clientX, event.clientY)) return;
  scrolled += event.deltaY;
  // One notch of a mouse wheel is 100. Touchpads send many small amounts instead.
  if (Math.abs(scrolled) < 60) return;
  window.pc.resize(scrolled < 0 ? 1 : -1);
  scrolled = 0;
}, { passive: true });

window.addEventListener('contextmenu', (event) => {
  event.preventDefault();
  const house = scene.at(event.clientX, event.clientY);
  if (house?.own) window.pc.openMenu();
  else if (house) window.pc.openVisitMenu(house.id);
});
