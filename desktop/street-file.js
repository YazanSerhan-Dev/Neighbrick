import { safeStorage } from 'electron';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';

// The invite works like a key to your street, so Windows encrypts it for your account.
export function loadStreet(file) {
  try { return JSON.parse(safeStorage.decryptString(readFileSync(file))); } catch { return null; }
}

export function saveStreet(file, data) {
  try {
    if (data === null) return rmSync(file, { force: true });
    if (safeStorage.isEncryptionAvailable()) writeFileSync(file, safeStorage.encryptString(JSON.stringify(data)));
  } catch (error) { console.error('Could not save the street:', error.message); }
}
