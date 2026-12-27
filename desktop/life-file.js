import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createLife } from '../lib/life.js';
import { createRare } from '../lib/rare.js';
import { createTrips } from '../lib/trips.js';

/** What the building remembers. */
export const openLife = (file) => openFile(file, createLife, (saved) => typeof saved?.hours === 'object');
/** Where the residents are, and what they brought home. */
export const openTrips = (file) => openFile(file, createTrips, (saved) => typeof saved?.finds === 'string');
/** How far you are with the rare things. The first time it starts from what the building remembers. */
export const openRare = (file, life) => openFile(file, (saved) => createRare(saved, life), (saved) => typeof saved?.counts === 'object');

/** Loads something that the app remembers. A file that can't be read is kept, never written over. */
function openFile(file, create, makesSense) {
  let saved = null, canSave = true;
  try {
    saved = JSON.parse(readFileSync(file, 'utf8'));
    if (!makesSense(saved)) throw new SyntaxError('something is missing in it');
  } catch (error) {
    if (error instanceof SyntaxError) {
      try { renameSync(file, `${file}.unreadable-${Date.now()}`); } catch { canSave = false; }
    } else if (error.code !== 'ENOENT') canSave = false;
    if (error.code !== 'ENOENT') console.error('Could not read what the building remembers:', error.message);
    saved = null;
  }
  const memory = create(saved);
  let written = '';
  return {
    ...memory,
    /** Writes a new file first and then swaps it in, so a power cut can't destroy the old one. */
    keep() {
      const text = JSON.stringify(memory.save(), null, 2);
      if (!canSave || text === written) return;
      try { writeFileSync(`${file}.new`, text); renameSync(`${file}.new`, file); written = text; } catch (error) { console.error('Could not save what the building remembers:', error.message); }
    },
  };
}
