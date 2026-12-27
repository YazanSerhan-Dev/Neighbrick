import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createLife } from '../lib/life.js';

/** Loads what the building remembers. A file that can't be read is kept, never written over. */
export function openLife(file) {
  let saved = null, canSave = true;
  try {
    saved = JSON.parse(readFileSync(file, 'utf8'));
    if (typeof saved?.hours !== 'object') throw new SyntaxError('no hours in it');
  } catch (error) {
    if (error instanceof SyntaxError) {
      try { renameSync(file, `${file}.unreadable-${Date.now()}`); } catch { canSave = false; }
    } else if (error.code !== 'ENOENT') canSave = false;
    if (error.code !== 'ENOENT') console.error('Could not read what the building remembers:', error.message);
    saved = null;
  }
  const life = createLife(saved);
  let written = '';
  return {
    ...life,
    /** Writes a new file first and then swaps it in, so a power cut can't destroy the old one. */
    keep() {
      const text = JSON.stringify(life.save(), null, 2);
      if (!canSave || text === written) return;
      try { writeFileSync(`${file}.new`, text); renameSync(`${file}.new`, file); written = text; } catch (error) { console.error('Could not save what the building remembers:', error.message); }
    },
  };
}
