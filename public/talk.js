// The chat of the room: the bar you type in, and what was said before.
import { LONGEST_LINE } from '../lib/chat.js';

const $ = (id) => document.getElementById(id);
const FEW = 15, PATIENCE = 6000, SAME_BREATH = 5 * 60_000, FRESH = 60_000;
const clock = (at) => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const dayOf = (at) => new Date(at).toDateString();
function dayName(at) {
  if (dayOf(at) === dayOf(Date.now())) return 'Today';
  return dayOf(at) === dayOf(Date.now() - 24 * 60 * 60_000) ? 'Yesterday' : new Date(at).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });
}
const list = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

/** What you should know before you type, and whether it can't wait until you do. Empty most of the time. */
export function noteFor({ left, cannot, lines }, now = Date.now()) {
  if (left && left.until > now && left.count < 1) return { now: true, text: `That was the last message for now. The free service that carries them starts counting again at ${clock(left.until)}.` };
  if (lines.some((l) => l.waiting && now - l.at > PATIENCE)) return { now: true, text: 'Not everything is sent yet. The app keeps trying.' };
  if (left && left.until > now && left.count <= FEW) return { now: true, text: `${left.count} more ${left.count === 1 ? 'message' : 'messages'} until ${clock(left.until)}.` };
  return { now: false, text: cannot.length ? `${list(cannot)} can’t see the chat yet. It needs the newest Neighbrick.` : '' };
}

/** `onSaid` is called with everything new, so that it can appear above the heads. */
export function createTalk({ onSaid }) {
  const box = $('chat'), log = $('lines'), words = $('words'), button = $('talk'), unread = $('unread'), note = $('chat-note');
  let chat = { on: false, lines: [], left: null, cannot: [] };
  let known = null;   // the lines that this window has seen already
  let open = false, near = false, drawn = '', atEnd = true;
  words.maxLength = LONGEST_LINE;

  function element(tag, className, text) { const e = document.createElement(tag); if (className) e.className = className; if (text !== undefined) e.textContent = text; return e; }

  function drawLines() {
    const now = JSON.stringify([chat.lines, dayOf(Date.now())]);
    if (!open || now === drawn) return;
    if (drawn === '') atEnd = true;
    drawn = now;
    const items = [];
    let before = null;
    for (const line of chat.lines) {
      const newDay = !before || dayOf(before.at) !== dayOf(line.at);
      if (newDay) items.push(element('li', 'day', dayName(line.at)));
      const item = element('li', line.waiting ? 'waiting' : '');
      if (newDay || before.from !== line.from || line.at - before.at > SAME_BREATH) {
        const who = element('div', line.from === null ? 'who own' : 'who');
        who.append(element('bdi', '', line.from === null ? 'You' : line.name || 'A neighbour'), element('time', '', clock(line.at)));
        item.append(who);
      }
      const text = element('p', '', line.text);
      text.dir = 'auto';
      item.append(text);
      items.push(item);
      before = line;
    }
    if (!items.length) items.push(element('li', 'day', 'Nobody has said anything yet.'));
    log.replaceChildren(...items);
    if (atEnd) log.scrollTop = log.scrollHeight;
  }
  // Whoever reads further up stays there, everybody else sees the newest line, also when the window changes
  let high = 0;
  log.addEventListener('scroll', () => { if (log.clientHeight === high) atEnd = log.scrollHeight - log.scrollTop - log.clientHeight < 30; });
  new ResizeObserver(() => { high = log.clientHeight; if (open && atEnd) log.scrollTop = log.scrollHeight; }).observe(log);

  function draw() {
    box.hidden = !chat.on;
    log.hidden = !open;
    const missed = chat.lines.filter((l) => l.unread).length;
    if (missed && open && document.hasFocus()) window.pc.chatRead();
    unread.hidden = !missed || open;
    unread.textContent = missed > 99 ? '99+' : missed;
    button.setAttribute('aria-expanded', open);
    button.title = open ? 'Close the chat' : 'What was said';
    button.setAttribute('aria-label', missed && !open ? `${button.title}, ${missed} new` : button.title);
    const { text, now } = noteFor(chat);
    note.hidden = !text || !(now || open || near);
    if (note.textContent !== text) note.textContent = text;
    drawLines();
  }

  function toggle(next = !open) {
    open = next;
    if (!open) drawn = '';
    draw();
  }

  button.addEventListener('click', () => { toggle(); if (open) words.focus(); });
  $('say').addEventListener('submit', async (event) => {
    event.preventDefault();
    const text = words.value;
    if (!text.trim()) return;
    words.value = '';
    // It didn't go through, so you get your words back
    if (!await window.pc.say(text) && !words.value) { words.value = text; draw(); }
  });
  box.addEventListener('focusin', () => { near = true; draw(); });
  box.addEventListener('focusout', (event) => { if (!box.contains(event.relatedTarget)) { near = false; draw(); } });
  window.addEventListener('focus', draw);
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && box.contains(document.activeElement)) { if (open) toggle(false); else document.activeElement.blur(); return; }
    // Just start typing
    if (chat.on && document.activeElement === document.body && event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.metaKey && !event.altKey) words.focus();
  });
  setInterval(() => { if (chat.on) draw(); }, 2000); // a note can become true, or old, without any news

  return {
    show(next) {
      chat = next;
      const news = known === null ? [] : chat.lines.filter((l) => !known.has(l.key) && Date.now() - l.at < FRESH);
      known = new Set(chat.lines.map((l) => l.key));
      if (!chat.on) open = false;
      draw();
      if (news.length) onSaid(news);
      const heard = news.filter((l) => l.from !== null);
      // You are looking at it, so you have seen the bubble
      if (heard.length && document.hasFocus()) window.pc.chatRead();
      if (heard.length) $('heard').textContent = heard.map((l) => `${l.name || 'A neighbour'}: ${l.text}`).join('. ');
    },
    open: () => toggle(true),
  };
}
