// What people say to each other in the room. How it travels is in street.js.

export const LONGEST_LINE = 300;
export const MOST_LINES = 200;                     // that are kept to read back
export const KEEP_LINES_MS = 7 * 24 * 60 * 60_000;
const MOST_TOGETHER = 10;
const MOST_BYTES = 2300;  // so that a message stays below the 4096 letters that ntfy allows

/** One line of plain text in any language. Leaves out invisible characters that could turn the text around. */
export function cleanLine(text) {
  if (typeof text !== 'string') return '';
  const plain = text.slice(0, 5000).toWellFormed().normalize('NFC').replaceAll('\uFEFF', '').replace(/[\s\p{Zl}\p{Zp}]+/gu, ' ')
    .replace(/[\p{Cc}\p{Co}\uFFFD\u061C\u200B\u200E\u200F\u202A-\u202E\u2060-\u206F]/gu, '').trim();
  return [...plain].slice(0, LONGEST_LINE).join('').trim();
}

/** Never trust what comes in. A list of `[number, text]`, or null when nothing in it makes sense. */
export function cleanSay(say) {
  if (!Array.isArray(say)) return null;
  const lines = say.slice(0, MOST_TOGETHER).filter((l) => Array.isArray(l) && Number.isSafeInteger(l[0]) && l[0] > 0).map(([n, text]) => [n, cleanLine(text)]).filter(([, text]) => text);
  return lines.length ? lines : null;
}

/** Lines that were typed quickly after each other travel in one message. */
export function together(lines) {
  const batch = [];
  let bytes = 0;
  for (const line of lines) {
    bytes += Buffer.byteLength(JSON.stringify([line.n, line.text])) + 1;
    if (batch.length && (bytes > MOST_BYTES || batch.length === MOST_TOGETHER)) break;
    batch.push(line);
  }
  return batch;
}

/** Whatever was saved, without what is broken or too old. */
export function restoreLines(saved, now = Date.now()) {
  return (Array.isArray(saved) ? saved : []).filter((l) => l && typeof l.from === 'string' && Number.isSafeInteger(l.n) && Number.isFinite(l.at) && now - l.at < KEEP_LINES_MS && cleanLine(l.text))
    .slice(-MOST_LINES).map((l) => ({ from: l.from, n: l.n, name: typeof l.name === 'string' ? l.name.slice(0, 40) : '', text: cleanLine(l.text), at: l.at, waiting: l.waiting === true, unread: l.unread === true }));
}
